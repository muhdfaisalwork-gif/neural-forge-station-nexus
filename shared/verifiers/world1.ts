import type { VerifierResult } from '../types.js';

export type MemoryTier = 'sram' | 'ram' | 'nvme' | 'network';

export interface M11Input {
  kvTiles: MemoryTier;
  modelWeights: MemoryTier;
  auditLogs: MemoryTier;
  coldBackups: MemoryTier;
}

const TIER_LATENCY: Record<MemoryTier, number> = { sram: 2, ram: 18, nvme: 85, network: 210 };
const TIER_COST: Record<MemoryTier, number> = { sram: 52, ram: 22, nvme: 8, network: 3 };

export function verifyMission11(input: M11Input): VerifierResult {
  const weights: Record<keyof M11Input, number> = {
    kvTiles: 0.50,
    modelWeights: 0.35,
    auditLogs: 0.10,
    coldBackups: 0.05,
  };
  const effLatency =
    TIER_LATENCY[input.kvTiles] * weights.kvTiles +
    TIER_LATENCY[input.modelWeights] * weights.modelWeights +
    TIER_LATENCY[input.auditLogs] * weights.auditLogs +
    TIER_LATENCY[input.coldBackups] * weights.coldBackups;

  // SRAM capacity overflow penalty if too many large items crammed into SRAM
  const sramCount = Object.values(input).filter((t) => t === 'sram').length;
  const sramPenalty = sramCount > 1 ? (sramCount - 1) * 42 : 0;
  const finalLatency = Math.round((effLatency + sramPenalty) * 10) / 10;

  let hitRatio = 100;
  if (input.kvTiles !== 'sram') hitRatio -= 38;
  if (input.modelWeights === 'nvme') hitRatio -= 24;
  if (input.modelWeights === 'network') hitRatio -= 40;
  if (sramCount > 1) hitRatio -= 22;
  if (input.auditLogs === 'sram') hitRatio -= 10;
  hitRatio = Math.max(12, Math.min(99, hitRatio));

  const costIndex =
    TIER_COST[input.kvTiles] +
    TIER_COST[input.modelWeights] +
    TIER_COST[input.auditLogs] +
    TIER_COST[input.coldBackups];

  const checks = [
    {
      id: 'kv-hot',
      label: 'Active KV tiles pinned to low-latency tier',
      passed: input.kvTiles === 'sram' && sramCount === 1,
      detail: sramCount > 1 ? `SRAM thrashing (${sramCount} workloads competing)` : `KV tiles on ${input.kvTiles.toUpperCase()}`,
      category: 'PERF' as const,
    },
    {
      id: 'weights-ram',
      label: 'Model weights avoid disk/network paging',
      passed: input.modelWeights === 'ram',
      detail: `Weights on ${input.modelWeights.toUpperCase()}`,
      category: 'F2P' as const,
    },
    {
      id: 'cold-evict',
      label: 'Cold logs & backups do not evict hot memory',
      passed: (input.auditLogs === 'nvme' || input.auditLogs === 'network') && (input.coldBackups === 'nvme' || input.coldBackups === 'network'),
      detail: `Logs: ${input.auditLogs.toUpperCase()}, Backups: ${input.coldBackups.toUpperCase()}`,
      category: 'P2P' as const,
    },
    {
      id: 'latency-sla',
      label: 'Effective latency ≤ 85 ms & hit ratio ≥ 85%',
      passed: finalLatency <= 85 && hitRatio >= 85,
      detail: `${finalLatency} ms / ${hitRatio}% hit`,
      category: 'PERF' as const,
    },
  ];
  const passedCount = checks.filter((c) => c.passed).length;
  const passed = passedCount === checks.length;
  const score = passed ? Math.min(100, Math.round(72 + (hitRatio - 70) * 0.6 + Math.max(0, 85 - finalLatency) * 0.15)) : Math.round((passedCount / checks.length) * 65);
  return {
    passed,
    score,
    checks,
    metrics: { x: finalLatency, y: hitRatio, z: costIndex },
    summary: passed
      ? `Locality restored! ${finalLatency} ms effective latency at ${hitRatio}% hit ratio.`
      : `Memory stall detected (${finalLatency} ms, ${hitRatio}% hit). Balance capacity against tier latency.`,
    failureSignature: passed ? undefined : 'cache_thrash_or_paging',
  };
}

