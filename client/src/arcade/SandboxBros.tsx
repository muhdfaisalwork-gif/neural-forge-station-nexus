import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HelpCircle, RotateCcw, Snowflake, Trophy } from 'lucide-react';
import {
  ARCADE_CABINETS,
  ARCADE_FIELD_NOTES,
  getCabinetQuestions,
  type ArcadeFieldNote,
  type LearnedConceptItem,
  type PowerupQuestion,
} from '@shared/arcadeData';
import type { PacingMode } from '@shared/types';
import { drawArchitect } from '@client/game/characterRig';
import { drawThreatEntity } from '@client/game/enemyRigs';
import { audioEngine } from '@client/audio/audioEngine';
import { overlaps, stepPlatformerBody, type PlatformRect, type RunnerBody } from './platformerPhysics';
import { ArcadeTouchControls } from './ArcadeTouchControls';
import { ArcadeLearningBar } from './ArcadeLearningBar';
import { ArcadeQuizOverlay } from './ArcadeQuizOverlay';

interface SandboxBrosProps {
  pacingMode: PacingMode;
  reducedMotion: boolean;
  onOpenGlossary?: () => void;
  onFinishRun: (payload: {
    score: number;
    comboMax: number;
    durationSec: number;
    learnedConcepts: LearnedConceptItem[];
  }) => void;
}

const CABINET_META = ARCADE_CABINETS.find((c) => c.id === 'sandbox-bros')!;
const CABINET_QUESTIONS = getCabinetQuestions('sandbox-bros');

const ARENA_W = 820;
const ARENA_H = 360;
const PLATFORMS: PlatformRect[] = [
  { x: 0, y: 318, w: ARENA_W, h: 42 },
  { x: 60, y: 232, w: 230, h: 16, oneWay: true },
  { x: 530, y: 232, w: 230, h: 16, oneWay: true },
  { x: 265, y: 148, w: 290, h: 16, oneWay: true },
];

interface ArenaEnemy {
  id: string;
  kind: 'prompt-injection-wyrm' | 'memory-leak-glitch' | 'rogue-agent-loop';
  x: number;
  y: number;
  dir: 1 | -1;
  freezeHits: number; // 0..3 (3 = encapsulated sphere!)
  rollingVx: number;
  alive: boolean;
}

interface Blast {
  x: number;
  y: number;
  vx: number;
  life: number;
}

function spawnWave(wave: number): ArenaEnemy[] {
  const base: ArenaEnemy[] = [
    { id: `w${wave}-1`, kind: 'prompt-injection-wyrm', x: 380, y: 148, dir: 1, freezeHits: 0, rollingVx: 0, alive: true },
    { id: `w${wave}-2`, kind: 'memory-leak-glitch', x: 160, y: 232, dir: 1, freezeHits: 0, rollingVx: 0, alive: true },
    { id: `w${wave}-3`, kind: 'rogue-agent-loop', x: 640, y: 232, dir: -1, freezeHits: 0, rollingVx: 0, alive: true },
  ];
  if (wave >= 2) {
    base.push({ id: `w${wave}-4`, kind: 'rogue-agent-loop', x: 520, y: 318, dir: -1, freezeHits: 0, rollingVx: 0, alive: true });
  }
  return base;
}

