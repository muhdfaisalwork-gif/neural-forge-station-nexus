import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gauge, HelpCircle, RotateCcw, Trophy, Zap } from 'lucide-react';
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
import { audioEngine } from '@client/audio/audioEngine';
import { ArcadeTouchControls } from './ArcadeTouchControls';
import { ArcadeLearningBar } from './ArcadeLearningBar';
import { ArcadeQuizOverlay } from './ArcadeQuizOverlay';

interface LatencyRushProps {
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

const CABINET_META = ARCADE_CABINETS.find((c) => c.id === 'latency-rush')!;
const CABINET_QUESTIONS = getCabinetQuestions('latency-rush');

const W = 820;
const H = 310;
const GROUND_Y = 248;

interface TrackItem {
  id: number;
  x: number;
  kind: 'token' | 'pad-async' | 'pad-kv' | 'spike-sync' | 'gate-20ms' | 'spring-vad';
  hit: boolean;
}

export const LatencyRush: React.FC<LatencyRushProps> = ({
  pacingMode,
  reducedMotion,
  onOpenGlossary,
  onFinishRun,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    y: GROUND_Y,
    vy: 0,
    onGround: true,
    speed: 320,
    latencyMs: 240,
    tokens: 10,
    score: 0,
    combo: 1,
    maxCombo: 1,
    dashCooldown: 0,
    dist: 0,
    timeLeft: pacingMode === 'cozy' ? 999 : 40,
    elapsed: 0,
    ended: false,
    paused: false,
    bossQuizShown: false,
    items: [] as TrackItem[],
    nextId: 1,
    nextSpawnX: 460,
  });
  const quizIdxRef = useRef(0);
  const learnedRef = useRef<Map<string, LearnedConceptItem>>(new Map());