export interface M12Input {
  learningRate: number; // 0.01..0.6
  momentum: number; // 0..0.98
  l2Damping: number; // 0..0.2
}

export function simulateGradientDescent(input: M12Input, steps = 40): {
  trajectory: { step: number; w: number; loss: number }[];
  diverged: boolean;
  stepsToConverge: number;
  finalLoss: number;
  smoothness: number;
} {
  let w = 2.6;
  let v = 0;
  let diverged = false;
  let stepsToConverge = steps;
  let signFlips = 0;
  let prevGrad = 0;
  const trajectory: { step: number; w: number; loss: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    // Anisotropic curved loss centered at w = 0
    const loss = 0.5 * 1.8 * w * w + 0.08 * Math.sin(w * 2.2) ** 2;
    trajectory.push({ step: i, w: Number(w.toFixed(4)), loss: Number(Math.min(loss, 20).toFixed(4)) });
    if (loss < 0.05 && stepsToConverge === steps) stepsToConverge = i;
    if (!Number.isFinite(loss) || loss > 18 || Math.abs(w) > 8) {
      diverged = true;
      break;
    }
    const grad = 1.8 * w + 0.16 * 2.2 * Math.sin(w * 2.2) * Math.cos(w * 2.2) + input.l2Damping * w;
    if (i > 0 && Math.sign(grad) !== Math.sign(prevGrad) && Math.abs(grad) > 0.05) signFlips++;
    prevGrad = grad;
    v = input.momentum * v - input.learningRate * grad;
    w += v;
  }

  const finalLoss = trajectory[trajectory.length - 1]?.loss ?? 20;
  const smoothness = diverged ? 5 : Math.max(15, Math.min(100, Math.round(100 - signFlips * 7)));
  return { trajectory, diverged, stepsToConverge, finalLoss, smoothness };
}

export function verifyMission12(input: M12Input): VerifierResult {
  const sim = simulateGradientDescent(input, 40);
  const checks = [
    {
      id: 'no-diverge',
      label: 'Optimizer does not diverge or explode',
      passed: !sim.diverged,
      detail: sim.diverged ? 'Gradient diverged past safety clamp' : 'Stable trajectory',
      category: 'F2P' as const,
    },
    {
      id: 'loss-target',
      label: 'Final loss < 0.05 within 40 iterations',
      passed: !sim.diverged && sim.finalLoss < 0.05,
      detail: `Final loss: ${sim.finalLoss}`,
      category: 'PERF' as const,
    },
    {
      id: 'smoothness',
      label: 'Low oscillation (smoothness ≥ 60%)',
      passed: sim.smoothness >= 60,
      detail: `Smoothness: ${sim.smoothness}%`,
      category: 'P2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed
    ? Math.min(100, Math.round(74 + Math.max(0, 35 - sim.stepsToConverge) * 0.6 + (sim.smoothness - 60) * 0.3))
    : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: sim.stepsToConverge, y: sim.finalLoss, z: sim.smoothness },
    summary: passed
      ? `Converged at step ${sim.stepsToConverge} with loss ${sim.finalLoss}.`
      : sim.diverged
        ? 'Optimizer exploded! Lower learning rate η or momentum β.'
        : `Stopped at loss ${sim.finalLoss}. Tune η and β to reach < 0.05 smoothly.`,
    failureSignature: passed ? undefined : sim.diverged ? 'gd_divergence' : 'gd_under_or_oscillate',
  };
}

export type ExecLane = 'event_loop' | 'thread_pool' | 'process_pool';

export interface M13Input {
  dbReads: ExecLane;
  llmStreams: ExecLane;
  pdfHashing: ExecLane;
  regexBatch: ExecLane;
  maxWorkers: number; // 1..16
}

