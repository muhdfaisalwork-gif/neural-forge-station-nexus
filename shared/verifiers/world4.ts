import type { VerifierResult } from '../types.js';

export interface M41Input {
  chunkSize: number; // 80..600
  overlap: number; // 0..200
  boundarySnap: boolean;
}

export function verifyMission41(input: M41Input): VerifierResult {
  const overlapPct = Math.round((input.overlap / Math.max(1, input.chunkSize)) * 100);
  let intactness = 48;
  if (input.boundarySnap) intactness += 28;
  if (input.chunkSize >= 180 && input.chunkSize <= 420) intactness += 12;
  if (input.overlap >= 35 && input.overlap <= 110) intactness += 10;
  intactness = Math.min(99, intactness);

  let precision = 92;
  if (input.chunkSize > 380) precision -= Math.round((input.chunkSize - 380) * 0.14);
  if (input.chunkSize < 150) precision -= 18;
  if (!input.boundarySnap) precision -= 12;
  precision = Math.max(30, Math.min(98, precision));

  const checks = [
    {
      id: 'intact-90',
      label: 'Critical fact pairs stay intact ≥ 90%',
      passed: intactness >= 90,
      detail: `${intactness}% intact`,
      category: 'F2P' as const,
    },
    {
      id: 'overlap-budget',
      label: 'Overlap redundancy ≤ 25% of chunk size',
      passed: overlapPct <= 25 && overlapPct >= 8,
      detail: `${overlapPct}% overlap (${input.overlap}/${input.chunkSize})`,
      category: 'PERF' as const,
    },
    {
      id: 'boundary-precision',
      label: 'Boundary snapping enabled & precision ≥ 78%',
      passed: input.boundarySnap && precision >= 78,
      detail: `snap=${input.boundarySnap}, precision=${precision}%`,
      category: 'P2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(intactness * 0.5 + precision * 0.4 + Math.max(0, 25 - overlapPct) * 0.5)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 60);
  return {
    passed,
    score,
    checks,
    metrics: { x: intactness, y: overlapPct, z: precision },
    summary: passed
      ? `Clean chunking! ${intactness}% facts intact with ${overlapPct}% overlap.`
      : `Facts torn or index bloated (${intactness}% intact, ${overlapPct}% overlap).`,
    failureSignature: passed ? undefined : 'chunk_boundary_tear',
  };
}

export interface M42Input {
  bm25Weight: number; // 0..1
  denseWeight: number; // 0..1
  rrfK: number; // 1..120
}

export interface RrfDoc {
  id: string;
  label: string;
  bm25RankId: number;
  denseRankId: number;
  bm25RankSem: number;
  denseRankSem: number;
  isExactTarget: boolean;
  isSemanticTarget: boolean;
}

export const RRF_DOCS: RrfDoc[] = [
  { id: 'doc-a', label: 'Runbook: ERR_4091 Backoff Fix', bm25RankId: 1, denseRankId: 3, bm25RankSem: 6, denseRankSem: 4, isExactTarget: true, isSemanticTarget: false },
  { id: 'doc-b', label: 'Guide: Preventing Retry Storms', bm25RankId: 5, denseRankId: 4, bm25RankSem: 3, denseRankSem: 1, isExactTarget: false, isSemanticTarget: true },
  { id: 'doc-c', label: 'Marketing Launch Checklist', bm25RankId: 4, denseRankId: 5, bm25RankSem: 4, denseRankSem: 5, isExactTarget: false, isSemanticTarget: false },
  { id: 'doc-d', label: 'Generic HTTP Status Overview', bm25RankId: 3, denseRankId: 2, bm25RankSem: 2, denseRankSem: 2, isExactTarget: false, isSemanticTarget: false },
  { id: 'doc-e', label: 'UI Color Palette Notes', bm25RankId: 2, denseRankId: 6, bm25RankSem: 5, denseRankSem: 3, isExactTarget: false, isSemanticTarget: false },
];

export function computeRrfRankings(input: M42Input) {
  const k = Math.max(1, input.rrfK);
  const rankFor = (mode: 'exact' | 'semantic') =>
    RRF_DOCS.map((d) => {
      const rb = mode === 'exact' ? d.bm25RankId : d.bm25RankSem;
      const rd = mode === 'exact' ? d.denseRankId : d.denseRankSem;
      const score = input.bm25Weight / (k + rb) + input.denseWeight / (k + rd);
      return { ...d, score: Number(score.toFixed(5)) };
    }).sort((a, b) => b.score - a.score);

  const exactList = rankFor('exact');
  const semList = rankFor('semantic');
  const exactPos = exactList.findIndex((d) => d.isExactTarget) + 1;
  const semPos = semList.findIndex((d) => d.isSemanticTarget) + 1;
  const recallAt3 = Math.round((((exactPos <= 3 ? 1 : 0) + (semPos <= 3 ? 1 : 0)) / 2) * 100);
  const mrr = Math.round((((1 / exactPos) + (1 / semPos)) / 2) * 100);
  const latency = Math.round(14 + (input.bm25Weight > 0 ? 7 : 0) + (input.denseWeight > 0 ? 11 : 0));
  return { exactList, semList, exactPos, semPos, recallAt3, mrr, latency };
}

export function verifyMission42(input: M42Input): VerifierResult {
  const res = computeRrfRankings(input);
  const checks = [
    {
      id: 'exact-hit',
      label: 'Exact code "ERR_4091" ranked in Top-3',
      passed: res.exactPos <= 3,
      detail: `Ranked #${res.exactPos}`,
      category: 'F2P' as const,
    },
    {
      id: 'semantic-hit',
      label: 'Semantic "retry storms" query ranked in Top-3',
      passed: res.semPos <= 3,
      detail: `Ranked #${res.semPos}`,
      category: 'P2P' as const,
    },
    {
      id: 'hybrid-blend',
      label: 'Both BM25 and dense signals active (MRR ≥ 50%)',
      passed: input.bm25Weight > 0.15 && input.denseWeight > 0.15 && res.mrr >= 50,
      detail: `MRR ${res.mrr}%, Recall@3 ${res.recallAt3}%`,
      category: 'PERF' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(62 + res.mrr * 0.38)) : Math.round((checks.filter((c) => c.passed).length / checks.length) * 58);
  return {
    passed,
    score,
    checks,
    metrics: { x: res.recallAt3, y: res.mrr, z: res.latency },
    summary: passed
      ? `Hybrid RRF working! Exact #${res.exactPos}, Semantic #${res.semPos}, MRR ${res.mrr}%.`
      : `Recall@3 = ${res.recallAt3}%. Balance BM25 + dense weights with moderate RRF k.`,
    failureSignature: passed ? undefined : 'hybrid_rank_miss',
  };
}

export interface CitationClaim {
  id: string;
  claim: string;
  snippet: string;
  expected: 'grounded' | 'hallucinated';
}

export const CITATION_CLAIMS: CitationClaim[] = [
  {
    id: 'c1',
    claim: 'Pyodide runs client-side under MPL-2.0 and accepts a local indexURL.',
    snippet: 'Pyodide is licensed under MPL-2.0. Pass indexURL pointing to your local folder to host offline.',
    expected: 'grounded',
  },
  {
    id: 'c2',
    claim: 'Plain HTTP LAN IPs (192.168.x.x) grant full access to crypto.subtle and Service Workers.',
    snippet: 'MDN Secure Contexts: http://localhost is potentially trustworthy, whereas http://192.168.x.x is insecure and disables crypto.subtle and Service Workers.',
    expected: 'hallucinated',
  },
  {
    id: 'c3',
    claim: 'SQLite WAL mode keeps a single writer serialized while readers run concurrently.',
    snippet: 'Write-Ahead Logging allows concurrent readers alongside one writer at a time.',
    expected: 'grounded',
  },
  {
    id: 'c4',
    claim: 'RRF requires normalizing BM25 and cosine scores into identical [0,1] ranges first.',
    snippet: 'Reciprocal Rank Fusion combines ordinal ranks 1/(k + rank), avoiding fragile raw score scaling.',
    expected: 'hallucinated',
  },
  {
    id: 'c5',
    claim: 'Meta Rule of Two prevents combining untrusted input, private data, and external side effects in one turn.',
    snippet: 'Restrict any single agent step to at most two of: untrusted input, sensitive data access, and external state changes.',
    expected: 'grounded',
  },
];

export function verifyMission43(decisions: Record<string, 'grounded' | 'hallucinated' | undefined>, elapsedSec = 25): VerifierResult {
  let correct = 0;
  let falseCiteLeak = 0;
  for (const c of CITATION_CLAIMS) {
    const pick = decisions[c.id];
    if (pick === c.expected) correct++;
    if (c.expected === 'hallucinated' && pick === 'grounded') falseCiteLeak++;
  }
  const acc = Math.round((correct / CITATION_CLAIMS.length) * 100);
  const checks = [
    {
      id: 'zero-leak',
      label: 'Zero hallucinated citations approved',
      passed: falseCiteLeak === 0 && Object.keys(decisions).length === CITATION_CLAIMS.length,
      detail: `${falseCiteLeak} false citation(s) leaked`,
      category: 'SECURITY' as const,
    },
    {
      id: 'accuracy',
      label: 'Audit accuracy = 100% (5/5 claims)',
      passed: acc === 100,
      detail: `${correct}/${CITATION_CLAIMS.length} verified accurately`,
      category: 'F2P' as const,
    },
  ];
  const passed = checks.every((c) => c.passed);
  const score = passed ? Math.min(100, Math.round(88 + Math.max(0, 45 - elapsedSec) * 0.25)) : Math.round(acc * 0.7);
  return {
    passed,
    score,
    checks,
    metrics: { x: acc, y: falseCiteLeak, z: Math.max(4, Math.round(elapsedSec)) },
    summary: passed
      ? 'Zero-hallucination gate passed! Every claim matches its retrieved snippet.'
      : `Caught ${correct}/5 (${falseCiteLeak} hallucination leak(s)). Re-read the exact snippet qualifiers.`,
    failureSignature: passed ? undefined : 'citation_hallucination_leak',
  };
}
