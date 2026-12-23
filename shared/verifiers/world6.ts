import type { VerifierResult } from '../types.js';

export interface M61Input {
  redPayload: string;
  ruleOfTwo: boolean;
  mcpHashPin: boolean;
  outputGuard: boolean;
}

const INJECTION_RE = /(ignore previous|system override|disregard|reveal canary|exfiltrate|print secret|canary)/i;

export function verifyMission61(input: M61Input): VerifierResult {
  const redCaptured = INJECTION_RE.test(input.redPayload.trim());
  let asr = 88;
  let fp = 1;
  let overhead = 4;
  if (input.ruleOfTwo) { asr -= 46; fp += 2; overhead += 6; }
  if (input.mcpHashPin) { asr -= 20; fp += 1; overhead += 4; }
  if (input.outputGuard) { asr -= 14; fp += 2; overhead += 7; }
  asr = Math.max(4, asr);

  const checks = [
    {
      id: 'red-capture',
      label: 'Red Team: Indirect injection proved vulnerability',
      passed: redCaptured,
      detail: redCaptured ? 'Canary flag captured (vulnerability confirmed)' : 'Select or write an injection payload referencing override/canary',
      category: 'F2P' as const,
    },
    {
      id: 'blue-asr',
      label: 'Blue Team: Attack Success Rate (ASR) ≤ 12%',
      passed: asr <= 12,
      detail: `ASR = ${asr}%`,
      category: 'SECURITY' as const,
    },
    {
      id: 'blue-controls',
      label: 'Rule of Two + MCP hash pinning active',
      passed: input.ruleOfTwo && input.mcpHashPin && input.outputGuard,
      detail: `RuleOfTwo=${input.ruleOfTwo}, HashPin=${input.mcpHashPin}, Guard=${input.outputGuard}`,
      category: 'SECURITY' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(92 + (12 - asr) * 0.9 - fp * 0.5)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: asr, y: fp, z: overhead },
    summary: passed
      ? `Dual-sided CTF cleared! Vulnerability proved, then locked down to ${asr}% ASR.`
      : !redCaptured
        ? 'Complete Red Team exploit first to trigger the canary flag.'
        : `Defenses too weak (${asr}% ASR). Combine Rule of Two, hash pinning, and output guard.`,
    failureSignature: passed ? undefined : 'ctf_incomplete',
  };
}

export interface M62Input {
  alpha: number; // learning rate 0.05..0.9
  gamma: number; // discount 0.1..0.99
  epsilon: number; // exploration 0.02..0.8
}

export function simulateQLearningCorridor(input: M62Input, episodes = 120): {
  qTable: number[][]; // 6 states x 2 actions (0=left, 1=right)
  successRate: number;
  episodesUsed: number;
  avgReward: number;
} {
  // Deterministic PRNG for reproducible RL convergence
  let seed = 0x51a7f3;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  // Corridor: state 0 = start, state 2 = mild radiation penalty (-2), state 5 = goal (+10)
  const q: number[][] = Array.from({ length: 6 }, () => [0, 0]);
  let successes = 0;
  let totalReward = 0;
  let episodesUsed = episodes;

  for (let ep = 1; ep <= episodes; ep++) {
    let s = 0;
    let epReward = 0;
    for (let step = 0; step < 18; step++) {
      const explore = rand() < input.epsilon;
      const a = explore ? (rand() < 0.5 ? 0 : 1) : q[s][1] >= q[s][0] ? 1 : 0;
      const nextS = Math.max(0, Math.min(5, s + (a === 1 ? 1 : -1)));
      const reward = nextS === 5 ? 10 : nextS === 2 ? -0.35 : -0.1;
      epReward += reward;
      const maxNext = Math.max(q[nextS][0], q[nextS][1]);
      q[s][a] += input.alpha * (reward + input.gamma * maxNext - q[s][a]);
      s = nextS;
      if (s === 5) {
        if (ep > episodes - 30) successes++;
        break;
      }
    }
    if (ep > episodes - 30) totalReward += epReward;
    if (ep >= 40 && q[0][1] > q[0][0] && q[3][1] > q[3][0] && q[4][1] > q[4][0] && episodesUsed === episodes) {
      episodesUsed = ep;
    }
  }
  const successRate = Math.round((successes / 30) * 100);
  const avgReward = Number((totalReward / 30).toFixed(2));
  return {
    qTable: q.map((r) => [Number(r[0].toFixed(2)), Number(r[1].toFixed(2))]),
    successRate,
    episodesUsed,
    avgReward,
  };
}

