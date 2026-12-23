import type { VerifierResult } from '../types.js';

export const BPE_CORPUS = 'low lower newest widest newer lower low widest system systems router routing token tokens';

export const BPE_CANDIDATES = [
  'er', 'es', 'st', 'lo', 'ow', 'ne', 'to', 'en', 'sy', 'in',
] as const;

export function applyBpeMerges(corpus: string, merges: string[]): { tokens: string[]; count: number; ratio: number } {
  // Represent corpus words as character arrays separated by spaces
  let tokens: string[] = [];
  for (const w of corpus.split(' ')) {
    tokens.push(...w.split(''));
    tokens.push('</w>');
  }
  const initialCount = tokens.length;

  for (const pair of merges) {
    if (pair.length !== 2) continue;
    const [a, b] = [pair[0], pair[1]];
    const next: string[] = [];
    let i = 0;
    while (i < tokens.length) {
      if (i < tokens.length - 1 && tokens[i] === a && tokens[i + 1] === b) {
        next.push(a + b);
        i += 2;
      } else {
        next.push(tokens[i]);
        i += 1;
      }
    }
    tokens = next;
  }
  const ratio = Number((initialCount / Math.max(1, tokens.length)).toFixed(2));
  return { tokens, count: tokens.length, ratio };
}

export function verifyMission31(merges: string[]): VerifierResult {
  const unique = [...new Set(merges)].slice(0, 4);
  const res = applyBpeMerges(BPE_CORPUS, unique);
  const targetTokens = 79;
  // Recompute realistic ratio against initial length (90 chars+markers)
  const checks = [
    {
      id: 'bpe-count',
      label: 'Merged corpus ≤ 79 tokens (with ≤ 4 merges)',
      passed: res.count <= targetTokens && unique.length <= 4,
      detail: `${res.count} tokens using ${unique.length} merges`,
      category: 'PERF' as const,
    },
    {
      id: 'bpe-ratio',
      label: 'Compression ratio ≥ 1.13x',
      passed: res.ratio >= 1.13,
      detail: `${res.ratio}x compression`,
      category: 'F2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(76 + Math.max(0, 79 - res.count) * 4.5)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 58);
  return {
    passed,
    score,
    checks,
    metrics: { x: res.count, y: res.ratio, z: unique.length },
    summary: passed
      ? `Tokenizer compressed corpus to ${res.count} tokens (${res.ratio}x)!`
      : `Still at ${res.count} tokens. Pick higher-frequency pairs like "er", "es", "st", "lo", or "ow".`,
    failureSignature: passed ? undefined : 'bpe_suboptimal_merge',
  };
}

export interface M32Input {
  /** 4x4 boolean matrix where true = MASKED (-inf) */
  masked: boolean[][];
  scaled: boolean;
  temperature: number; // 0.2..2.5
}

export const ATTENTION_TOKENS = ['The', 'model', 'predicts', 'next'] as const;
const RAW_SCORES = [
  [1.4, 0.9, 1.1, 0.8],
  [1.2, 1.6, 1.3, 0.9],
  [0.7, 1.4, 1.7, 1.5],
  [0.5, 1.1, 1.5, 1.9],
];

export function computeAttentionMatrix(input: M32Input): {
  probs: number[][];
  leakPct: number;
  avgEntropy: number;
  stability: number;
} {
  const scale = input.scaled ? 1 / Math.sqrt(8) : 2.2;
  const temp = Math.max(0.15, input.temperature);
  let leakedMass = 0;
  let totalRows = 4;
  let entropySum = 0;
  const probs: number[][] = [];

  for (let i = 0; i < 4; i++) {
    const logits = RAW_SCORES[i].map((v, j) => (input.masked[i]?.[j] ? -1e9 : (v * scale) / temp));
    const maxL = Math.max(...logits);
    const exps = logits.map((l) => (l < -1e8 ? 0 : Math.exp(l - maxL)));
    const sum = exps.reduce((a, b) => a + b, 0) || 1;
    const row = exps.map((e) => e / sum);
    probs.push(row.map((p) => Number(p.toFixed(3))));
    for (let j = i + 1; j < 4; j++) leakedMass += row[j];
    const ent = -row.reduce((acc, p) => (p > 1e-6 ? acc + p * Math.log2(p) : acc), 0);
    entropySum += ent;
  }

  const leakPct = Math.round((leakedMass / totalRows) * 100);
  const avgEntropy = Number((entropySum / totalRows).toFixed(2));
  const stability = input.scaled ? Math.max(60, Math.min(100, Math.round(98 - Math.abs(input.temperature - 1.0) * 16))) : 38;
  return { probs, leakPct, avgEntropy, stability };
}

export function verifyMission32(input: M32Input): VerifierResult {
  const res = computeAttentionMatrix(input);
  let futureUnmasked = 0;
  let selfMasked = 0;
  for (let i = 0; i < 4; i++) {
    if (input.masked[i]?.[i]) selfMasked++;
    for (let j = i + 1; j < 4; j++) {
      if (!input.masked[i]?.[j]) futureUnmasked++;
    }
  }
  const checks = [
    {
      id: 'causal-mask',
      label: 'All upper-triangle future cells masked (0% leak)',
      passed: futureUnmasked === 0 && res.leakPct === 0,
      detail: `${futureUnmasked} future cell(s) unmasked (${res.leakPct}% leak)`,
      category: 'SECURITY' as const,
    },
    {
      id: 'self-open',
      label: 'Diagonal self-attention remains active',
      passed: selfMasked === 0,
      detail: selfMasked === 0 ? 'All tokens attend to self' : `${selfMasked} diagonal cell(s) masked`,
      category: 'F2P' as const,
    },
    {
      id: 'scaled-softmax',
      label: '1/√d_k scaling enabled & stability ≥ 80%',
      passed: input.scaled && res.stability >= 80,
      detail: `scaled=${input.scaled}, stability=${res.stability}%`,
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(78 + res.stability * 0.22)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 58);
  return {
    passed,
    score,
    checks,
    metrics: { x: res.leakPct, y: res.avgEntropy, z: res.stability },
    summary: passed
      ? `Causal decoder locked! 0% future leakage, entropy ${res.avgEntropy} bits.`
      : futureUnmasked > 0
        ? `Future token leakage! Mask every cell strictly above the diagonal.`
        : `Enable 1/√d_k scaling and tune temperature near 0.8–1.2.`,
    failureSignature: passed ? undefined : futureUnmasked > 0 ? 'causal_future_leak' : 'softmax_saturation',
  };
}

export interface M33Input {
  quant: 'fp16' | 'q8_0' | 'q4_k_m' | 'q2_k';
  gqa: boolean;
  pagedAttention: boolean;
  flashTiling: boolean;
}

export function verifyMission33(input: M33Input): VerifierResult {
  const weightsGb: Record<M33Input['quant'], number> = { fp16: 28, q8_0: 14.5, q4_k_m: 8.6, q2_k: 5.2 };
  const baseTps: Record<M33Input['quant'], number> = { fp16: 24, q8_0: 42, q4_k_m: 62, q2_k: 78 };
  const jsonBase: Record<M33Input['quant'], number> = { fp16: 99, q8_0: 97, q4_k_m: 94, q2_k: 72 };

  let kvGb = 12.0;
  if (input.gqa) kvGb *= 0.45;
  if (input.pagedAttention) kvGb *= 0.68;
  const vramGb = Number((weightsGb[input.quant] + kvGb).toFixed(1));
  const tps = Math.round(baseTps[input.quant] * (input.flashTiling ? 1.28 : 1.0) * (input.gqa ? 1.12 : 1.0));
  const jsonPass = jsonBase[input.quant];

  const checks = [
    {
      id: 'vram-cap',
      label: 'Total VRAM fits inside 24 GB ceiling',
      passed: vramGb <= 24,
      detail: `${vramGb} GB used`,
      category: 'PERF' as const,
    },
    {
      id: 'tps-target',
      label: 'Decode throughput ≥ 52 tok/s',
      passed: tps >= 52,
      detail: `${tps} tok/s`,
      category: 'PERF' as const,
    },
    {
      id: 'json-quality',
      label: 'Strict JSON schema pass rate ≥ 92%',
      passed: jsonPass >= 92,
      detail: `${jsonPass}% (${input.quant.toUpperCase()})`,
      category: 'F2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(70 + (jsonPass - 90) * 1.4 + Math.max(0, 24 - vramGb) * 1.3)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: tps, y: vramGb, z: jsonPass },
    summary: passed
      ? `Roofline cleared! ${tps} tok/s, ${vramGb} GB VRAM, ${jsonPass}% JSON validity.`
      : vramGb > 24
        ? `OOM (${vramGb} GB > 24 GB)! Compress weights and enable GQA + PagedAttention.`
        : `Adjust quantization or FlashAttention tiling to hit both speed and JSON quality.`,
    failureSignature: passed ? undefined : vramGb > 24 ? 'kv_cache_oom' : 'quant_quality_drop',
  };
}
