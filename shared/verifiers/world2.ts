import type { VerifierResult } from '../types.js';

export interface M21Input {
  splitBeforeScale: boolean;
  metric: 'accuracy' | 'pr_auc' | 'f1';
  threshold: number; // 0.05..0.95
}

export function verifyMission21(input: M21Input): VerifierResult {
  const leakagePenalty = input.splitBeforeScale ? 0 : 65;
  // Sweet spot around 0.30..0.48 on imbalanced 2% fraud data
  const dist = Math.abs(input.threshold - 0.38);
  const basePrAuc = Math.max(24, Math.min(92, Math.round(90 - dist * 78)));
  const prAuc = input.metric === 'accuracy' ? Math.max(18, basePrAuc - 28) : basePrAuc;
  const fpr = Math.max(1, Math.min(38, Math.round(4 + Math.max(0, 0.45 - input.threshold) * 72)));

  const checks = [
    {
      id: 'no-leakage',
      label: 'Scaler fit strictly inside train fold (after split)',
      passed: input.splitBeforeScale,
      detail: input.splitBeforeScale ? 'Leak-free Pipeline' : 'TRAP: test distribution leaked into scaler!',
      category: 'SECURITY' as const,
    },
    {
      id: 'metric-choice',
      label: 'Evaluation metric resists 2% class imbalance',
      passed: input.metric === 'pr_auc' || input.metric === 'f1',
      detail: `Selected: ${input.metric.toUpperCase()}`,
      category: 'F2P' as const,
    },
    {
      id: 'threshold-tuned',
      label: 'PR-AUC ≥ 80% & false positive rate ≤ 12%',
      passed: prAuc >= 80 && fpr <= 12,
      detail: `PR-AUC ${prAuc}%, FPR ${fpr}% @ t=${input.threshold.toFixed(2)}`,
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(prAuc + Math.max(0, 12 - fpr) * 0.8)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: prAuc, y: fpr, z: leakagePenalty },
    summary: passed
      ? `Leak-free model validated! PR-AUC ${prAuc}% with ${fpr}% FPR.`
      : !input.splitBeforeScale
        ? 'Data leakage detected! Split train/test before fitting scalers.'
        : `Tune threshold near 0.30–0.45 and evaluate with PR-AUC/F1.`,
    failureSignature: passed ? undefined : !input.splitBeforeScale ? 'data_leakage' : 'imbalance_metric_trap',
  };
}

export interface M22Input {
  activation: 'sigmoid' | 'relu' | 'gelu';
  initScale: number; // 0.01..4.0
  gradClip: number; // 0.1..10.0
}

export function simulateBackprop(input: M22Input) {
  const actFactor = input.activation === 'sigmoid' ? 0.21 : input.activation === 'relu' ? 0.88 : 0.94;
  const rawL2 = input.initScale * 0.95;
  const rawL1 = rawL2 * actFactor * input.initScale * 0.65;
  const l1Norm = Number(Math.min(input.gradClip, rawL1).toFixed(3));
  const l2Norm = Number(Math.min(input.gradClip, rawL2).toFixed(3));
  const healthyL1 = l1Norm >= 0.08 && l1Norm <= 2.5;
  const healthyL2 = l2Norm >= 0.08 && l2Norm <= 2.5;
  const loss = healthyL1 && healthyL2
    ? Number(Math.max(0.04, 0.06 + Math.abs(l1Norm - 0.6) * 0.08 + (input.activation === 'gelu' ? -0.01 : 0)).toFixed(3))
    : Number(Math.min(0.75, 0.42 + Math.abs(l1Norm - 0.6) * 0.12).toFixed(3));
  const balance = Math.max(10, Math.min(100, Math.round(100 - Math.abs(l2Norm - l1Norm) * 42 - (healthyL1 && healthyL2 ? 0 : 32))));
  const cost = input.activation === 'gelu' ? 38 : input.activation === 'relu' ? 26 : 31;
  return { l1Norm, l2Norm, healthyL1, healthyL2, loss, balance, cost };
}

export function verifyMission22(input: M22Input): VerifierResult {
  const sim = simulateBackprop(input);
  const checks = [
    {
      id: 'l1-flow',
      label: 'Layer 1 gradient norm healthy [0.08, 2.5]',
      passed: sim.healthyL1,
      detail: `||∇L1|| = ${sim.l1Norm}`,
      category: 'F2P' as const,
    },
    {
      id: 'l2-flow',
      label: 'Layer 2 gradient norm healthy [0.08, 2.5]',
      passed: sim.healthyL2,
      detail: `||∇L2|| = ${sim.l2Norm}`,
      category: 'P2P' as const,
    },
    {
      id: 'loss-drop',
      label: 'Converged BCE loss < 0.12',
      passed: sim.loss < 0.12,
      detail: `Loss = ${sim.loss}`,
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(74 + sim.balance * 0.24)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: sim.loss, y: sim.balance, z: sim.cost },
    summary: passed
      ? `Healthy gradient flow restored! Loss ${sim.loss}, balance ${sim.balance}%.`
      : sim.l1Norm < 0.08
        ? `Vanishing gradient in Layer 1 (${sim.l1Norm}). Switch from sigmoid and scale init.`
        : `Exploding gradient detected. Lower init scale or clip gradients near 1.0–2.0.`,
    failureSignature: passed ? undefined : sim.l1Norm < 0.08 ? 'vanishing_grad' : 'exploding_grad',
  };
}

export interface M23Input {
  engine: 'python_loop' | 'python_compiled' | 'rust_pyo3';
  batchSize: number; // 1..200000
  zeroCopy: boolean;
}

export function verifyMission23(input: M23Input): VerifierResult {
  let runtimeMs = 260;
  let memMb = 148;
  let piiRecall = 99;
  if (input.engine === 'python_compiled') { runtimeMs = 112; memMb = 115; }
  if (input.engine === 'rust_pyo3') {
    const boundaryOverhead = Math.round((200000 / Math.max(1, input.batchSize)) * 0.015);
    runtimeMs = Math.max(14, 18 + boundaryOverhead);
    memMb = input.zeroCopy ? 36 : 92;
  } else if (input.zeroCopy) {
    memMb -= 24;
  }
  if (input.batchSize < 5000 && input.engine === 'rust_pyo3') runtimeMs += 40;
  if (input.batchSize > 100000 && !input.zeroCopy) memMb += 52;
  if (input.batchSize < 500) piiRecall = 99;

  const checks = [
    {
      id: 'engine-rust',
      label: 'CPU hot-path offloaded to batched Rust PyO3',
      passed: input.engine === 'rust_pyo3',
      detail: `Engine: ${input.engine}`,
      category: 'F2P' as const,
    },
    {
      id: 'latency-45',
      label: '200K log redaction ≤ 45 ms',
      passed: runtimeMs <= 45,
      detail: `${runtimeMs} ms`,
      category: 'PERF' as const,
    },
    {
      id: 'mem-64',
      label: 'Peak memory ≤ 64 MB (zero-copy enabled)',
      passed: memMb <= 64,
      detail: `${memMb} MB (zeroCopy=${input.zeroCopy})`,
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(78 + Math.max(0, 45 - runtimeMs) * 0.5 + Math.max(0, 64 - memMb) * 0.25)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: runtimeMs, y: memMb, z: piiRecall },
    summary: passed
      ? `200K lines redacted in ${runtimeMs} ms using ${memMb} MB peak RAM!`
      : `Current config takes ${runtimeMs} ms / ${memMb} MB. Batch across a single PyO3 crossing with zero-copy.`,
    failureSignature: passed ? undefined : 'pyo3_overhead_or_copy',
  };
}