export const SandboxBros: React.FC<SandboxBrosProps> = ({
  pacingMode,
  reducedMotion,
  onOpenGlossary,
  onFinishRun,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bodyRef = useRef<RunnerBody>({ x: 120, y: 318 - 52, w: 28, h: 52, vx: 0, vy: 0, onGround: true, coyoteMs: 100, jumpBufferMs: 0, facing: 1 });
  const enemiesRef = useRef<ArenaEnemy[]>(spawnWave(1));
  const blastsRef = useRef<Blast[]>([]);
  const inputRef = useRef({ left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false });
  const scoreRef = useRef(0);
  const comboRef = useRef(1);
  const maxComboRef = useRef(1);
  const waveRef = useRef(1);
  const startTimeRef = useRef(performance.now());
  const endedRef = useRef(false);
  const pausedRef = useRef(false);
  const turboFreezeRef = useRef(false);
  const quizIdxRef = useRef(0);
  const learnedRef = useRef<Map<string, LearnedConceptItem>>(new Map());

  const [hud, setHud] = useState({ score: 0, wave: 1, combo: 1, left: 3, cleared: false, turbo: false });
  const [activeNote, setActiveNote] = useState<ArcadeFieldNote | null>(ARCADE_FIELD_NOTES['freeze-sphere']);
  const [activeQuestion, setActiveQuestion] = useState<PowerupQuestion | null>(null);

  const recordConcept = useCallback((id: string, title: string, note: string, st: LearnedConceptItem['status']) => {
    const prev = learnedRef.current.get(id);
    if (prev && (prev.status === 'correct' || prev.status === 'review') && st === 'seen') return;
    learnedRef.current.set(id, { id, title, note, status: st });
  }, []);

  const showFieldNote = useCallback(
    (noteId: string) => {
      const n = ARCADE_FIELD_NOTES[noteId];
      if (!n) return;
      setActiveNote(n);
      recordConcept(n.id, n.title, n.note, 'seen');
    },
    [recordConcept],
  );

  const triggerQuiz = useCallback(() => {
    if (endedRef.current || pausedRef.current) return;
    pausedRef.current = true;
    const q = CABINET_QUESTIONS[quizIdxRef.current % CABINET_QUESTIONS.length];
    quizIdxRef.current += 1;
    audioEngine.play('interact');
    setActiveQuestion(q);
  }, []);

  const handleQuizComplete = useCallback(
    (correct: boolean, q: PowerupQuestion) => {
      recordConcept(q.id, q.topic, q.explanation, correct ? 'correct' : 'review');
      setActiveNote({
        id: q.id,
        tag: q.topic.toUpperCase(),
        title: correct ? `${q.topic} Cleared!` : `Review: ${q.topic}`,
        note: q.explanation,
        color: correct ? '#3CC7B5' : '#F2A65A',
      });
      if (correct) {
        scoreRef.current += 450;
        turboFreezeRef.current = true;
      }
      setActiveQuestion(null);
      pausedRef.current = false;
      setHud((h) => ({ ...h, score: scoreRef.current, turbo: turboFreezeRef.current }));
    },
    [recordConcept],
  );

  const fireFreeze = useCallback(() => {
    if (endedRef.current || pausedRef.current) return;
    audioEngine.play('shield');
    const b = bodyRef.current;
    blastsRef.current.push({
      x: b.x + (b.facing === 1 ? b.w + 4 : -14),
      y: b.y + 22,
      vx: b.facing * (turboFreezeRef.current ? 560 : 430),
      life: 0.72,
    });
  }, []);

  const reset = useCallback(() => {
    bodyRef.current = { x: 120, y: 318 - 52, w: 28, h: 52, vx: 0, vy: 0, onGround: true, coyoteMs: 100, jumpBufferMs: 0, facing: 1 };
    enemiesRef.current = spawnWave(1);
    blastsRef.current = [];
    scoreRef.current = 0;
    comboRef.current = 1;
    maxComboRef.current = 1;
    waveRef.current = 1;
    startTimeRef.current = performance.now();
    endedRef.current = false;
    pausedRef.current = false;
    turboFreezeRef.current = false;
    quizIdxRef.current = 0;
    learnedRef.current = new Map();
    setActiveQuestion(null);
    setActiveNote(ARCADE_FIELD_NOTES['freeze-sphere']);
    setHud({ score: 0, wave: 1, combo: 1, left: 3, cleared: false, turbo: false });
  }, []);

  const finishNow = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    pausedRef.current = true;
    setActiveQuestion(null);
    const durationSec = Math.max(3, Math.round((performance.now() - startTimeRef.current) / 1000));
    audioEngine.play('victory');
    setHud((h) => ({ ...h, score: scoreRef.current, cleared: true }));
    onFinishRun({
      score: scoreRef.current,
      comboMax: maxComboRef.current,
      durationSec,
      learnedConcepts: Array.from(learnedRef.current.values()),
    });
  }, [onFinishRun]);

  useEffect(() => {
    const isText = (el: EventTarget | null) =>
      el instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || Boolean(el.closest('.cm-editor')));
    const onDown = (e: KeyboardEvent) => {
      if (isText(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = true;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = true;
      if ((k === 'w' || k === 'arrowup') && !inputRef.current.jumpHeld) {
        e.preventDefault();
        inputRef.current.jumpPressed = true;
        inputRef.current.jumpHeld = true;
      }
      if (k === ' ' || k === 'f') {
        e.preventDefault();
        fireFreeze();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = false;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = false;
      if (k === 'w' || k === 'arrowup') {
        inputRef.current.jumpHeld = false;
        inputRef.current.jumpReleased = true;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [fireFreeze]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTs = performance.now();
    let t = 0;

    const loop = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      if (!reducedMotion) t += dt;

      if (!endedRef.current && !pausedRef.current) {
        const body = bodyRef.current;
        stepPlatformerBody(body, inputRef.current, PLATFORMS, dt);
        inputRef.current.jumpPressed = false;
        inputRef.current.jumpReleased = false;
        body.x = Math.max(8, Math.min(ARENA_W - body.w - 8, body.x));

        // Update freeze blasts
        for (const bl of blastsRef.current) {
          bl.x += bl.vx * dt;
          bl.life -= dt;
          for (const foe of enemiesRef.current) {
            if (!foe.alive || foe.freezeHits >= 3) continue;
            if (overlaps(bl.x - 10, bl.y - 10, 20, 20, foe.x - 20, foe.y - 44, 40, 44)) {
              bl.life = 0;
              foe.freezeHits = Math.min(3, foe.freezeHits + 1);
              scoreRef.current += 120;
              audioEngine.play('packet', 1 + foe.freezeHits * 0.15);
              if (foe.freezeHits === 3) {
                showFieldNote('freeze-sphere');
              }
            }
          }
        }
        blastsRef.current = blastsRef.current.filter((b) => b.life > 0 && b.x > 0 && b.x < ARENA_W);

        // Update enemies & rolling sandbox spheres
        let aliveCount = 0;
        for (const foe of enemiesRef.current) {
          if (!foe.alive) continue;
          aliveCount += 1;

          if (foe.rollingVx !== 0) {
            foe.x += foe.rollingVx * dt;
            if (foe.y < 318 && (foe.x < 60 || foe.x > ARENA_W - 60 || (foe.y === 148 && (foe.x < 265 || foe.x > 555)))) {
              foe.y = Math.min(318, foe.y + 84);
            }
            if (foe.x < 24 || foe.x > ARENA_W - 24) {
              foe.alive = false;
              scoreRef.current += 500;
              audioEngine.play('pass');
              continue;
            }
            // Chain-crush other enemies!
            for (const other of enemiesRef.current) {
              if (!other.alive || other.id === foe.id) continue;
              if (Math.hypot(other.x - foe.x, other.y - foe.y) < 42) {
                other.alive = false;
                comboRef.current = Math.min(10, comboRef.current + 1);
                maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
                scoreRef.current += 600 * comboRef.current;
                audioEngine.play('beam');
                showFieldNote('chain-crush');
              }
            }
          } else if (foe.freezeHits >= 3) {
            // Player can kick encapsulated Firecracker Sphere!
            if (overlaps(body.x, body.y, body.w, body.h, foe.x - 22, foe.y - 44, 44, 44)) {
              foe.rollingVx = body.facing * 360;
              scoreRef.current += 350;
              audioEngine.play('beam');
            }
          } else {
            const spd = pacingMode === 'hardcore' ? 92 : 66;
            foe.x += foe.dir * spd * dt;
            if (foe.x < 42) foe.dir = 1;
            if (foe.x > ARENA_W - 42) foe.dir = -1;
          }
        }

        if (aliveCount === 0) {
          if (waveRef.current < 2) {
            waveRef.current += 1;
            enemiesRef.current = spawnWave(waveRef.current);
            scoreRef.current += 800;
            triggerQuiz();
          } else {
            finishNow();
          }
        }

        setHud({
          score: scoreRef.current,
          wave: waveRef.current,
          combo: comboRef.current,
          left: aliveCount,
          cleared: endedRef.current,
          turbo: turboFreezeRef.current,
        });
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, ARENA_W, ARENA_H);
        const bg = ctx.createLinearGradient(0, 0, 0, ARENA_H);
        bg.addColorStop(0, '#0C1628');
        bg.addColorStop(1, '#080F1B');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        for (const p of PLATFORMS) {
          ctx.fillStyle = '#192942';
          ctx.strokeStyle = '#00E5FF';
          ctx.lineWidth = 1.6;
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.strokeRect(p.x, p.y, p.w, p.h);
        }

        for (const bl of blastsRef.current) {
          ctx.fillStyle = '#00E5FF';
          ctx.shadowColor = '#00E5FF';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(bl.x, bl.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const foe of enemiesRef.current) {
          if (!foe.alive) continue;
          if (foe.freezeHits >= 3) {
            ctx.fillStyle = 'rgba(0,229,255,0.28)';
            ctx.strokeStyle = '#00E5FF';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(foe.x, foe.y - 22, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.fillStyle = '#E0FAFF';
            ctx.textAlign = 'center';
            ctx.fillText('KICK!', foe.x, foe.y - 19);
          } else {
            drawThreatEntity(ctx, {
              id: foe.kind,
              x: foe.x,
              y: foe.y,
              scale: 0.6,
              time: t,
              hpRatio: (3 - foe.freezeHits) / 3,
            });
          }
        }

        drawArchitect(ctx, {
          x: bodyRef.current.x + bodyRef.current.w / 2,
          y: bodyRef.current.y + bodyRef.current.h,
          scale: 0.78,
          pose: Math.abs(bodyRef.current.vx) > 20 ? 'run' : 'shield',
          facing: bodyRef.current.facing,
          time: t,
          shieldLabel: '',
        });
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [finishNow, pacingMode, reducedMotion, showFieldNote, triggerQuiz]);

  return (
    <div data-testid="arcade-sandbox-bros" className="space-y-3">
      <ArcadeLearningBar
        legendItems={CABINET_META.legendItems}
        activeNote={activeNote}
        defaultOpen={pacingMode === 'cozy'}
        onOpenGlossary={onOpenGlossary}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00E5FF]/45 bg-[#0D1626] px-4 py-2 font-mono-tech text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-[#00E5FF]">SCORE: {hud.score}</span>
          <span className="text-[#F2A65A]">FLOOR: {hud.wave}/2</span>
          <span className="text-[#3CC7B5]">COMBO ×{hud.combo}</span>
          <span className="text-[#E85D4A]">THREATS: {hud.left}</span>
          {hud.turbo && <span className="text-[#F2A65A]">TURBO FREEZE</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fireFreeze}
            className="inline-flex min-h-[30px] items-center gap-1 rounded bg-[#00E5FF] px-2.5 text-[11px] font-bold text-[#0A111D]"
          >
            <Snowflake size={12} /> Freeze [Space]
          </button>
          <button
            type="button"
            onClick={triggerQuiz}
            className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#F2A65A]/60 bg-[#F2A65A]/15 px-2.5 text-[11px] font-bold text-[#F2A65A]"
          >
            <HelpCircle size={12} /> Quick Quiz
          </button>
          <button
            type="button"
            onClick={finishNow}
            className="min-h-[30px] rounded bg-[#3CC7B5] px-2.5 text-[11px] font-bold text-[#0A111D]"
          >
            Save Score
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#2B3546] bg-[#10141B] px-2.5 text-[11px] text-[#EAE4D7]"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-[#00E5FF]/35 bg-[#08101C]">
        <canvas ref={canvasRef} width={ARENA_W} height={ARENA_H} className="block h-auto w-full" />
        {activeQuestion && (
          <ArcadeQuizOverlay
            question={activeQuestion}
            headerTitle={`Floor ${hud.wave} Check · ${activeQuestion.topic}`}
            accentColor="#00E5FF"
            onComplete={handleQuizComplete}
          />
        )}
        {hud.cleared && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060B14]/85 p-3">
            <div className="panel-card flex flex-col items-center gap-2 border-[#00E5FF] p-5 text-center">
              <Trophy size={28} className="text-[#F2A65A]" />
              <div className="text-base font-bold text-[#EAE4D7]">Containment Tower Secured!</div>
              <div className="font-mono-tech text-xs text-[#3CC7B5]">Score: {hud.score} · Max Combo ×{maxComboRef.current}</div>
              <button type="button" onClick={reset} className="touch-btn mt-1 rounded-lg bg-[#00E5FF] px-4 py-2 text-xs font-bold text-[#0A111D]">
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      <ArcadeTouchControls
        onLeftChange={(p) => (inputRef.current.left = p)}
        onRightChange={(p) => (inputRef.current.right = p)}
        onJumpStart={() => {
          if (!inputRef.current.jumpHeld) inputRef.current.jumpPressed = true;
          inputRef.current.jumpHeld = true;
        }}
        onJumpEnd={() => {
          inputRef.current.jumpHeld = false;
          inputRef.current.jumpReleased = true;
        }}
        onAction={fireFreeze}
        actionLabel="FREEZE"
      />
    </div>
  );
};
