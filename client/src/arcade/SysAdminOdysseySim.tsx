import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Database, Gauge, Mic } from 'lucide-react';
import {
  INITIAL_FASTAPI_CODE,
  INITIAL_SQL_CODE,
  INITIAL_VOICE_YAML,
  evaluateFastApiPatch,
  evaluateSqlIncidentPatch,
  evaluateVoicePipelineYaml,
} from '@shared/practicalSimEngine';
import type { ArchitectStats } from '@shared/rpgData';
import type { LearnedConceptItem } from '@shared/arcadeData';
import type { PacingMode } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';
import { PracticalSimShell } from './PracticalSimShell';
import { OfficeFloorGameCanvas, type OfficeStation } from './OfficeFloorGameCanvas';
import type { LevelUpCelebration } from './MissionLevelUpModal';
import type { PracticalCompleteCallbackResult } from './ArcadeHubView';

interface SysAdminOdysseySimProps {
  pacingMode: PacingMode;
  reducedMotion: boolean;
  stats: ArchitectStats;
  onOpenToolkit?: () => void;
  onCompletePractical: (payload: {
    taskId: string;
    modeId: 'sysadmin-odyssey-sim';
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }) => Promise<PracticalCompleteCallbackResult>;
  onNextFloor?: () => void;
  onFinishRun: (payload: {
    score: number;
    comboMax: number;
    durationSec: number;
    learnedConcepts: LearnedConceptItem[];
  }) => void;
}

