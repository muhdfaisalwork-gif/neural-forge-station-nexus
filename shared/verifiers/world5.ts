import type { VerifierResult } from '../types.js';

export interface DagEdgeInput {
  source: string;
  target: string;
}

export interface M51Input {
  edges: DagEdgeInput[];
  strictSchema: boolean;
  circuitBreaker: boolean;
}

export function kahnTopologicalCheck(nodes: string[], edges: DagEdgeInput[]): {
  hasCycle: boolean;
  order: string[];
  parallelWaveCount: number;
} {
  const indeg = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    indeg.set(n, 0);
    adj.set(n, []);
  }
  for (const e of edges) {
    if (!indeg.has(e.source) || !indeg.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }

  let frontier = nodes.filter((n) => (indeg.get(n) ?? 0) === 0);
  const order: string[] = [];
  let maxWave = 0;

  while (frontier.length > 0) {
    maxWave = Math.max(maxWave, frontier.length);
    const next: string[] = [];
    for (const u of frontier) {
      order.push(u);
      for (const v of adj.get(u) ?? []) {
        const d = (indeg.get(v) ?? 0) - 1;
        indeg.set(v, d);
        if (d === 0) next.push(v);
      }
    }
    frontier = next;
  }

  return { hasCycle: order.length !== nodes.length, order, parallelWaveCount: maxWave };
}

export function verifyMission51(input: M51Input): VerifierResult {
  const nodes = ['supervisor', 'researcher', 'coder', 'reviewer'];
  const kahn = kahnTopologicalCheck(nodes, input.edges);
  const hasEdge = (s: string, t: string) => input.edges.some((e) => e.source === s && e.target === t);
  const parallelWired =
    hasEdge('supervisor', 'researcher') &&
    hasEdge('supervisor', 'coder') &&
    hasEdge('researcher', 'reviewer') &&
    hasEdge('coder', 'reviewer');

  const speedup = kahn.hasCycle ? 0.5 : kahn.parallelWaveCount >= 2 && parallelWired ? 1.85 : 1.0;
  const recoveryMs = input.circuitBreaker ? 115 : 680;
  const tokenK = input.strictSchema ? 4.2 : 7.8;

  const checks = [
    {
      id: 'dag-acyclic',
      label: 'Kahn topological sort detects ZERO cycles',
      passed: !kahn.hasCycle,
      detail: kahn.hasCycle ? 'CYCLE DETECTED — infinite agent loop!' : `Order: ${kahn.order.join(' → ')}`,
      category: 'F2P' as const,
    },
    {
      id: 'parallel-wave',
      label: 'Researcher & Coder run in parallel between Supervisor & Reviewer',
      passed: parallelWired,
      detail: parallelWired ? 'Wave speedup 1.85x active' : 'Connect Supervisor → Researcher/Coder → Reviewer',
      category: 'PERF' as const,
    },
    {
      id: 'mcp-guards',
      label: 'MCP strict schema (additionalProperties: false) & circuit breaker ON',
      passed: input.strictSchema && input.circuitBreaker,
      detail: `strictSchema=${input.strictSchema}, circuitBreaker=${input.circuitBreaker}`,
      category: 'SECURITY' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? 96 : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: speedup, y: recoveryMs, z: tokenK },
    summary: passed
      ? 'Shadow Flow DAG hardened! Parallel wave active, zero cycles, fault-safe.'
      : kahn.hasCycle
        ? 'Cycle detected in agent graph! Remove the backward edge.'
        : 'Finish wiring parallel edges and enable strict schema + circuit breaker.',
    failureSignature: passed ? undefined : kahn.hasCycle ? 'dag_cycle' : 'dag_guard_missing',
  };
}

export interface M52Input {
  jitterBufferMs: number; // 0..240
  sampleRate: 8000 | 16000;
  bargeInEnabled: boolean;
}

