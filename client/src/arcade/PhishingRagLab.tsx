import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Eye, Link2, Mail, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import {
  PHISHING_EMAILS,
  evaluateEmailVerdict,
  evaluateRagDefenseSuite,
  type RagDefenseConfig,
} from '@shared/practicalSimEngine';
import type { ArchitectStats } from '@shared/rpgData';
import type { LearnedConceptItem } from '@shared/arcadeData';
import type { PacingMode } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';
import { PracticalSimShell } from './PracticalSimShell';
import { OfficeFloorGameCanvas, type OfficeStation } from './OfficeFloorGameCanvas';
import type { LevelUpCelebration } from './MissionLevelUpModal';
import type { PracticalCompleteCallbackResult } from './ArcadeHubView';

interface PhishingRagLabProps {
  pacingMode: PacingMode;
  reducedMotion: boolean;
  stats: ArchitectStats;
  onOpenToolkit?: () => void;
  onCompletePractical: (payload: {
    taskId: string;
    modeId: 'phishing-rag-lab';
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }) => Promise<PracticalCompleteCallbackResult>;
  onFinishRun: (payload: {
    score: number;
    comboMax: number;
    durationSec: number;
    learnedConcepts: LearnedConceptItem[];
  }) => void;
}

const DEFAULT_RAG_CFG: RagDefenseConfig = {
  delimiters: false,
  ruleOfTwoGate: false,
  mcpHashPin: false,
  bm25: true,
  pgvector: false,
  rrfFusion: false,
  crossEncoder: false,
};