  const [hud, setHud] = useState({ score: 0, tokens: 10, latency: 240, combo: 1, timeLeft: pacingMode === 'cozy' ? 999 : 40, ended: false });
  const [activeNote, setActiveNote] = useState<ArcadeFieldNote | null>(ARCADE_FIELD_NOTES['gate-20ms']);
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
    const s = stateRef.current;
    if (s.ended || s.paused) return;
    s.paused = true;
    const q = CABINET_QUESTIONS[quizIdxRef.current % CABINET_QUESTIONS.length];
    quizIdxRef.current += 1;
    audioEngine.play('interact');
    setActiveQuestion(q);
  }, []);

  const handleQuizComplete = useCallback(
    (correct: boolean, q: PowerupQuestion) => {
      const s = stateRef.current;
      recordConcept(q.id, q.topic, q.explanation, correct ? 'correct' : 'review');
      setActiveNote({
        id: q.id,
        tag: q.topic.toUpperCase(),
        title: correct ? `${q.topic} — Latency Cooled!` : `Review: ${q.topic}`,
        note: q.explanation,
        color: correct ? '#3CC7B5' : '#F2A65A',
      });
      if (correct) {
        s.latencyMs = Math.max(85, s.latencyMs - 120);
        s.score += 500;
        s.combo = Math.min(8, s.combo + 1);
        s.maxCombo = Math.max(s.maxCombo, s.combo);
      }
      setActiveQuestion(null);
      s.paused = false;
      setHud((h) => ({ ...h, score: Math.round(s.score), latency: Math.round(s.latencyMs), combo: s.combo }));
    },
    [recordConcept],
  );

  const seedItems = () => {
    const items: TrackItem[] = [];
    let x = 420;
    const kinds: TrackItem['kind'][] = ['token', 'pad-async', 'spike-sync', 'token', 'gate-20ms', 'pad-kv', 'spring-vad', 'spike-sync'];
    for (let i = 0; i < 42; i++) {
      items.push({ id: i + 1, x, kind: kinds[i % kinds.length], hit: false });
      x += 175 + (i % 3) * 45;
    }
    return items;
  };

  const reset = useCallback(() => {
    stateRef.current = {
      y: GROUND_Y,
      vy: 0,
      onGround: true,
      speed: pacingMode === 'hardcore' ? 370 : 320,
      latencyMs: 240,
      tokens: 10,
      score: 0,
      combo: 1,
      maxCombo: 1,
      dashCooldown: 0,
      dist: 0,
      timeLeft: pacingMode === 'cozy' ? 999 : 40,
      elapsed: 0,
      ended: false,
      paused: false,
      bossQuizShown: false,
      items: seedItems(),
      nextId: 50,
      nextSpawnX: 1200,
    };
    quizIdxRef.current = 0;
    learnedRef.current = new Map();
    setActiveQuestion(null);
    setActiveNote(ARCADE_FIELD_NOTES['gate-20ms']);
    setHud({ score: 0, tokens: 10, latency: 240, combo: 1, timeLeft: pacingMode === 'cozy' ? 999 : 40, ended: false });
  }, [pacingMode]);

  useEffect(() => {
    stateRef.current.items = seedItems();
  }, []);

  const jump = useCallback(() => {
    const s = stateRef.current;
    if (s.onGround && !s.ended && !s.paused) {
      s.vy = -560;
      s.onGround = false;
      audioEngine.play('step', 1.5);
    }
  }, []);

  const dashBargeIn = useCallback(() => {
    const s = stateRef.current;
    if (s.dashCooldown <= 0 && !s.ended && !s.paused) {
      s.speed = Math.min(540, s.speed + 120);
      s.latencyMs = Math.max(95, s.latencyMs - 90);
      s.score += 180;
      s.dashCooldown = 2.0;
      audioEngine.play('barge_in');
    }
  }, []);

  const finishNow = useCallback(() => {
    const s = stateRef.current;
    if (s.ended) return;
    s.ended = true;
    s.paused = true;
    setActiveQuestion(null);
    audioEngine.play('victory');
    const durationSec = Math.max(3, Math.round(s.elapsed || 4));
    setHud((h) => ({ ...h, score: Math.round(s.score), ended: true }));
    onFinishRun({
      score: Math.round(s.score),
      comboMax: s.maxCombo,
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
      if (k === ' ' || k === 'w' || k === 'arrowup') {
        e.preventDefault();
        jump();
      } else if (k === 'shift' || k === 'f') {
        e.preventDefault();
        dashBargeIn();
      }
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [dashBargeIn, jump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = stateRef.current;

      if (!s.ended && !s.paused) {
        s.elapsed += dt;
        s.dashCooldown = Math.max(0, s.dashCooldown - dt);
        s.dist += s.speed * dt;
        s.score += s.speed * dt * 0.25;
        s.speed = Math.max(290, s.speed - dt * 16);
        s.latencyMs = Math.max(95, Math.min(680, s.latencyMs + dt * 14));
        if (pacingMode !== 'cozy') {
          s.timeLeft = Math.max(0, s.timeLeft - dt);
          if (s.timeLeft <= 0) {
            finishNow();
          }
        }
        if (s.elapsed >= 14 && !s.bossQuizShown) {
          s.bossQuizShown = true;
          triggerQuiz();
        }

        // Player jump physics
        s.vy += 1550 * dt;
        s.y += s.vy * dt;
        if (s.y >= GROUND_Y) {
          s.y = GROUND_Y;
          s.vy = 0;
          s.onGround = true;
        }

        // Scroll items relative to player at x=155
        for (const it of s.items) {
          it.x -= s.speed * dt;
          if (!it.hit && Math.abs(it.x - 155) < 28) {
            if (it.kind === 'token' && s.y > GROUND_Y - 75) {
              it.hit = true;
              s.tokens += 1;
              s.score += 120 * s.combo;
              audioEngine.play('packet', 1.2);
            } else if ((it.kind === 'pad-async' || it.kind === 'pad-kv') && s.y >= GROUND_Y - 12) {
              it.hit = true;
              s.speed = Math.min(540, s.speed + 115);
              s.latencyMs = Math.max(90, s.latencyMs - 85);
              s.combo = Math.min(8, s.combo + 1);
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.score += 260;
              audioEngine.play('pass');
              showFieldNote(it.kind);
            } else if (it.kind === 'gate-20ms') {
              it.hit = true;
              s.latencyMs = Math.max(85, s.latencyMs - 55);
              s.score += 320;
              audioEngine.play('interact');
              showFieldNote('gate-20ms');
            } else if (it.kind === 'spring-vad' && s.y >= GROUND_Y - 16) {
              it.hit = true;
              s.vy = -660;
              s.onGround = false;
              s.score += 280;
              audioEngine.play('barge_in');
              showFieldNote('spring-vad');
            } else if (it.kind === 'spike-sync' && s.y >= GROUND_Y - 22) {
              it.hit = true;
              // Sonic ring rule: scatter tokens instead of instant death!
              s.tokens = Math.max(0, s.tokens - Math.ceil(s.tokens * 0.4));
              s.latencyMs = Math.min(680, s.latencyMs + 130);
              s.speed = Math.max(220, s.speed - 90);
              s.combo = 1;
              audioEngine.play('fail');
              showFieldNote('spike-sync');
            }
          }
        }
        // Recycle passed items for endless sprint
        const farthest = Math.max(...s.items.map((i) => i.x), W + 200);
        for (const it of s.items) {
          if (it.x < -80) {
            it.x = farthest + 185;
            it.hit = false;
          }
        }

        if (Math.round(s.elapsed * 10) !== Math.round((s.elapsed - dt) * 10)) {
          setHud({
            score: Math.round(s.score),
            tokens: s.tokens,
            latency: Math.round(s.latencyMs),
            combo: s.combo,
            timeLeft: Math.ceil(s.timeLeft),
            ended: s.ended,
          });
        }
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, W, H);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0B1A33');
        sky.addColorStop(1, '#070E1A');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Decorative Sonic-style streaming loop in background
        ctx.save();
        const loopX = W * 0.62 - (reducedMotion ? 0 : (s.dist * 0.14) % 900);
        ctx.strokeStyle = 'rgba(0,229,255,0.22)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(loopX + 260, GROUND_Y - 82, 82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(242,166,90,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(loopX + 260, GROUND_Y - 82, 82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Speed track
        ctx.fillStyle = '#14213D';
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
        ctx.strokeStyle = '#3CC7B5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        ctx.lineTo(W, GROUND_Y);
        ctx.stroke();

        // Track markers
        ctx.fillStyle = 'rgba(0,229,255,0.45)';
        const off = reducedMotion ? 0 : s.dist % 64;
        for (let mx = -off; mx < W + 64; mx += 64) {
          ctx.fillRect(mx, GROUND_Y + 14, 30, 4);
        }

        // Draw track items
        for (const it of s.items) {
          if (it.hit && it.kind === 'token') continue;
          if (it.kind === 'token') {
            ctx.fillStyle = '#F2A65A';
            ctx.strokeStyle = '#FEF3C7';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(it.x, GROUND_Y - 26, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (it.kind === 'pad-async' || it.kind === 'pad-kv') {
            ctx.fillStyle = it.kind === 'pad-async' ? '#00E5FF' : '#F2A65A';
            ctx.fillRect(it.x - 22, GROUND_Y - 6, 44, 8);
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(it.kind === 'pad-async' ? 'ASYNC»' : 'KV»', it.x, GROUND_Y - 12);
          } else if (it.kind === 'spike-sync') {
            ctx.fillStyle = '#DC2626';
            ctx.beginPath();
            ctx.moveTo(it.x - 14, GROUND_Y);
            ctx.lineTo(it.x, GROUND_Y - 28);
            ctx.lineTo(it.x + 14, GROUND_Y);
            ctx.closePath();
            ctx.fill();
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.fillStyle = '#FCA5A5';
            ctx.textAlign = 'center';
            ctx.fillText('SYNC!', it.x, GROUND_Y - 32);
          } else if (it.kind === 'gate-20ms') {
            ctx.strokeStyle = '#3CC7B5';
            ctx.lineWidth = 3;
            ctx.strokeRect(it.x - 8, GROUND_Y - 108, 16, 108);
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.fillStyle = '#3CC7B5';
            ctx.textAlign = 'center';
            ctx.fillText('20ms', it.x, GROUND_Y - 114);
          } else if (it.kind === 'spring-vad') {
            ctx.fillStyle = '#A855F7';
            ctx.fillRect(it.x - 16, GROUND_Y - 14, 32, 14);
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.fillStyle = '#E9D5FF';
            ctx.textAlign = 'center';
            ctx.fillText('VAD↑', it.x, GROUND_Y - 20);
          }
        }

        drawArchitect(ctx, {
          x: 155,
          y: s.y,
          scale: 0.82,
          pose: 'run',
          facing: 1,
          time: reducedMotion ? 0 : s.elapsed * 1.4,
          showDrone: true,
        });
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [finishNow, pacingMode, reducedMotion, showFieldNote, triggerQuiz]);

  const latGood = hud.latency < 500;

  return (
    <div data-testid="arcade-latency-rush" className="space-y-3">
      <ArcadeLearningBar
        legendItems={CABINET_META.legendItems}
        activeNote={activeNote}
        defaultOpen={pacingMode === 'cozy'}
        onOpenGlossary={onOpenGlossary}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3CC7B5]/45 bg-[#0D1626] px-4 py-2 font-mono-tech text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-[#F2A65A]">SCORE: {hud.score}</span>
          <span className={`inline-flex items-center gap-1 font-bold ${latGood ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>
            <Gauge size={13} /> {hud.latency}ms {latGood ? '(<500)' : 'HIGH'}
          </span>
          <span className="text-[#00E5FF]">TOKENS: {hud.tokens}</span>
          <span className="text-[#C084FC]">COMBO ×{hud.combo}</span>
          {pacingMode !== 'cozy' && <span className="text-[#EAE4D7]">TIME: {hud.timeLeft}s</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={dashBargeIn}
            className="inline-flex min-h-[30px] items-center gap-1 rounded bg-[#A855F7] px-2.5 text-[11px] font-bold text-white"
          >
            <Zap size={12} /> Barge-In [Shift]
          </button>
          <button
            type="button"
            onClick={triggerQuiz}
            className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#F2A65A]/60 bg-[#F2A65A]/15 px-2.5 text-[11px] font-bold text-[#F2A65A]"
          >
            <HelpCircle size={12} /> Boss Quiz
          </button>
          <button
            type="button"
            onClick={finishNow}
            className="min-h-[30px] rounded bg-[#3CC7B5] px-2.5 text-[11px] font-bold text-[#0A111D]"
          >
            Save Run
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

      <div className="relative overflow-hidden rounded-xl border border-[#3CC7B5]/35 bg-[#070E1A]">
        <canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full" />
        {activeQuestion && (
          <ArcadeQuizOverlay
            question={activeQuestion}
            headerTitle={`Dr. Bottleneck Checkpoint · ${activeQuestion.topic}`}
            accentColor="#3CC7B5"
            onComplete={handleQuizComplete}
          />
        )}
        {hud.ended && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060B14]/85 p-3">
            <div className="panel-card flex flex-col items-center gap-2 border-[#3CC7B5] p-5 text-center">
              <Trophy size={28} className="text-[#F2A65A]" />
              <div className="text-base font-bold text-[#EAE4D7]">Pipeline Sprint Complete!</div>
              <div className="font-mono-tech text-xs text-[#3CC7B5]">Score: {hud.score} · Final Latency: {hud.latency}ms</div>
              <button type="button" onClick={reset} className="touch-btn mt-1 rounded-lg bg-[#3CC7B5] px-4 py-2 text-xs font-bold text-[#0A111D]">
                Run Again
              </button>
            </div>
          </div>
        )}
      </div>

      <ArcadeTouchControls
        hideHorizontal
        onLeftChange={() => {}}
        onRightChange={() => {}}
        onJumpStart={jump}
        onJumpEnd={() => {}}
        onAction={dashBargeIn}
        actionLabel="DASH"
      />
    </div>
  );
};