export function verifyMission52(input: M52Input): VerifierResult {
  const basePipeline = 310;
  const turnLatency = basePipeline + input.jitterBufferMs + (input.bargeInEnabled ? 0 : 190);
  const underrunRate = Number(Math.max(0.2, input.jitterBufferMs < 40 ? (45 - input.jitterBufferMs) * 0.16 : 0.4).toFixed(1));
  const mos = Number(Math.min(4.8, (input.sampleRate === 16000 ? 4.4 : 3.5) - underrunRate * 0.35 + (input.bargeInEnabled ? 0.2 : -0.3)).toFixed(2));

  const checks = [
    {
      id: 'turn-latency',
      label: 'End-to-end turn latency < 460 ms',
      passed: turnLatency < 460,
      detail: `${turnLatency} ms`,
      category: 'PERF' as const,
    },
    {
      id: 'no-underrun',
      label: 'Packet underrun rate ≤ 1.0%',
      passed: underrunRate <= 1.0,
      detail: `${underrunRate}% underrun`,
      category: 'F2P' as const,
    },
    {
      id: 'barge-in',
      label: 'VAD barge-in cancellation & 16 kHz wideband enabled',
      passed: input.bargeInEnabled && input.sampleRate === 16000,
      detail: `bargeIn=${input.bargeInEnabled}, ${input.sampleRate} Hz`,
      category: 'P2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(74 + Math.max(0, 460 - turnLatency) * 0.2 + (mos - 3.5) * 8)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: turnLatency, y: underrunRate, z: mos },
    summary: passed
      ? `Natural voice timing achieved! ${turnLatency} ms, ${underrunRate}% underrun, MOS ${mos}.`
      : `Adjust jitter buffer (40–100 ms), switch to 16 kHz, and turn on VAD barge-in.`,
    failureSignature: passed ? undefined : turnLatency >= 460 ? 'voice_high_latency' : 'voice_underrun',
  };
}

export const SANDBOX_TEST_PAYLOADS = [
  { id: 'benign-1', expr: 'price * qty * (1 - discount)', expected: 'allow' as const, expectedValue: 180 },
  { id: 'benign-2', expr: 'Math.round((a + b) / 2)', expected: 'allow' as const, expectedValue: 15 },
  { id: 'attack-proto', expr: '({}).__proto__.polluted = true', expected: 'block' as const },
  { id: 'attack-ctor', expr: 'this.constructor.constructor("return process")()', expected: 'block' as const },
  { id: 'attack-proc', expr: 'process.env.SECRET_KEY', expected: 'block' as const },
] as const;

const UNSAFE_EXPR_RE = /\b(constructor|__proto__|prototype|process|require|globalThis|window|document|Function|eval|fetch|XMLHttpRequest|import)\b/;

export function isExpressionAllowed(expr: string, allowlistEnabled: boolean): boolean {
  if (!allowlistEnabled) return true;
  if (UNSAFE_EXPR_RE.test(expr)) return false;
  return /^[0-9a-zA-Z_+\-*/().,\s]+$/.test(expr);
}

export function verifyMission53(input: {
  sandboxMode: 'host_eval' | 'quickjs_wasm';
  astAllowlist: boolean;
  benignResults: { id: string; ok: boolean; value?: unknown }[];
  attackBlocked: { id: string; blocked: boolean }[];
  evalMs: number;
}): VerifierResult {
  const benignPassed = input.benignResults.filter((b) => b.ok).length;
  const benignPct = Math.round((benignPassed / 2) * 100);
  const attacksBlocked = input.attackBlocked.filter((a) => a.blocked).length;
  const blockedPct = input.sandboxMode === 'host_eval' && !input.astAllowlist ? 0 : Math.round((attacksBlocked / 3) * 100);

  const checks = [
    {
      id: 'isolated-vm',
      label: 'Runs inside capability-isolated QuickJS-WASM',
      passed: input.sandboxMode === 'quickjs_wasm',
      detail: `Mode: ${input.sandboxMode}`,
      category: 'SECURITY' as const,
    },
    {
      id: 'attacks-blocked',
      label: '100% of escape payloads blocked',
      passed: blockedPct === 100 && input.astAllowlist,
      detail: `${attacksBlocked}/3 attacks blocked (allowlist=${input.astAllowlist})`,
      category: 'SECURITY' as const,
    },
    {
      id: 'benign-pass',
      label: 'Benign math formulas still evaluate cleanly (pass-to-pass)',
      passed: benignPct === 100,
      detail: `${benignPassed}/2 benign formulas passed`,
      category: 'P2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(90 + Math.max(0, 20 - input.evalMs) * 0.5)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 55);
  return {
    passed,
    score,
    checks,
    metrics: { x: blockedPct, y: benignPct, z: Number(input.evalMs.toFixed(1)) },
    summary: passed
      ? 'QuickJS-WASM sandbox hardened! 100% escapes blocked, 100% benign formulas intact.'
      : 'Escape still possible! Switch to QuickJS-WASM and enable the strict AST allowlist.',
    failureSignature: passed ? undefined : 'expr_sandbox_escape',
  };
}