export const SysAdminOdysseySim: React.FC<SysAdminOdysseySimProps> = ({
  reducedMotion,
  stats,
  onOpenToolkit,
  onCompletePractical,
  onNextFloor,
  onFinishRun,
}) => {
  const [opsId, setOpsId] = useState<'o1' | 'o2' | 'o3'>('o1');
  const [fastApiCode, setFastApiCode] = useState(INITIAL_FASTAPI_CODE);
  const [sqlCode, setSqlCode] = useState(INITIAL_SQL_CODE);
  const [voiceYaml, setVoiceYaml] = useState(INITIAL_VOICE_YAML);
  const [celebration, setCelebration] = useState<LevelUpCelebration | null>(null);
  const [justSolvedId, setJustSolvedId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const celebratedRef = useRef<Set<string>>(new Set());
  const startRef = useRef(performance.now());

  const r1 = useMemo(() => evaluateFastApiPatch(fastApiCode), [fastApiCode]);
  const r2 = useMemo(() => evaluateSqlIncidentPatch(sqlCode), [sqlCode]);
  const r3 = useMemo(() => evaluateVoicePipelineYaml(voiceYaml), [voiceYaml]);

  const activeLatency = opsId === 'o1' ? r1.latencyMs : opsId === 'o2' ? r2.queryMs : r3.turnLatencyMs;
  const solvedCount = (r1.passed ? 1 : 0) + (r2.passed ? 1 : 0) + (r3.passed ? 1 : 0);
  const score = (r1.passed ? 1050 : 0) + (r2.passed ? 1050 : 0) + (r3.passed ? 1050 : 0);

  useEffect(() => {
    const items = [
      { id: 'ops-1', stId: 'o1', passed: r1.passed, title: 'Outage 1: FastAPI Async Rescue', badge: 'Event-Loop Hero', xp: 520, tkn: 185, takeaway: 'Replacing blocking time.sleep/requests with async def + await httpx slashed p95 latency from 1,850 ms → 145 ms.' },
      { id: 'ops-2', stId: 'o2', passed: r2.passed, title: 'Outage 2: CRM SQL Leak & Index', badge: 'Index Architect', xp: 580, tkn: 210, takeaway: 'Parameterized tenant_id = ? stops cross-tenant leaks while composite indexing accelerates queries 95×.' },
      { id: 'ops-3', stId: 'o3', passed: r3.passed, title: 'Outage 3: Voice 20 ms & KV Cache', badge: 'Low-Latency Pilot', xp: 600, tkn: 225, takeaway: '20 ms AudioSocket frames + 40–80 ms jitter buffer + VAD barge-in + PagedAttention keep voice turns natural (<500 ms).' },
    ];
    for (const it of items) {
      if (it.passed && !celebratedRef.current.has(it.id)) {
        celebratedRef.current.add(it.id);
        setJustSolvedId(it.stId);
        void onCompletePractical({ taskId: it.id, modeId: 'sysadmin-odyssey-sim', xpEarned: it.xp, tokensEarned: it.tkn, rewardBadge: it.badge }).then((res) => {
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
            floorCleared: r1.passed && r2.passed && r3.passed,
            nextFloorLabel: 'Floor 4: Phishing & RAG',
          });
        });
        break;
      }
    }
  }, [onCompletePractical, r1.passed, r2.passed, r3.passed]);

  const stations: OfficeStation[] = useMemo(
    () => [
      { id: 'o1', label: '1. FastAPI Desk', sublabel: `${r1.latencyMs} ms`, gx: 3.1, gy: 1.9, icon: 'api', passed: r1.passed, threatId: 'rogue-agent-loop', alertText: `${r1.latencyMs} ms`, fixedText: '145 ms ✓', xpReward: 520 },
      { id: 'o2', label: '2. CRM SQL', sublabel: `${r2.leakedRows} leaks`, gx: 5.5, gy: 2.3, icon: 'db', passed: r2.passed, threatId: 'memory-leak-glitch', alertText: 'LEAK/SCAN', fixedText: '4 ms IDX ✓', xpReward: 580 },
      { id: 'o3', label: '3. Voice Rig', sublabel: `${r3.turnLatencyMs} ms`, gx: 4.4, gy: 4.3, icon: 'voice', passed: r3.passed, threatId: 'backprop-leviathan', alertText: `${r3.turnLatencyMs} ms`, fixedText: '260 ms ✓', xpReward: 600 },
    ],
    [r1.latencyMs, r1.passed, r2.leakedRows, r2.passed, r3.passed, r3.turnLatencyMs],
  );

  const handleReset = () => {
    setFastApiCode(INITIAL_FASTAPI_CODE);
    setSqlCode(INITIAL_SQL_CODE);
    setVoiceYaml(INITIAL_VOICE_YAML);
    celebratedRef.current.clear();
    setJustSolvedId(null);
    setCelebration(null);
    startRef.current = performance.now();
  };

  const handleFinish = () => {
    const concepts: LearnedConceptItem[] = [
      { id: 'ops-1', title: 'Async FastAPI Event Loop', note: 'Replace blocking time.sleep/requests with async def + await httpx so one slow call never stalls everyone.', status: r1.passed ? 'correct' : 'review' },
      { id: 'ops-2', title: 'Parameterized SQL & Composite Index', note: 'Filter with `tenant_id = ?` to prevent data leaks and add `CREATE INDEX` to slash latency 95×.', status: r2.passed ? 'correct' : 'review' },
      { id: 'ops-3', title: '20 ms Voice Frame & PagedAttention', note: '20 ms chunks + 40–80 ms jitter buffer + VAD barge-in + PagedAttention keep voice turns smooth (<500 ms).', status: r3.passed ? 'correct' : 'review' },
    ];
    audioEngine.play('victory');
    onFinishRun({ score: Math.max(100, score), comboMax: Math.max(1, solvedCount + 1), durationSec: Math.max(3, Math.round((performance.now() - startRef.current) / 1000)), learnedConcepts: concepts });
  };

  const meta =
    opsId === 'o1'
      ? {
          title: 'Outage 1: FastAPI Event Loop Freeze (1,850 ms)',
          why: 'One user calling `/api/chat` freezes the entire Python worker because `time.sleep` and `requests.get` block the single-threaded asyncio loop.',
          checks: r1.checks,
          hints: [
            'Look at lines 2, 4, and 5 of the Python snippet.',
            'Synchronous `time.sleep` and `requests.get` prevent other coroutines from running.',
            'Switch to `async def`, `await asyncio.sleep(0.05)`, and `await client.get(...)` using httpx.AsyncClient.',
          ] as [string, string, string],
        }
      : opsId === 'o2'
        ? {
            title: 'Outage 2: CRM SQL Tenant Leak & 380 ms Full Scan',
            why: 'The query returns ALL tenants’ deals (1,420 leaked rows!) and scans the whole table because `tenant_id` is neither filtered nor indexed.',
            checks: r2.checks,
            hints: [
              'Notice the missing `tenant_id` check in WHERE and no index statement.',
              'Always parameterize user/tenant filters with `?` or `$1` to block SQL injection.',
              'Add `WHERE tenant_id = ? AND status = \'open\'` plus `CREATE INDEX idx_deals_tenant_status ON deals(tenant_id, status);`.',
            ] as [string, string, string],
          }
        : {
            title: 'Outage 3: Voice AI Lag (940 ms) & KV Cache Thrash',
            why: 'Callers feel awkward silence and get talked over because frames are 120 ms, jitter buffer is 450 ms, VAD barge-in is off, and PagedAttention is disabled.',
            checks: r3.checks,
            hints: [
              'Inspect all 4 YAML keys on the right: `frame_ms`, `jitter_buffer_ms`, `vad_barge_in`, `paged_attention`.',
              '20 ms AudioSocket frames + 40–80 ms buffer absorb minor Wi-Fi jitter cleanly.',
              'Set `frame_ms: 20`, `jitter_buffer_ms: 60`, `vad_barge_in: true`, and `paged_attention: true`.',
            ] as [string, string, string],
          };

  const gameWorldSlot = (
    <OfficeFloorGameCanvas
      floorLabel="FLOOR 3 · SYSADMIN ODYSSEY NOC"
      accentColor="#3CC7B5"
      reducedMotion={reducedMotion}
      stations={stations}
      activeStationId={opsId}
      npcGreeting="Production alerts are screaming! Walk Faisal to the FastAPI, CRM SQL, and Voice stations to drop latency under SLA and unlock Floor 4!"
      statusTelemetry={`ACTIVE: ${activeLatency} ms · ${solvedCount}/3 SLA OK`}
      nextFloorLabel="Floor 4: Phishing & RAG"
      stats={stats}
      justSolvedStationId={justSolvedId}
      onSelectStation={(id, fromInteract) => {
        setOpsId(id as 'o1' | 'o2' | 'o3');
        if (fromInteract) setFocusTick((n) => n + 1);
      }}
      onNextFloor={onNextFloor}
    />
  );

  const workbenchSlot = (
    <div className="space-y-3">
      {opsId === 'o1' && (
        <div className="panel-card space-y-2.5 border-[#3CC7B5]/45 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#3CC7B5]"><Activity size={14} /> api/chat.py · {r1.throughputRps} req/s</span>
            <button type="button" onClick={() => { audioEngine.play('pass'); setFastApiCode(`@app.get("/api/chat")\nasync def chat_endpoint(prompt: str):\n    await asyncio.sleep(0.05)\n    async with httpx.AsyncClient() as client:\n        resp = await client.get("http://ollama:11434/api/generate")\n    return {"reply": resp.text}\n`); }} className="rounded border border-[#2B3546] bg-[#121C2E] px-2.5 py-1 text-[10px] text-[#00E5FF]">
              Load Async Patch
            </button>
          </div>
          <textarea value={fastApiCode} onChange={(e) => setFastApiCode(e.target.value)} rows={8} spellCheck={false} className="font-mono-tech w-full rounded-lg border border-[#2B3546] bg-[#070C15] p-2.5 text-xs text-[#EAE4D7] outline-none focus:border-[#3CC7B5]" />
          <div className="flex flex-wrap justify-between gap-2 font-mono-tech text-[10.5px]">
            <span className={r1.passed ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>p95 Latency: <strong>{r1.latencyMs} ms</strong></span>
            <span className="text-[#9AA3B2]">Target: &lt;200 ms</span>
          </div>
        </div>
      )}

      {opsId === 'o2' && (
        <div className="panel-card space-y-2.5 border-[#F2A65A]/45 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#F2A65A]"><Database size={14} /> crm_query.sql · EXPLAIN ANALYZE</span>
            <button type="button" onClick={() => { audioEngine.play('pass'); setSqlCode(`CREATE INDEX idx_deals_tenant_status ON deals(tenant_id, status);\n\nSELECT id, title, value FROM deals\nWHERE tenant_id = ? AND status = 'open';\n`); }} className="rounded border border-[#2B3546] bg-[#121C2E] px-2.5 py-1 text-[10px] text-[#00E5FF]">
              Load Parameterized + Index Fix
            </button>
          </div>
          <textarea value={sqlCode} onChange={(e) => setSqlCode(e.target.value)} rows={7} spellCheck={false} className="font-mono-tech w-full rounded-lg border border-[#2B3546] bg-[#070C15] p-2.5 text-xs text-[#EAE4D7] outline-none focus:border-[#F2A65A]" />
          <div className="panel-inset space-y-1 p-2.5 font-mono-tech text-[10.5px]">
            <div>Plan: <span className={r2.queryMs <= 10 ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{r2.plan}</span></div>
            <div>Query Time: <strong className={r2.queryMs <= 10 ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{r2.queryMs} ms</strong> · Leaked Tenant B Rows: <strong className={r2.leakedRows === 0 ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{r2.leakedRows}</strong></div>
          </div>
        </div>
      )}

      {opsId === 'o3' && (
        <div className="panel-card space-y-2.5 border-[#A855F7]/45 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#C084FC]"><Mic size={14} /> voice_pipeline.yaml</span>
            <button type="button" onClick={() => { audioEngine.play('pass'); setVoiceYaml(`audio_socket:\n  frame_ms: 20\n  jitter_buffer_ms: 60\n  vad_barge_in: true\ninference:\n  paged_attention: true\n`); }} className="rounded border border-[#2B3546] bg-[#121C2E] px-2.5 py-1 text-[10px] text-[#00E5FF]">
              Load Optimal Voice YAML
            </button>
          </div>
          <textarea value={voiceYaml} onChange={(e) => setVoiceYaml(e.target.value)} rows={7} spellCheck={false} className="font-mono-tech w-full rounded-lg border border-[#2B3546] bg-[#070C15] p-2.5 text-xs text-[#EAE4D7] outline-none focus:border-[#A855F7]" />
          <div className="flex items-center justify-between font-mono-tech text-[10.5px]">
            <span className="inline-flex items-center gap-1"><Gauge size={13} className={r3.passed ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'} /> Turn Latency: <strong className={r3.passed ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}>{r3.turnLatencyMs} ms</strong></span>
            <span className="text-[#9AA3B2]">Target: &lt;500 ms</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <PracticalSimShell
      testId="arcade-sysadmin-odyssey-sim"
      accentColor="#3CC7B5"
      score={score}
      tickets={[
        { id: 'o1', label: '1. Async API', passed: r1.passed },
        { id: 'o2', label: '2. SQL Leak', passed: r2.passed },
        { id: 'o3', label: '3. Voice YAML', passed: r3.passed },
      ]}
      activeTicketId={opsId}
      onSelectTicket={(id) => setOpsId(id as 'o1' | 'o2' | 'o3')}
      problemTitle={meta.title}
      whyThisMatters={meta.why}
      checks={meta.checks}
      hints={meta.hints}
      gameWorldSlot={gameWorldSlot}
      workbenchSlot={workbenchSlot}
      onReset={handleReset}
      onFinish={handleFinish}
      onOpenToolkit={onOpenToolkit}
      celebration={celebration}
      onDismissCelebration={() => setCelebration(null)}
      onNextFloor={onNextFloor}
      focusWorkbenchTick={focusTick}
    />
  );
};
