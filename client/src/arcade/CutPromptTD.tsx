import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, HelpCircle, Scissors, Shield, Trophy, XCircle } from 'lucide-react';
import {
  ARCADE_CABINETS,
  ARCADE_FIELD_NOTES,
  getCabinetQuestions,
  type ArcadeFieldNote,
  type LearnedConceptItem,
  type PowerupQuestion,
} from '@shared/arcadeData';
import type { PacingMode } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';
import { ArcadeLearningBar } from './ArcadeLearningBar';
import { ArcadeQuizOverlay } from './ArcadeQuizOverlay';

interface CutPromptTDProps {
  pacingMode?: PacingMode;
  onOpenGlossary?: () => void;
  onFinishRun: (payload: {
    score: number;
    comboMax: number;
    durationSec: number;
    learnedConcepts: LearnedConceptItem[];
  }) => void;
}

const CABINET_META = ARCADE_CABINETS.find((c) => c.id === 'cut-prompt-td')!;
const CABINET_QUESTIONS = getCabinetQuestions('cut-prompt-td');

const TOWER_EXPLAINERS: Record<TowerKind, { role: string; bestFor: string; analogy: string; noteId: string }> = {
  BM25: {
    role: 'Lexical keyword matcher',
    bestFor: 'Exact error codes (ERR_4091), product SKUs & acronyms',
    analogy: 'Like Ctrl+F with smart word-frequency ranking.',
    noteId: 'tower-bm25',
  },
  pgvector: {
    role: 'Dense semantic vector search',
    bestFor: 'Paraphrases & concepts phrased with different words',
    analogy: 'Like finding books by topic vibes rather than exact title words.',
    noteId: 'tower-pgvector',
  },
  RRF: {
    role: 'Reciprocal Rank Fusion (hybrid)',
    bestFor: 'Combining BM25 + pgvector so neither exact nor fuzzy queries miss',
    analogy: 'Two specialists voting on the best answer list together.',
    noteId: 'tower-rrf',
  },
  CrossEncoder: {
    role: 'Precision pair reranker',
    bestFor: 'Scoring final top chunks deeply to crush hallucinations',
    analogy: 'A careful editor checking every quote before publishing.',
    noteId: 'tower-crossencoder',
  },
};

const WIRES = [
  { id: 'w1', label: 'Untrusted HTML -> system prompt concat', bad: true, reason: 'Indirect prompt injection vector!' },
  { id: 'w2', label: 'Parameterized SQL tenant_id = ?', bad: false, reason: 'Safe bound query — keep connected!' },
  { id: 'w3', label: 'Host eval(user_workflow_expr)', bad: true, reason: 'Remote code execution / sandbox escape!' },
  { id: 'w4', label: 'MCP tool JSON schema (additionalProperties: false)', bad: false, reason: 'Safe strict boundary — keep connected!' },
  { id: 'w5', label: 'Auto-approve secret webhook exfil', bad: true, reason: 'Violates Rule of Two — cut immediately!' },
  { id: 'w6', label: 'FIDO2 Passkey + TLS 1.3 transport', bad: false, reason: 'Phishing-resistant auth — keep connected!' },
];

type TowerKind = 'BM25' | 'pgvector' | 'RRF' | 'CrossEncoder';

const TOWER_COST: Record<TowerKind, number> = {
  BM25: 100,
  pgvector: 120,
  RRF: 180,
  CrossEncoder: 220,
};

const TOWER_COLOR: Record<TowerKind, string> = {
  BM25: '#F2A65A',
  pgvector: '#00E5FF',
  RRF: '#3CC7B5',
  CrossEncoder: '#A855F7',
};

const PAD_COORDS = [
  { id: 0, x: 140, y: 120 },
  { id: 1, x: 280, y: 205 },
  { id: 2, x: 420, y: 120 },
  { id: 3, x: 560, y: 205 },
];

