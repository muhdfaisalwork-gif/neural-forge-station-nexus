import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Shield, Trophy, Zap } from 'lucide-react';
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
import {
  DEFAULT_PLATFORMER_PARAMS,
  overlaps,
  stepPlatformerBody,
  tickEnemyTelegraph,
  updateLookAheadCamera,
  type PlatformRect,
  type RunnerBody,
} from './platformerPhysics';
import { ArcadeTouchControls } from './ArcadeTouchControls';
import { ArcadeLearningBar } from './ArcadeLearningBar';
import { ArcadeQuizOverlay } from './ArcadeQuizOverlay';

interface SuperArchitectBrosProps {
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

const CABINET_META = ARCADE_CABINETS.find((c) => c.id === 'super-architect-bros')!;
const CABINET_QUESTIONS = getCabinetQuestions('super-architect-bros');

const BOSS_GATE_QUESTION: PowerupQuestion = {
  id: 'boss-gate-1-1',
  topic: 'Boss Bridge Gate',
  prompt: 'Select the PyTorch line that clears old gradients before loss.backward() so training does not explode:',
  options: ['model.eval()', 'optimizer.zero_grad()', 'torch.save()'],
  correctIndex: 1,
  rewardLabel: 'Drop Boss Bridge (+1,200 pts)',
  explanation: 'PyTorch adds new gradients onto old ones by default. Calling optimizer.zero_grad() resets gradient buffers before each step so weights update cleanly.',
};

const LEVEL_W = 1980;
const GROUND_Y = 300;
const VIEW_H = 360;

const PLATFORMS: PlatformRect[] = [
  { x: 0, y: GROUND_Y, w: 620, h: 60 },
  { x: 690, y: GROUND_Y, w: 540, h: 60 },
  { x: 1300, y: GROUND_Y, w: 680, h: 60 },
  // Elevated one-way platforms
  { x: 250, y: 222, w: 120, h: 16, oneWay: true },
  { x: 460, y: 186, w: 120, h: 16, oneWay: true },
  { x: 840, y: 215, w: 140, h: 16, oneWay: true },
  { x: 1060, y: 175, w: 120, h: 16, oneWay: true },
  { x: 1450, y: 222, w: 140, h: 16, oneWay: true },
];

const INITIAL_BLOCKS = [
  { id: 'b1', x: 300, y: 162, used: false, qIdx: 0 },
  { id: 'b2', x: 890, y: 155, used: false, qIdx: 1 },
  { id: 'b3', x: 1500, y: 156, used: false, qIdx: 2 },
];

const INITIAL_TOKENS = Array.from({ length: 18 }, (_, i) => ({
  id: `t-${i}`,
  x: 150 + i * 94,
  y: i % 3 === 1 ? 150 : 258,
  collected: false,
}));

const INITIAL_ENEMIES = [
  { id: 'e1', x: 470, y: GROUND_Y - 34, minX: 390, maxX: 560, dir: 1, alive: true, timer: 0, kind: 'memory-leak-glitch' as const },
  { id: 'e2', x: 880, y: GROUND_Y - 34, minX: 740, maxX: 1120, dir: -1, alive: true, timer: 1.1, kind: 'rogue-agent-loop' as const },
  { id: 'e3', x: 1520, y: GROUND_Y - 34, minX: 1380, maxX: 1690, dir: 1, alive: true, timer: 0.5, kind: 'prompt-injection-wyrm' as const },
];

export const SuperArchitectBros: React.FC<SuperArchitectBrosProps> = ({
  pacingMode,
  reducedMotion,
  onOpenGlossary,
  onFinishRun,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bodyRef = useRef<RunnerBody>({
    x: 118,
    y: GROUND_Y - 52,
    w: 28,
    h: 52,
    vx: 0,
    vy: 0,
    onGround: true,
    coyoteMs: 100,
    jumpBufferMs: 0,
    facing: 1,
  });
  const camXRef = useRef(0);
  const blocksRef = useRef(INITIAL_BLOCKS.map((b) => ({ ...b })));
  const tokensRef = useRef(INITIAL_TOKENS.map((t) => ({ ...t })));
  const enemiesRef = useRef(INITIAL_ENEMIES.map((e) => ({ ...e })));
  const inputRef = useRef({ left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false });
  const scoreRef = useRef(0);
  const comboRef = useRef(1);
  const maxComboRef = useRef(1);
  const shieldRef = useRef(false);
  const speedBoostRef = useRef(0);
  const startTimeRef = useRef(performance.now());
  const pausedRef = useRef(false);
  const endedRef = useRef(false);
  const tokenNoteShownRef = useRef(false);
  const learnedRef = useRef<Map<string, LearnedConceptItem>>(new Map());

  const [hud, setHud] = useState({ score: 0, tokens: 0, combo: 1, shield: false, speed: false, bridgeOpen: false });
  const [activeNote, setActiveNote] = useState<ArcadeFieldNote | null>(ARCADE_FIELD_NOTES['debug-pipe']);
  const [activeQuestion, setActiveQuestion] = useState<PowerupQuestion | null>(null);
  const [bossGateOpen, setBossGateOpen] = useState(false);
  const [status, setStatus] = useState<'playing' | 'cleared'>('playing');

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

  const resetGame = useCallback(() => {
    bodyRef.current = { x: 118, y: GROUND_Y - 52, w: 28, h: 52, vx: 0, vy: 0, onGround: true, coyoteMs: 100, jumpBufferMs: 0, facing: 1 };
    camXRef.current = 0;
    blocksRef.current = INITIAL_BLOCKS.map((b) => ({ ...b }));
    tokensRef.current = INITIAL_TOKENS.map((t) => ({ ...t }));
    enemiesRef.current = INITIAL_ENEMIES.map((e) => ({ ...e }));
    scoreRef.current = 0;
    comboRef.current = 1;
    maxComboRef.current = 1;
    shieldRef.current = false;
    speedBoostRef.current = 0;
    startTimeRef.current = performance.now();
    pausedRef.current = false;
    endedRef.current = false;
    tokenNoteShownRef.current = false;
    learnedRef.current = new Map();
    setActiveNote(ARCADE_FIELD_NOTES['debug-pipe']);
    setActiveQuestion(null);
    setBossGateOpen(false);
    setStatus('playing');
    setHud({ score: 0, tokens: 0, combo: 1, shield: false, speed: false, bridgeOpen: false });
  }, []);

  const handleQuizComplete = useCallback(
    (correct: boolean, q: PowerupQuestion) => {
      recordConcept(q.id, q.topic, q.explanation, correct ? 'correct' : 'review');
      setActiveNote({
        id: q.id,
        tag: q.topic.toUpperCase(),
        title: correct ? `${q.topic} Mastered!` : `Review: ${q.topic}`,
        note: q.explanation,
        color: correct ? '#3CC7B5' : '#F2A65A',
      });
      if (correct) {
        scoreRef.current += 450;
        comboRef.current = Math.min(8, comboRef.current + 1);
        maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
        if (q.rewardLabel.toLowerCase().includes('shield')) {
          shieldRef.current = true;
        } else {
          speedBoostRef.current = 12;
        }
      } else {
        comboRef.current = 1;
      }
      setActiveQuestion(null);
      pausedRef.current = false;
      setHud((h) => ({ ...h, score: scoreRef.current, combo: comboRef.current, shield: shieldRef.current, speed: speedBoostRef.current > 0 }));
    },
    [recordConcept],
  );

  const finishLevel = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    pausedRef.current = true;
    scoreRef.current += 1200;
    const durationSec = Math.max(3, Math.round((performance.now() - startTimeRef.current) / 1000));
    audioEngine.play('victory');
    setActiveQuestion(null);
    setBossGateOpen(false);
    setStatus('cleared');
    setHud((h) => ({ ...h, score: scoreRef.current, bridgeOpen: true }));
    onFinishRun({
      score: scoreRef.current,
      comboMax: maxComboRef.current,
      durationSec,
      learnedConcepts: Array.from(learnedRef.current.values()),
    });
  }, [onFinishRun]);