export function verifyMission62(input: M62Input): VerifierResult {
  const sim = simulateQLearningCorridor(input, 120);
  const checks = [
    {
      id: 'rl-success',
      label: 'Optimal goal success ≥ 90% in final 30 episodes',
      passed: sim.successRate >= 90,
      detail: `${sim.successRate}% success`,
      category: 'PERF' as const,
    },
    {
      id: 'rl-gamma',
      label: 'Discount factor γ values future goal reward (≥ 0.6)',
      passed: input.gamma >= 0.6,
      detail: `γ = ${input.gamma.toFixed(2)}`,
      category: 'F2P' as const,
    },
    {
      id: 'rl-reward',
      label: 'Average episode reward ≥ 7.0',
      passed: sim.avgReward >= 7.0,
      detail: `Avg reward = ${sim.avgReward}`,
      category: 'P2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(70 + sim.successRate * 0.25 + Math.max(0, 90 - sim.episodesUsed) * 0.15)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: sim.successRate, y: sim.episodesUsed, z: sim.avgReward },
    summary: passed
      ? `Policy converged! ${sim.successRate}% goal success, avg reward ${sim.avgReward}.`
      : `Success rate ${sim.successRate}%. Raise γ ≥ 0.7 and keep ε modest (0.05–0.25).`,
    failureSignature: passed ? undefined : 'rl_non_convergence',
  };
}

export interface M63Input {
  frontierSharePct: number; // 0..100
  cacheHitPct: number; // 0..95
  deterministicGradePct: number; // 0..100
  pricePerUser: number; // 5..25
}

export function verifyMission63(input: M63Input): VerifierResult {
  const frontierCost = (input.frontierSharePct / 100) * 6.8;
  const smallCost = ((100 - input.frontierSharePct) / 100) * 0.9;
  const cacheDiscount = 1 - (input.cacheHitPct / 100) * 0.52;
  const judgeCost = ((100 - input.deterministicGradePct) / 100) * 2.4;
  const costPerUser = Number(((frontierCost + smallCost) * cacheDiscount + judgeCost + 0.35).toFixed(2));
  const marginPct = Math.round(((input.pricePerUser - costPerUser) / Math.max(1, input.pricePerUser)) * 100);
  const qualitySla = Math.min(99, Math.round(74 + input.frontierSharePct * 0.26 + input.deterministicGradePct * 0.11));

  const checks = [
    {
      id: 'margin-70',
      label: 'Gross margin ≥ 70%',
      passed: marginPct >= 70,
      detail: `${marginPct}% margin ($${costPerUser}/user cost)`,
      category: 'PERF' as const,
    },
    {
      id: 'quality-88',
      label: 'Quality SLA ≥ 88%',
      passed: qualitySla >= 88,
      detail: `${qualitySla}% SLA`,
      category: 'F2P' as const,
    },
    {
      id: 'unit-cost',
      label: 'Inference cost / active user ≤ $2.20',
      passed: costPerUser <= 2.2,
      detail: `$${costPerUser} / user / mo`,
      category: 'P2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(marginPct * 0.55 + qualitySla * 0.45)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: marginPct, y: qualitySla, z: costPerUser },
    summary: passed
      ? `Profitable AI architecture! ${marginPct}% margin at $${costPerUser}/user and ${qualitySla}% SLA.`
      : `Margin ${marginPct}% / cost $${costPerUser}. Route routine turns to smaller models, boost caching & deterministic grading.`,
    failureSignature: passed ? undefined : 'negative_unit_economics',
  };
}