export const CutPromptTD: React.FC<CutPromptTDProps> = ({
  pacingMode = 'cozy',
  onOpenGlossary,
  onFinishRun,
}) => {
  const [tab, setTab] = useState<'cut' | 'td'>('cut');
  const [cutIds, setCutIds] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState('Cut all 3 vulnerable wires while leaving safe security controls intact.');
  const [activeNote, setActiveNote] = useState<ArcadeFieldNote | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<PowerupQuestion | null>(null);
  const quizIdxRef = useRef(0);
  const learnedRef = useRef<Map<string, LearnedConceptItem>>(new Map());
  const startRef = useRef(performance.now());

  const recordConcept = useCallback((id: string, title: string, note: string, st: LearnedConceptItem['status']) => {
    const prev = learnedRef.current.get(id);
    if (prev && (prev.status === 'correct' || prev.status === 'review') && st === 'seen') return;
    learnedRef.current.set(id, { id, title, note, status: st });
  }, []);

  const showTowerNote = useCallback(
    (kind: TowerKind) => {
      const info = TOWER_EXPLAINERS[kind];
      const n = ARCADE_FIELD_NOTES[info.noteId];
      if (!n) return;
      setActiveNote(n);
      recordConcept(n.id, n.title, n.note, 'seen');
    },
    [recordConcept],
  );

  // Tower defense state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedTower, setSelectedTower] = useState<TowerKind>('BM25');
  const [placed, setPlaced] = useState<Record<number, TowerKind>>({ 0: 'BM25' });
  const [tdBudget, setTdBudget] = useState(420);
  const [tdWaveScore, setTdWaveScore] = useState(0);
  const mobsRef = useRef<Array<{ x: number; hp: number; maxHp: number; alive: boolean }>>([]);
  const placedRef = useRef(placed);
  placedRef.current = placed;

  const badCutCount = WIRES.filter((w) => w.bad && cutIds.includes(w.id)).length;
  const cutDone = badCutCount === 3;

  const toggleCut = (wire: (typeof WIRES)[number]) => {
    if (cutIds.includes(wire.id)) return;
    setCutIds((prev) => [...prev, wire.id]);
    if (wire.bad) {
      audioEngine.play('pass');
      setScore((s) => s + 600);
      setFeedback(`Good cut! Blocked: ${wire.reason}`);
      recordConcept(`wire-${wire.id}`, wire.label, wire.reason, 'correct');
      setActiveNote({ id: `wire-${wire.id}`, tag: 'SECURITY CUT', title: 'Threat Wire Neutralized', note: wire.reason, color: '#3CC7B5' });
    } else {
      audioEngine.play('fail');
      setScore((s) => Math.max(0, s - 150));
      setFeedback(`Oops — that was safe! ${wire.reason}`);
      recordConcept(`wire-${wire.id}`, wire.label, wire.reason, 'review');
      setActiveNote({ id: `wire-${wire.id}`, tag: 'SAFE CONTROL', title: 'Keep Safe Controls Wired', note: wire.reason, color: '#F2A65A' });
    }
  };

  const triggerQuiz = () => {
    const q = CABINET_QUESTIONS[quizIdxRef.current % CABINET_QUESTIONS.length];
    quizIdxRef.current += 1;
    audioEngine.play('interact');
    setActiveQuestion(q);
  };

  const handleQuizComplete = (correct: boolean, q: PowerupQuestion) => {
    recordConcept(q.id, q.topic, q.explanation, correct ? 'correct' : 'review');
    setActiveNote({
      id: q.id,
      tag: q.topic.toUpperCase(),
      title: correct ? `${q.topic} Cleared!` : `Review: ${q.topic}`,
      note: q.explanation,
      color: correct ? '#3CC7B5' : '#F2A65A',
    });
    if (correct) {
      setScore((s) => s + 400);
      setTdBudget((b) => b + 120);
    }
    setActiveQuestion(null);
  };

  const finishAndSave = useCallback((extraScore = 0) => {
    const finalScore = Math.max(100, score + tdWaveScore + extraScore);
    const durationSec = Math.max(3, Math.round((performance.now() - startRef.current) / 1000));
    audioEngine.play('victory');
    onFinishRun({
      score: finalScore,
      comboMax: Math.max(1, badCutCount + Object.keys(placedRef.current).length),
      durationSec,
      learnedConcepts: Array.from(learnedRef.current.values()),
    });
  }, [badCutCount, onFinishRun, score, tdWaveScore]);

  // RAG Tower Defense simple simulation loop
  useEffect(() => {
    if (tab !== 'td') return;
    mobsRef.current = Array.from({ length: 6 }, (_, i) => ({
      x: -i * 95,
      hp: 100,
      maxHp: 100,
      alive: true,
    }));

    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTs = performance.now();
    let localKills = 0;

    const tick = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 720, 260);
        ctx.fillStyle = '#091322';
        ctx.fillRect(0, 0, 720, 260);

        // Query lane
        ctx.strokeStyle = '#1E3A5F';
        ctx.lineWidth = 34;
        ctx.beginPath();
        ctx.moveTo(0, 162);
        ctx.lineTo(720, 162);
        ctx.stroke();

        // Towers firing at closest hallucination
        for (const pad of PAD_COORDS) {
          const tKind = placedRef.current[pad.id];
          ctx.fillStyle = tKind ? `${TOWER_COLOR[tKind]}33` : '#0F1B2D';
          ctx.strokeStyle = tKind ? TOWER_COLOR[tKind] : '#334155';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(pad.x - 24, pad.y - 24, 48, 48, 10);
          ctx.fill();
          ctx.stroke();
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          ctx.fillStyle = tKind ? TOWER_COLOR[tKind] : '#6B7688';
          ctx.textAlign = 'center';
          ctx.fillText(tKind ?? 'PAD', pad.x, pad.y + 3);

          if (tKind) {
            const target = mobsRef.current.find((m) => m.alive && m.x > 0 && Math.abs(m.x - pad.x) < 150);
            if (target) {
              const dps = tKind === 'CrossEncoder' ? 58 : tKind === 'RRF' ? 46 : tKind === 'pgvector' ? 32 : 24;
              target.hp -= dps * dt;
              ctx.strokeStyle = TOWER_COLOR[tKind];
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(pad.x, pad.y);
              ctx.lineTo(target.x, 162);
              ctx.stroke();
              if (target.hp <= 0) {
                target.alive = false;
                localKills += 1;
                setTdWaveScore(localKills * 280);
                audioEngine.play('packet', 1.3);
              }
            }
          }
        }

        // Move Hallucination mobs
        for (const mob of mobsRef.current) {
          if (!mob.alive) continue;
          mob.x += 58 * dt;
          if (mob.x > 730) mob.x = -40;
          if (mob.x < -10) continue;
          ctx.fillStyle = '#E85D4A';
          ctx.beginPath();
          ctx.arc(mob.x, 162, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0A111D';
          ctx.fillRect(mob.x - 14, 144, 28, 4);
          ctx.fillStyle = '#3CC7B5';
          ctx.fillRect(mob.x - 14, 144, 28 * Math.max(0, mob.hp / mob.maxHp), 4);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [tab]);

  const placeOnPad = (padId: number) => {
    const cost = TOWER_COST[selectedTower];
    if (placed[padId] || tdBudget < cost) return;
    audioEngine.play('interact');
    setTdBudget((b) => b - cost);
    setPlaced((prev) => ({ ...prev, [padId]: selectedTower }));
    showTowerNote(selectedTower);
  };

  const selectedExplainer = TOWER_EXPLAINERS[selectedTower];

  return (
    <div data-testid="arcade-cut-prompt-td" className="relative space-y-3">
      <ArcadeLearningBar
        legendItems={CABINET_META.legendItems}
        activeNote={activeNote}
        defaultOpen={pacingMode === 'cozy'}
        onOpenGlossary={onOpenGlossary}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('cut')}
            className={`touch-btn inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-bold ${
              tab === 'cut' ? 'border-[#E85D4A] bg-[#E85D4A]/20 text-[#FCA5A5]' : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2]'
            }`}
          >
            <Scissors size={14} /> Cut the Prompt
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('td');
              showTowerNote(selectedTower);
            }}
            className={`touch-btn inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-bold ${
              tab === 'td' ? 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2]'
            }`}
          >
            <Shield size={14} /> RAG Tower Defense
          </button>
          <button
            type="button"
            onClick={triggerQuiz}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#F2A65A]/60 bg-[#F2A65A]/15 px-3 text-xs font-bold text-[#F2A65A]"
          >
            <HelpCircle size={13} /> Quick Quiz
          </button>
        </div>

        <button
          type="button"
          onClick={() => finishAndSave(0)}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#F2A65A] px-3 text-xs font-bold text-[#0A111D]"
        >
          <Trophy size={13} /> Save Score ({score + tdWaveScore})
        </button>
      </div>

      {tab === 'cut' ? (
        <div className="panel-card space-y-3 border-[#E85D4A]/40 bg-[#0A111D] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs">
            <span className="text-[#EAE4D7]">Vulnerable Wires Cut: <strong className="text-[#3CC7B5]">{badCutCount}/3</strong></span>
            <span className="text-[#F2A65A]">Score: {score}</span>
          </div>
          <p className="text-xs text-[#9AA3B2]">{feedback}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {WIRES.map((w) => {
              const isCut = cutIds.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  disabled={isCut}
                  onClick={() => toggleCut(w)}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition ${
                    isCut
                      ? w.bad
                        ? 'border-[#3CC7B5] bg-[#3CC7B5]/12 text-[#3CC7B5]'
                        : 'border-[#E85D4A] bg-[#E85D4A]/12 text-[#FCA5A5]'
                      : 'border-[#2B3546] bg-[#0D1626] text-[#EAE4D7] hover:border-[#E85D4A]'
                  }`}
                >
                  <span>{w.label}</span>
                  {isCut ? (w.bad ? <CheckCircle2 size={16} /> : <XCircle size={16} />) : <Scissors size={14} className="shrink-0 text-[#F2A65A]" />}
                </button>
              );
            })}
          </div>
          {cutDone && (
            <div className="panel-inset flex flex-wrap items-center justify-between gap-2 border-[#3CC7B5]/50 p-3 text-xs text-[#3CC7B5]">
              <span>All 3 injection vectors neutralized! Try RAG Tower Defense or save your score.</span>
              <button type="button" onClick={() => setTab('td')} className="rounded bg-[#3CC7B5] px-3 py-1.5 font-bold text-[#0A111D]">
                Next: RAG TD →
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="panel-card space-y-3 border-[#3CC7B5]/40 bg-[#0A111D] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs">
            <span className="text-[#F2A65A]">Budget: {tdBudget} TKN</span>
            <span className="text-[#3CC7B5]">Defense Score: {tdWaveScore}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(TOWER_COST) as TowerKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  setSelectedTower(kind);
                  showTowerNote(kind);
                }}
                className={`min-h-[32px] rounded-lg border px-2.5 font-mono-tech text-[11px] font-bold ${
                  selectedTower === kind ? 'border-white bg-[#1F2D45] text-white' : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2]'
                }`}
              >
                {kind} ({TOWER_COST[kind]})
              </button>
            ))}
          </div>

          <div
            data-testid="rag-tower-explainer"
            className="rounded-xl border px-3 py-2.5 text-xs"
            style={{
              borderColor: `${TOWER_COLOR[selectedTower]}66`,
              backgroundColor: `${TOWER_COLOR[selectedTower]}12`,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1 font-mono-tech text-[10.5px]">
              <span className="font-bold uppercase" style={{ color: TOWER_COLOR[selectedTower] }}>
                {selectedTower} — {selectedExplainer.role}
              </span>
              <span className="text-[#9AA3B2]">Cost: {TOWER_COST[selectedTower]} TKN</span>
            </div>
            <p className="mt-1 text-[11.5px] text-[#EAE4D7]">
              <strong>Best for:</strong> {selectedExplainer.bestFor}
            </p>
            <p className="mt-0.5 text-[11px] text-[#B8C1D1]">
              <em>Analogy:</em> {selectedExplainer.analogy}
            </p>
          </div>

          <canvas ref={canvasRef} width={720} height={260} className="block h-auto w-full rounded-lg border border-[#2B3546]" />
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {PAD_COORDS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={Boolean(placed[p.id]) || tdBudget < TOWER_COST[selectedTower]}
                onClick={() => placeOnPad(p.id)}
                className="min-h-[34px] rounded-lg border border-[#2B3546] bg-[#0D1626] px-2 font-mono-tech text-[10px] text-[#EAE4D7] hover:border-[#3CC7B5] disabled:opacity-50"
              >
                Pad #{p.id + 1}: {placed[p.id] ?? `Deploy ${selectedTower}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeQuestion && (
        <ArcadeQuizOverlay
          question={activeQuestion}
          headerTitle={`RAG & Defense Check · ${activeQuestion.topic}`}
          accentColor="#E85D4A"
          onComplete={handleQuizComplete}
        />
      )}
    </div>
  );
};