  const handleBossGateComplete = useCallback(
    (correct: boolean, q: PowerupQuestion) => {
      recordConcept(q.id, 'PyTorch zero_grad()', q.explanation, correct ? 'correct' : 'review');
      finishLevel();
    },
    [finishLevel, recordConcept],
  );

  // Keyboard bindings
  useEffect(() => {
    const isText = (el: EventTarget | null) =>
      el instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || Boolean(el.closest('.cm-editor')));
    const onDown = (e: KeyboardEvent) => {
      if (isText(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = true;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = true;
      if ((k === 'w' || k === 'arrowup' || k === ' ') && !inputRef.current.jumpHeld) {
        e.preventDefault();
        inputRef.current.jumpPressed = true;
        inputRef.current.jumpHeld = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = false;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = false;
      if (k === 'w' || k === 'arrowup' || k === ' ') {
        inputRef.current.jumpHeld = false;
        inputRef.current.jumpReleased = true;
      }
    };
    const onBlur = () => {
      inputRef.current = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let viewW = 860;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      viewW = Math.max(300, Math.round(rect.width));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(VIEW_H * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${VIEW_H}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const frame = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      if (!reducedMotion) elapsed += dt;

      if (!pausedRef.current && !endedRef.current) {
        const params = {
          ...DEFAULT_PLATFORMER_PARAMS,
          maxSpeed: speedBoostRef.current > 0 ? 375 : pacingMode === 'hardcore' ? 320 : 285,
        };
        if (speedBoostRef.current > 0) speedBoostRef.current = Math.max(0, speedBoostRef.current - dt);

        const body = bodyRef.current;
        const step = stepPlatformerBody(body, inputRef.current, PLATFORMS, dt, params);
        inputRef.current.jumpPressed = false;
        inputRef.current.jumpReleased = false;
        if (step.jumped) audioEngine.play('step', 1.4);

        // World bounds & pit respawn
        if (body.x < 8) {
          body.x = 8;
          body.vx = 0;
        }
        if (body.x > LEVEL_W - 60) body.x = LEVEL_W - 60;
        if (body.y > VIEW_H + 80) {
          body.x = Math.max(60, body.x - 160);
          body.y = GROUND_Y - 120;
          body.vy = 0;
          comboRef.current = 1;
          audioEngine.play('fail');
        }

        // Collect tokens
        let collectedCount = 0;
        for (const tok of tokensRef.current) {
          if (tok.collected) {
            collectedCount += 1;
            continue;
          }
          if (overlaps(body.x, body.y, body.w, body.h, tok.x - 10, tok.y - 10, 20, 20)) {
            tok.collected = true;
            collectedCount += 1;
            scoreRef.current += 100 * comboRef.current;
            audioEngine.play('packet', 1 + comboRef.current * 0.08);
            if (!tokenNoteShownRef.current) {
              tokenNoteShownRef.current = true;
              showFieldNote('collect-token');
            }
          }
        }

        // Hit ? Compute Blocks
        for (const blk of blocksRef.current) {
          if (!blk.used && overlaps(body.x, body.y, body.w, body.h, blk.x, blk.y, 34, 34)) {
            blk.used = true;
            pausedRef.current = true;
            audioEngine.play('interact');
            setActiveQuestion(CABINET_QUESTIONS[blk.qIdx % CABINET_QUESTIONS.length]);
            break;
          }
        }

        // Update patrolling enemies with 0.6s telegraph
        for (const foe of enemiesRef.current) {
          if (!foe.alive) continue;
          const tg = tickEnemyTelegraph(foe.timer, dt);
          foe.timer = tg.timer;
          const spd = tg.state === 'attack' ? 115 : tg.state === 'telegraph' ? 0 : 62;
          foe.x += foe.dir * spd * dt;
          if (foe.x < foe.minX) foe.dir = 1;
          if (foe.x > foe.maxX) foe.dir = -1;

          if (overlaps(body.x, body.y, body.w, body.h, foe.x - 18, foe.y, 36, 34)) {
            if (body.vy > 40 && body.y + body.h < foe.y + 22) {
              // Stomp!
              foe.alive = false;
              body.vy = -440;
              scoreRef.current += 350 * comboRef.current;
              comboRef.current = Math.min(8, comboRef.current + 1);
              maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
              audioEngine.play('beam');
              showFieldNote(
                foe.kind === 'memory-leak-glitch'
                  ? 'stomp-memory-leak'
                  : foe.kind === 'rogue-agent-loop'
                    ? 'stomp-rogue-loop'
                    : 'stomp-wyrm',
              );
            } else if (shieldRef.current) {
              shieldRef.current = false;
              foe.alive = false;
              body.vy = -280;
              audioEngine.play('shield');
              showFieldNote(
                foe.kind === 'memory-leak-glitch'
                  ? 'stomp-memory-leak'
                  : foe.kind === 'rogue-agent-loop'
                    ? 'stomp-rogue-loop'
                    : 'stomp-wyrm',
              );
            } else {
              // Bounce back cleanly (friendly pacing)
              body.vx = -body.facing * 220;
              body.vy = -260;
              comboRef.current = 1;
              audioEngine.play('fail');
            }
          }
        }

        // Boss Bridge Switch at x = 1830
        if (body.x >= 1800 && !endedRef.current) {
          pausedRef.current = true;
          setBossGateOpen(true);
        }

        camXRef.current = updateLookAheadCamera(camXRef.current, body.x, body.facing, viewW, LEVEL_W, dt);

        if (Math.round(elapsed * 12) !== Math.round((elapsed - dt) * 12)) {
          setHud({
            score: scoreRef.current,
            tokens: collectedCount,
            combo: comboRef.current,
            shield: shieldRef.current,
            speed: speedBoostRef.current > 0,
            bridgeOpen: false,
          });
        }
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        ctx.save();
        ctx.scale(dpr, dpr);
        renderPlatformer(ctx, viewW, VIEW_H, camXRef.current, elapsed, bodyRef.current, blocksRef.current, tokensRef.current, enemiesRef.current);
        ctx.restore();
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [pacingMode, reducedMotion, showFieldNote]);

  return (
    <div data-testid="arcade-super-architect-bros" className="space-y-3">
      <ArcadeLearningBar
        legendItems={CABINET_META.legendItems}
        activeNote={activeNote}
        defaultOpen={pacingMode === 'cozy'}
        onOpenGlossary={onOpenGlossary}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2A65A]/45 bg-[#0D1626] px-4 py-2 font-mono-tech text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-[#F2A65A]">SCORE: {hud.score}</span>
          <span className="text-[#00E5FF]">TOKENS: {hud.tokens}/18</span>
          <span className="text-[#3CC7B5]">COMBO ×{hud.combo}</span>
          {hud.shield && <span className="inline-flex items-center gap-1 text-[#A855F7]"><Shield size={13} /> RLS SHIELD</span>}
          {hud.speed && <span className="inline-flex items-center gap-1 text-[#F2A65A]"><Zap size={13} /> PyO3 BOOTS</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => finishLevel()}
            className="min-h-[30px] rounded bg-[#3CC7B5] px-2.5 text-[11px] font-bold text-[#0A111D]"
          >
            Finish &amp; Save
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#2B3546] bg-[#10141B] px-2.5 text-[11px] text-[#EAE4D7]"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      <div ref={wrapRef} className="relative overflow-hidden rounded-xl border border-[#00E5FF]/35 bg-[#08101C]">
        <canvas ref={canvasRef} className="block w-full" aria-label="Super Architect Bros playable platformer" />

        {activeQuestion && (
          <ArcadeQuizOverlay
            question={activeQuestion}
            headerTitle={`? Compute Block · ${activeQuestion.topic}`}
            accentColor="#F2A65A"
            onComplete={handleQuizComplete}
          />
        )}

        {bossGateOpen && (
          <ArcadeQuizOverlay
            question={BOSS_GATE_QUESTION}
            headerTitle="Boss Bridge Gate · Drop the Bridge!"
            accentColor="#3CC7B5"
            onComplete={handleBossGateComplete}
          />
        )}

        {status === 'cleared' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060B14]/85 p-3">
            <div className="panel-card flex flex-col items-center gap-2 border-[#F2A65A] p-5 text-center">
              <Trophy size={28} className="text-[#F2A65A]" />
              <div className="text-base font-bold text-[#EAE4D7]">World 1-1 Cleared!</div>
              <div className="font-mono-tech text-xs text-[#3CC7B5]">Final Score: {hud.score} · Max Combo ×{maxComboRef.current}</div>
              <button
                type="button"
                onClick={resetGame}
                className="touch-btn mt-1 rounded-lg bg-[#F2A65A] px-4 py-2 text-xs font-bold text-[#0A111D]"
              >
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
      />
    </div>
  );
};

function renderPlatformer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  t: number,
  body: RunnerBody,
  blocks: typeof INITIAL_BLOCKS,
  tokens: typeof INITIAL_TOKENS,
  enemies: typeof INITIAL_ENEMIES,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0D1C34');
  sky.addColorStop(1, '#08101C');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Parallax silicon skyline
  ctx.fillStyle = 'rgba(20,33,61,0.55)';
  for (let i = 0; i < 14; i++) {
    const bx = i * 160 - (camX * 0.25) % 160;
    const bh = 60 + ((i * 37) % 90);
    ctx.fillRect(bx, GROUND_Y - bh, 85, bh);
  }

  ctx.save();
  ctx.translate(-camX, 0);

  // Platforms
  for (const p of PLATFORMS) {
    ctx.fillStyle = p.oneWay ? '#1F324D' : '#16243A';
    ctx.strokeStyle = p.oneWay ? '#00E5FF' : '#F2A65A';
    ctx.lineWidth = p.oneWay ? 1.5 : 2;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  }

  // Green Debug Pipe landmark
  ctx.fillStyle = '#15803D';
  ctx.strokeStyle = '#76D39A';
  ctx.lineWidth = 2;
  ctx.fillRect(26, GROUND_Y - 46, 38, 46);
  ctx.fillRect(20, GROUND_Y - 54, 50, 12);
  ctx.strokeRect(20, GROUND_Y - 54, 50, 12);
  ctx.font = '700 8px "JetBrains Mono", monospace';
  ctx.fillStyle = '#DCFCE7';
  ctx.textAlign = 'center';
  ctx.fillText('PIPE', 45, GROUND_Y - 22);

  // ? Compute Blocks
  for (const b of blocks) {
    ctx.fillStyle = b.used ? '#334155' : '#F2A65A';
    ctx.strokeStyle = b.used ? '#64748B' : '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y + (b.used ? 0 : Math.sin(t * 5) * 2), 34, 34, 5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 18px "Space Grotesk", sans-serif';
    ctx.fillStyle = b.used ? '#94A3B8' : '#0A111D';
    ctx.fillText(b.used ? '✓' : '?', b.x + 17, b.y + 23);
  }

  // Golden Tokens
  for (const tok of tokens) {
    if (tok.collected) continue;
    const bob = Math.sin(t * 4 + tok.x * 0.05) * 3;
    ctx.fillStyle = '#F2A65A';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tok.x, tok.y + bob, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Boss Bridge Gate Flag
  ctx.fillStyle = '#3CC7B5';
  ctx.fillRect(1840, GROUND_Y - 120, 6, 120);
  ctx.fillStyle = '#F2A65A';
  ctx.beginPath();
  ctx.moveTo(1846, GROUND_Y - 118);
  ctx.lineTo(1902, GROUND_Y - 102);
  ctx.lineTo(1846, GROUND_Y - 86);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillStyle = '#EAE4D7';
  ctx.fillText('BOSS GATE', 1868, GROUND_Y - 128);

  // Enemies with 0.6s telegraph glow
  for (const foe of enemies) {
    if (!foe.alive) continue;
    const tg = tickEnemyTelegraph(foe.timer, 0);
    if (tg.state === 'telegraph') {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(foe.x, foe.y + 18, 28, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawThreatEntity(ctx, {
      id: foe.kind,
      x: foe.x,
      y: foe.y + 34,
      scale: 0.56,
      time: t,
      hpRatio: tg.state === 'telegraph' ? 0.5 : 1,
    });
  }

  // Playable Faisal + NEXUS-01
  drawArchitect(ctx, {
    x: body.x + body.w / 2,
    y: body.y + body.h,
    scale: 0.78,
    pose: Math.abs(body.vx) > 20 ? 'run' : 'idle',
    facing: body.facing,
    time: t,
    showDrone: true,
    showShadow: body.onGround,
  });

  ctx.restore();
}