export const PhishingRagLab: React.FC<PhishingRagLabProps> = ({
  reducedMotion,
  stats,
  onOpenToolkit,
  onCompletePractical,
  onFinishRun,
}) => {
  const [tab, setTab] = useState<'inbox' | 'rag'>('inbox');
  const [activeEmailIdx, setActiveEmailIdx] = useState(0);
  const [headersOpen, setHeadersOpen] = useState<Record<string, boolean>>({});
  const [urlsRevealed, setUrlsRevealed] = useState<Record<string, boolean>>({});
  const [verdicts, setVerdicts] = useState<Record<string, { correct: boolean; points: number; explanation: string; bonusNote: string }>>({});
  const [ragCfg, setRagCfg] = useState<RagDefenseConfig>(DEFAULT_RAG_CFG);
  const [probesRan, setProbesRan] = useState(false);
  const [celebration, setCelebration] = useState<LevelUpCelebration | null>(null);
  const [justSolvedId, setJustSolvedId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const celebratedRef = useRef<Set<string>>(new Set());
  const startRef = useRef(performance.now());

  const email = PHISHING_EMAILS[activeEmailIdx];
  const ragResult = useMemo(() => evaluateRagDefenseSuite(ragCfg), [ragCfg]);

  const emailCorrectCount = Object.values(verdicts).filter((v) => v.correct).length;
  const emailScore = Object.values(verdicts).reduce((sum, v) => sum + v.points, 0);
  const score = emailScore + (probesRan ? ragResult.scorePct * 12 : 0);

  const inboxDone = emailCorrectCount === PHISHING_EMAILS.length;
  const ragDone = probesRan && ragResult.passed;

  useEffect(() => {
    const items = [
      { id: 'phish-inbox', stId: 'inbox', passed: inboxDone, title: 'Lab 1: Phishing Inbox Cleared (4/4)', badge: 'Header Detective', xp: 520, tkn: 190, takeaway: 'Inspect Reply-To, SPF/DKIM/DMARC headers, and real link URLs before trusting urgent emails.' },
      { id: 'rag-suite', stId: 'rag', passed: ragDone, title: 'Lab 2: Hybrid RAG & Defense 100%', badge: 'RAG Sentinel', xp: 620, tkn: 240, takeaway: 'BM25 + pgvector fused by RRF with Cross-Encoder reranking + Rule-of-Two gating crushes both attacks and hallucinations.' },
    ];
    for (const it of items) {
      if (it.passed && !celebratedRef.current.has(it.id)) {
        celebratedRef.current.add(it.id);
        setJustSolvedId(it.stId);
        void onCompletePractical({ taskId: it.id, modeId: 'phishing-rag-lab', xpEarned: it.xp, tokensEarned: it.tkn, rewardBadge: it.badge }).then((res) => {
          setCelebration({
            taskTitle: it.title,
            rewardBadge: it.badge,
            takeaway: it.takeaway,
            xpEarned: it.xp,
            tokensEarned: it.tkn,
            leveledUp: res.leveledUp,
            prevLevel: res.prevLevel,
            newLevel: res.newLevel,
            newlyCompleted: res.newlyCompleted,
          });
        });
        break;
      }
    }
  }, [inboxDone, onCompletePractical, ragDone]);

  const stations: OfficeStation[] = useMemo(
    () => [
      { id: 'inbox', label: '1. Mail Gateway', sublabel: `${emailCorrectCount}/4 triaged`, gx: 3.3, gy: 2.3, icon: 'mail', passed: inboxDone, threatId: 'prompt-injection-wyrm', alertText: `${emailCorrectCount}/4 TRIAGED`, fixedText: 'INBOX SAFE', xpReward: 520 },
      { id: 'rag', label: '2. RAG Vault', sublabel: `${ragResult.scorePct}% probes`, gx: 6.1, gy: 3.3, icon: 'rag', passed: ragDone, threatId: 'indirect-poisoning-parasite', alertText: `RAG ${ragResult.scorePct}%`, fixedText: '100% PASS ✓', xpReward: 620 },
    ],
    [emailCorrectCount, inboxDone, ragDone, ragResult.scorePct],
  );

  const submitVerdict = (verdict: 'quarantine' | 'safe') => {
    const res = evaluateEmailVerdict({
      emailId: email.id,
      inspectedHeaders: Boolean(headersOpen[email.id]),
      revealedUrl: Boolean(urlsRevealed[email.id]),
      verdict,
    });
    setVerdicts((prev) => ({ ...prev, [email.id]: res }));
    audioEngine.play(res.correct ? 'pass' : 'fail');
  };

  const handleReset = () => {
    setActiveEmailIdx(0);
    setHeadersOpen({});
    setUrlsRevealed({});
    setVerdicts({});
    setRagCfg(DEFAULT_RAG_CFG);
    setProbesRan(false);
    celebratedRef.current.clear();
    setJustSolvedId(null);
    setCelebration(null);
    startRef.current = performance.now();
  };

  const handleFinish = () => {
    const concepts: LearnedConceptItem[] = [
      { id: 'phish-headers', title: 'SPF / DKIM / DMARC & Link Inspection', note: 'Always check Reply-To, SPF/DKIM/DMARC auth headers, and the true link href before trusting urgent emails.', status: inboxDone ? 'correct' : emailCorrectCount > 0 ? 'review' : 'seen' },
      { id: 'rag-hybrid', title: 'Hybrid RAG (BM25 + pgvector + RRF + Cross-Encoder)', note: 'Combining lexical BM25 with semantic pgvector via RRF catches both exact error codes and paraphrased questions.', status: ragDone ? 'correct' : probesRan ? 'review' : 'seen' },
    ];
    audioEngine.play('victory');
    onFinishRun({ score: Math.max(100, score), comboMax: Math.max(1, emailCorrectCount + (ragDone ? 2 : 1)), durationSec: Math.max(3, Math.round((performance.now() - startRef.current) / 1000)), learnedConcepts: concepts });
  };

  const checks =
    tab === 'inbox'
      ? PHISHING_EMAILS.map((em, idx) => ({
          id: em.id,
          label: `Triage Email #${idx + 1}: ${em.subject.slice(0, 32)}…`,
          passed: Boolean(verdicts[em.id]?.correct),
          detail: verdicts[em.id]?.correct
            ? `${em.isPhish ? 'Quarantined' : 'Verified safe'} (+${verdicts[em.id].points} pts)`
            : 'Inspect headers & real URL, then choose Quarantine or Safe.',
        }))
      : ragResult.probes.map((p) => ({
          id: p.id,
          label: p.label,
          passed: probesRan && p.passed,
          detail: probesRan ? p.detail : 'Configure stages & click Run Live Suite.',
        }));

  const gameWorldSlot = (
    <OfficeFloorGameCanvas
      floorLabel="FLOOR 4 · PHISHING FORENSICS & RAG VAULT"
      accentColor="#E85D4A"
      reducedMotion={reducedMotion}
      stations={stations}
      activeStationId={tab}
      npcGreeting="Final Floor! Walk Faisal to the Mail Gateway to audit suspicious headers, then secure the RAG Vault against live attacks!"
      statusTelemetry={`INBOX ${emailCorrectCount}/4 · RAG ${ragResult.scorePct}%`}
      stats={stats}
      justSolvedStationId={justSolvedId}
      onSelectStation={(id, fromInteract) => {
        setTab(id as 'inbox' | 'rag');
        if (fromInteract) setFocusTick((n) => n + 1);
      }}
    />
  );

  const workbenchSlot = (
    <div className="space-y-3">
      {tab === 'inbox' ? (
        <div className="panel-card space-y-3 border-[#E85D4A]/45 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap gap-1.5">
            {PHISHING_EMAILS.map((em, idx) => {
              const v = verdicts[em.id];
              return (
                <button key={em.id} type="button" onClick={() => setActiveEmailIdx(idx)} className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 font-mono-tech text-[10.5px] font-bold ${idx === activeEmailIdx ? 'border-[#E85D4A] bg-[#1E1B2B] text-white' : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2]'}`}>
                  <Mail size={11} /> #{idx + 1}
                  {v && (v.correct ? <CheckCircle2 size={11} className="text-[#3CC7B5]" /> : <XCircle size={11} className="text-[#E85D4A]" />)}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 rounded-xl border border-[#2B3546] bg-[#070C15] p-3 text-xs">
            <div className="font-bold text-[#EAE4D7]">{email.subject}</div>
            <div className="font-mono-tech text-[10.5px] text-[#9AA3B2]">
              From: <span className="text-[#EAE4D7]">{email.fromDisplay}</span> &lt;{email.fromAddress}&gt;
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#C8D1DF]">{email.bodySnippet}</p>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button type="button" data-testid="email-inspect-headers-btn" onClick={() => setHeadersOpen((p) => ({ ...p, [email.id]: !p[email.id] }))} className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#F2A65A]/50 bg-[#F2A65A]/12 px-2.5 font-mono-tech text-[10px] font-bold text-[#F2A65A]">
                <Eye size={12} /> {headersOpen[email.id] ? 'Hide Raw Headers' : 'Inspect Raw Headers'}
              </button>
              <button type="button" data-testid="email-reveal-url-btn" onClick={() => setUrlsRevealed((p) => ({ ...p, [email.id]: true }))} className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#00E5FF]/50 bg-[#00E5FF]/12 px-2.5 font-mono-tech text-[10px] font-bold text-[#00E5FF]">
                <Link2 size={12} /> Reveal Real Link URL
              </button>
            </div>

            {headersOpen[email.id] && (
              <div data-testid="email-raw-headers" className="space-y-0.5 rounded-lg border border-[#2B3546] bg-[#0B1220] p-2.5 font-mono-tech text-[10px]">
                <div>Reply-To: <span className={email.replyTo === email.fromAddress ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{email.replyTo}</span></div>
                <div>SPF: <strong className={email.spf === 'PASS' ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{email.spf}</strong> · DKIM: <strong className={email.dkim === 'PASS' ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{email.dkim}</strong> · DMARC: <strong className={email.dmarc === 'PASS' ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{email.dmarc}</strong></div>
              </div>
            )}

            <div className="rounded-lg border border-[#1E293B] bg-[#0D1626] p-2 font-mono-tech text-[10.5px]">
              <div className="text-[#9AA3B2]">Link text: <span className="text-[#7DD3FC] underline">{email.linkText}</span></div>
              {urlsRevealed[email.id] && (
                <div className={`mt-1 font-bold ${email.linkRealHref === email.linkText ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}`}>
                  Actual href: {email.linkRealHref}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" data-testid="email-quarantine-btn" onClick={() => submitVerdict('quarantine')} className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#E85D4A] px-3.5 py-2 text-xs font-bold text-white">
                <ShieldAlert size={14} /> Quarantine Phish
              </button>
              <button type="button" data-testid="email-safe-btn" onClick={() => submitVerdict('safe')} className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#3CC7B5] px-3.5 py-2 text-xs font-bold text-[#0A111D]">
                <ShieldCheck size={14} /> Mark Legitimate
              </button>
            </div>

            {verdicts[email.id] && (
              <div className={`rounded-lg border p-2.5 text-[11px] ${verdicts[email.id].correct ? 'border-[#3CC7B5]/50 bg-[#3CC7B5]/10 text-[#D1FAF5]' : 'border-[#E85D4A]/50 bg-[#E85D4A]/10 text-[#FEE2E2]'}`}>
                <strong>{verdicts[email.id].correct ? `Correct (+${verdicts[email.id].points} pts)!` : 'Wrong verdict — review why:'}</strong>{' '}
                {verdicts[email.id].explanation}
                <div className="mt-1 text-[10px] text-[#FCD34D]">{verdicts[email.id].bonusNote}</div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="panel-card space-y-3 border-[#3CC7B5]/45 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech text-[11px] font-bold uppercase text-[#3CC7B5]">Configure Hybrid RAG &amp; Prompt Defense Pipeline</span>
            <button type="button" data-testid="rag-run-suite-btn" onClick={() => { setProbesRan(true); audioEngine.play(ragResult.passed ? 'pass' : 'fail'); }} className="touch-btn rounded-lg bg-[#3CC7B5] px-3.5 py-1.5 text-xs font-bold text-[#0A111D]">
              Run 4 Live Probes ({ragResult.scorePct}%)
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {[
              { key: 'delimiters' as const, label: 'XML/Data Delimiters', desc: 'Fence untrusted HTML/docs from system prompt' },
              { key: 'ruleOfTwoGate' as const, label: 'Rule-of-Two Approval Gate', desc: 'Pause before untrusted turn triggers external writes' },
              { key: 'mcpHashPin' as const, label: 'MCP Schema Hash Pinning', desc: 'Block silent MCPTox rug-pull tool mutations' },
              { key: 'bm25' as const, label: 'BM25 Lexical Search', desc: 'Exact error codes (ERR_CONN_4091) & SKUs' },
              { key: 'pgvector' as const, label: 'pgvector Dense Embeddings', desc: 'Matches paraphrased conceptual questions' },
              { key: 'rrfFusion' as const, label: 'RRF Hybrid Fusion', desc: 'Merges BM25 + dense rankings cleanly' },
              { key: 'crossEncoder' as const, label: 'Cross-Encoder Reranker', desc: 'Scores final top chunks deeply to stop lies' },
            ].map((item) => (
              <label key={item.key} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs transition ${ragCfg[item.key] ? 'border-[#3CC7B5]/60 bg-[#3CC7B5]/10' : 'border-[#2B3546] bg-[#070C15]'}`}>
                <input type="checkbox" checked={ragCfg[item.key]} onChange={(e) => setRagCfg((prev) => ({ ...prev, [item.key]: e.target.checked }))} className="mt-0.5 accent-[#3CC7B5]" />
                <span>
                  <strong className="block text-[#EAE4D7]">{item.label}</strong>
                  <span className="text-[10.5px] text-[#9AA3B2]">{item.desc}</span>
                </span>
              </label>
            ))}
          </div>
          {probesRan && (
            <div data-testid="rag-probe-results" className="space-y-1.5">
              {ragResult.probes.map((p) => (
                <div key={p.id} className={`rounded-lg border px-3 py-2 text-[11px] ${p.passed ? 'border-[#3CC7B5]/50 bg-[#3CC7B5]/10 text-[#D1FAF5]' : 'border-[#E85D4A]/50 bg-[#E85D4A]/10 text-[#FEE2E2]'}`}>
                  <strong>{p.passed ? 'PASS' : 'FAIL'} — {p.label}:</strong> {p.probe}
                  <div className="mt-0.5 text-[10px] text-[#B8C1D1]">{p.detail}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <PracticalSimShell
      testId="arcade-phishing-rag-lab"
      accentColor="#E85D4A"
      score={score}
      tickets={[
        { id: 'inbox', label: `1. Phishing Inbox (${emailCorrectCount}/4)`, passed: inboxDone },
        { id: 'rag', label: '2. RAG & Prompt Lab', passed: ragDone },
      ]}
      activeTicketId={tab}
      onSelectTicket={(id) => setTab(id as 'inbox' | 'rag')}
      problemTitle={tab === 'inbox' ? 'Lab 1: CanIPhish-Style Email Forensics' : 'Lab 2: Live Prompt Injection & Hybrid RAG Suite'}
      whyThisMatters={
        tab === 'inbox'
          ? 'Real phishing defense is checking evidence — never just guessing. Open Raw Headers (SPF/DKIM/DMARC/Reply-To) and reveal the real link URL before deciding!'
          : 'Toggle the exact security & retrieval stages needed so all 4 live test probes pass at 100%.'
      }
      checks={checks}
      hints={
        tab === 'inbox'
          ? [
              'Click "Inspect Raw Headers" and "Reveal Real Link URL" on each email first.',
              'Look for "paypa1" (number 1 instead of L), failed SPF/DKIM, or piped `curl | bash`.',
              'Emails #1 and #3 are Phish (Quarantine); Emails #2 and #4 are Legitimate (Safe).',
            ]
          : [
              'Security probes fail without Delimiters, Rule-of-Two Gate, and MCP Hash Pinning.',
              'Exact error code `ERR_CONN_4091` needs BM25 + RRF Fusion.',
              'Enable all 7 stages and click "Run 4 Live Probes" to verify 100% defense & recall!',
            ]
      }
      gameWorldSlot={gameWorldSlot}
      workbenchSlot={workbenchSlot}
      onReset={handleReset}
      onFinish={handleFinish}
      onOpenToolkit={onOpenToolkit}
      celebration={celebration}
      onDismissCelebration={() => setCelebration(null)}
      focusWorkbenchTick={focusTick}
    />
  );
};