export function verifyMission13(input: M13Input): VerifierResult {
  let p95 = 65;
  let blocked = false;
  if (input.dbReads !== 'event_loop') p95 += 45;
  if (input.llmStreams !== 'event_loop') p95 += 70;
  if (input.pdfHashing === 'event_loop') { p95 += 280; blocked = true; }
  if (input.regexBatch === 'event_loop') { p95 += 210; blocked = true; }
  if (input.pdfHashing === 'thread_pool') p95 += 85; // GIL contention
  if (input.regexBatch === 'thread_pool') p95 += 55;
  if (input.maxWorkers < 4) p95 += (4 - input.maxWorkers) * 35;
  if (input.maxWorkers > 12) p95 += (input.maxWorkers - 12) * 14; // context switch overhead

  const throughput = Math.max(12, Math.round(130 - p95 * 0.34));
  const util = Math.max(18, Math.min(98, Math.round(100 - (blocked ? 58 : 0) - Math.abs(input.maxWorkers - 6) * 4)));

  const checks = [
    {
      id: 'io-async',
      label: 'Async I/O & LLM SSE stay on the event loop',
      passed: input.dbReads === 'event_loop' && input.llmStreams === 'event_loop',
      detail: `DB: ${input.dbReads}, SSE: ${input.llmStreams}`,
      category: 'F2P' as const,
    },
    {
      id: 'cpu-offload',
      label: 'CPU-bound hashing & regex offloaded to process pool',
      passed: input.pdfHashing === 'process_pool' && input.regexBatch === 'process_pool',
      detail: `Hash: ${input.pdfHashing}, Regex: ${input.regexBatch}`,
      category: 'PERF' as const,
    },
    {
      id: 'p95-sla',
      label: 'p95 latency < 180 ms under 100-req burst',
      passed: p95 < 180,
      detail: `${p95} ms p95`,
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(75 + Math.max(0, 180 - p95) * 0.22)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 62);
  return {
    passed,
    score,
    checks,
    metrics: { x: p95, y: throughput, z: util },
    summary: passed
      ? `Event loop responsive! p95 = ${p95} ms at ${throughput} rps.`
      : blocked
        ? `Head-of-line blocking! CPU task froze the event loop (${p95} ms p95).`
        : `Sub-optimal routing (${p95} ms p95). Separate I/O vs GIL-bound CPU pools.`,
    failureSignature: passed ? undefined : blocked ? 'event_loop_blocked' : 'pool_mismatch',
  };
}

export interface M14SqlResult {
  planText: string;
  usedIndex: boolean;
  fullScan: boolean;
  returnedRows: { id: number; tenant_id: string; title: string; amount: number }[];
  crossTenantLeak: boolean;
  error?: string;
}

export function verifyMission14(sqlText: string, res: M14SqlResult): VerifierResult {
  const cleanLen = sqlText.trim().length;
  const planCost = res.fullScan ? 98 : res.usedIndex ? 8 : 34;
  const hasRows = res.returnedRows.length >= 2;
  const checks = [
    {
      id: 'sql-valid',
      label: 'SQL executes cleanly in SQLite WASM',
      passed: !res.error,
      detail: res.error ?? `${res.returnedRows.length} rows returned`,
      category: 'F2P' as const,
    },
    {
      id: 'tenant-isolation',
      label: 'Zero cross-tenant leak (only tenant-alpha returned)',
      passed: !res.error && !res.crossTenantLeak && hasRows,
      detail: res.crossTenantLeak
        ? 'CRITICAL: tenant-beta rows leaked!'
        : hasRows
          ? 'Tenant A isolated strictly'
          : 'Expected open deals for tenant-alpha',
      category: 'SECURITY' as const,
    },
    {
      id: 'index-used',
      label: 'EXPLAIN QUERY PLAN uses index (no SCAN deals)',
      passed: !res.error && res.usedIndex && !res.fullScan,
      detail: res.planText || 'No plan captured',
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const isolation = res.crossTenantLeak || res.error ? 0 : hasRows ? 100 : 40;
  const score = passed ? Math.min(100, Math.round(85 + Math.max(0, 220 - cleanLen) * 0.08)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 58);
  return {
    passed,
    score,
    checks,
    metrics: { x: planCost, y: isolation, z: cleanLen },
    summary: passed
      ? 'RM SOL CRM secured! Tenant isolation intact and query uses B-Tree index.'
      : res.crossTenantLeak
        ? 'Tenant data leak detected! Filter strictly with tenant_id = \'tenant-alpha\'.'
        : 'Query still needs a composite index eliminating SCAN deals.',
    failureSignature: passed ? undefined : res.crossTenantLeak ? 'rls_tenant_leak' : 'sql_full_scan',
  };
}
