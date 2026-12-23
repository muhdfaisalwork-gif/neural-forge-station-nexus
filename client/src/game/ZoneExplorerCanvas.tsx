import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Radio, Sparkles, Terminal } from 'lucide-react';
import { getMissionEnemy, WORLD_ISLANDS } from '@shared/rpgData';
import type { MissionId, MissionMeta, MissionProgress, WorldId } from '@shared/types';
import { drawArchitect } from './characterRig';
import { drawThreatEntity } from './enemyRigs';
import { clampToBounds, distance, drawIsoTile, gridToIso, isoToGrid, normalize, type IsoConfig } from './isoMath';
import { VirtualJoystick } from './VirtualJoystick';
import { audioEngine } from '@client/audio/audioEngine';

interface ZoneExplorerCanvasProps {
  worldId: WorldId;
  missions: MissionMeta[];
  progress: Record<string, MissionProgress | undefined>;
  reducedMotion: boolean;
  onEnterMission: (missionId: MissionId) => void;
  onOpenCommandHub: () => void;
}

interface Interactable {
  id: string;
  kind: 'npc' | 'terminal' | 'boss';
  label: string;
  sublabel: string;
  gx: number;
  gy: number;
  missionId?: MissionId;
  color: string;
  done?: boolean;
}

const GRID_W = 9;
const GRID_H = 7;

const IS_TEXT_TARGET = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return true;
  return Boolean(el.closest('.cm-editor'));
};

export const ZoneExplorerCanvas: React.FC<ZoneExplorerCanvasProps> = ({
  worldId,
  missions,
  progress,
  reducedMotion,
  onEnterMission,
  onOpenCommandHub,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 920, h: 360 });
  const playerRef = useRef({ gx: 1.6, gy: 5.2, facing: 1 as 1 | -1, moving: false });
  const targetRef = useRef<{ gx: number; gy: number; act?: Interactable } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const stickRef = useRef({ x: 0, y: 0 });
  const timeRef = useRef(0);

  const island = WORLD_ISLANDS.find((i) => i.worldId === worldId) ?? WORLD_ISLANDS[0];
  const bossMission = missions[missions.length - 1];
  const bossEnemy = getMissionEnemy(bossMission.id);

  const interactables = useMemo<Interactable[]>(() => {
    const items: Interactable[] = [
      {
        id: 'npc-frank',
        kind: 'npc',
        label: 'Frank AI',
        sublabel: 'Open Command Hub Briefing',
        gx: 1.4,
        gy: 2.35,
        color: '#00E5FF',
      },
    ];
    const nonBossCoords: Array<[number, number]> = [
      [3.15, 1.55],
      [3.35, 4.75],
      [5.55, 5.15],
    ];
    let termIdx = 0;
    missions.forEach((m) => {
      const done = progress[m.id]?.status === 'cleared' || progress[m.id]?.status === 'mastered';
      if (m.isBoss) {
        items.push({
          id: `boss-${m.id}`,
          kind: 'boss',
          label: `BOSS ${m.id}`,
          sublabel: m.title,
          gx: 7.25,
          gy: 1.75,
          missionId: m.id,
          color: '#DC2626',
          done,
        });
      } else {
        const [gx, gy] = nonBossCoords[termIdx] ?? [3.0 + termIdx * 1.4, 3.2];
        termIdx += 1;
        items.push({
          id: `term-${m.id}`,
          kind: 'terminal',
          label: `Mission ${m.id}`,
          sublabel: m.title,
          gx,
          gy,
          missionId: m.id,
          color: done ? '#3CC7B5' : island.color,
          done,
        });
      }
    });
    return items;
  }, [island.color, missions, progress]);

  const [nearest, setNearest] = useState<Interactable>(interactables[0]);
  const nearestRef = useRef<Interactable>(interactables[0]);

  useEffect(() => {
    playerRef.current = { gx: 1.6, gy: 5.2, facing: 1, moving: false };
    targetRef.current = null;
    setNearest(interactables[0]);
    nearestRef.current = interactables[0];
  }, [worldId, interactables]);

  const triggerInteract = useCallback(
    (item: Interactable = nearestRef.current) => {
      audioEngine.play('interact');
      if (item.kind === 'npc') {
        onOpenCommandHub();
      } else if (item.missionId) {
        onEnterMission(item.missionId);
      }
    },
    [onEnterMission, onOpenCommandHub],
  );

  // Keyboard bindings
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (IS_TEXT_TARGET(e.target)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        targetRef.current = null;
      } else if (k === 'e' || k === ' ') {
        e.preventDefault();
        triggerInteract();
      }
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    const onBlur = () => keysRef.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [triggerInteract]);

  const getIsoCfg = (w: number, h: number): IsoConfig => {
    const tileW = Math.max(46, Math.min(82, Math.floor(w / 11.4)));
    const tileH = Math.round(tileW * 0.5);
    return {
      tileW,
      tileH,
      originX: w * 0.48 - (GRID_W - GRID_H) * tileW * 0.12,
      originY: Math.max(54, h * 0.5 - ((GRID_W + GRID_H) * tileH) * 0.25 + 14),
    };
  };

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = w < 640 ? 290 : 355;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { w, h };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      timeRef.current += reducedMotion ? 0 : dt;

      // Screen-aligned movement converted to iso grid axes
      let sx = stickRef.current.x;
      let sy = stickRef.current.y;
      if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) sx -= 1;
      if (keysRef.current.has('d') || keysRef.current.has('arrowright')) sx += 1;
      if (keysRef.current.has('w') || keysRef.current.has('arrowup')) sy -= 1;
      if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) sy += 1;

      const speed = 3.2;
      if (Math.hypot(sx, sy) > 0.08) {
        const n = normalize({ x: sx, y: sy });
        // Rotate screen input into isometric grid movement
        const dgx = (n.x + n.y) * 0.75;
        const dgy = (n.y - n.x) * 0.75;
        playerRef.current.gx += dgx * speed * dt;
        playerRef.current.gy += dgy * speed * dt;
        if (Math.abs(n.x) > 0.05) playerRef.current.facing = n.x >= 0 ? 1 : -1;
        playerRef.current.moving = true;
      } else if (targetRef.current) {
        const dx = targetRef.current.gx - playerRef.current.gx;
        const dy = targetRef.current.gy - playerRef.current.gy;
        const d = Math.hypot(dx, dy);
        if (d < 0.35) {
          const act = targetRef.current.act;
          targetRef.current = null;
          playerRef.current.moving = false;
          if (act) {
            triggerInteract(act);
            return;
          }
        } else {
          playerRef.current.gx += (dx / d) * speed * dt;
          playerRef.current.gy += (dy / d) * speed * dt;
          const isoDx = dx - dy;
          if (Math.abs(isoDx) > 0.05) playerRef.current.facing = isoDx >= 0 ? 1 : -1;
          playerRef.current.moving = true;
        }
      } else {
        playerRef.current.moving = false;
      }

      const clamped = clampToBounds(
        { x: playerRef.current.gx, y: playerRef.current.gy },
        { minX: 0.45, maxX: GRID_W - 0.55, minY: 0.55, maxY: GRID_H - 0.55 },
      );
      playerRef.current.gx = clamped.x;
      playerRef.current.gy = clamped.y;

      // Nearest interactable
      let best = interactables[0];
      let bestDist = Infinity;
      for (const item of interactables) {
        const d = distance({ x: playerRef.current.gx, y: playerRef.current.gy }, { x: item.gx, y: item.gy });
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
      if (best.id !== nearestRef.current.id) {
        nearestRef.current = best;
        setNearest(best);
      }

      // Draw chamber
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const { w, h } = sizeRef.current;
        const cfg = getIsoCfg(w, h);
        ctx.save();
        ctx.scale(dpr, dpr);
        renderZone(ctx, w, h, cfg, timeRef.current, island.color, bossEnemy.id, interactables, playerRef.current, nearestRef.current.id);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [bossEnemy.id, interactables, island.color, reducedMotion, triggerInteract]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const cfg = getIsoCfg(rect.width, rect.height);
    const g = isoToGrid(sx, sy, cfg);

    // Did user click near an interactable?
    const hit = interactables.find((it) => Math.hypot(g.x - it.gx, g.y - it.gy) < 1.15);
    if (hit) {
      if (distance({ x: playerRef.current.gx, y: playerRef.current.gy }, { x: hit.gx, y: hit.gy }) < 1.8) {
        triggerInteract(hit);
      } else {
        targetRef.current = { gx: hit.gx, gy: hit.gy, act: hit };
      }
    } else {
      targetRef.current = {
        gx: Math.max(0.5, Math.min(GRID_W - 0.6, g.x)),
        gy: Math.max(0.6, Math.min(GRID_H - 0.6, g.y)),
      };
    }
  };

  return (
    <div data-testid="zone-explorer-canvas" className="panel-card overflow-hidden border-[#00E5FF]/35 bg-[#0A111D]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] bg-[#0D1626] px-4 py-2">
        <div className="flex items-center gap-2 font-mono-tech text-[11px]">
          <Terminal size={14} style={{ color: island.color }} />
          <span className="font-bold uppercase tracking-wider text-[#EAE4D7]">
            Walkable Sector: {island.name}
          </span>
          <span className="hidden text-[#9AA3B2] sm:inline">
            · Move: WASD / Click Floor · Interact: E / Space
          </span>
        </div>
        <button
          type="button"
          data-testid="zone-interact-btn"
          onClick={() => triggerInteract()}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#00E5FF] px-3 font-mono-tech text-[11px] font-bold text-[#0A111D] hover:bg-[#5ceeff]"
        >
          {nearest.kind === 'npc' ? <Radio size={13} /> : <Sparkles size={13} />}
          [E] {nearest.label}
        </button>
      </div>

      <div ref={wrapRef} className="relative w-full select-none overflow-hidden bg-[#0A111D]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block w-full cursor-pointer"
          aria-label={`Playable isometric room for ${island.name}`}
        />

        <VirtualJoystick
          onMove={(vec) => {
            stickRef.current = vec;
            if (Math.hypot(vec.x, vec.y) > 0.1) targetRef.current = null;
          }}
          onInteract={() => triggerInteract()}
          interactLabel={nearest.kind === 'npc' ? 'TALK' : 'LAB'}
          interactActive
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3546] bg-[#0D1626] px-4 py-2 font-mono-tech text-[11px] text-[#9AA3B2]">
        <span>
          Nearby: <strong className="text-[#EAE4D7]">{nearest.label}</strong> — {nearest.sublabel}
        </span>
        <span className="text-[#F2A65A]">Threat in Sector: {bossEnemy.name}</span>
      </div>
    </div>
  );
};

function renderZone(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: IsoConfig,
  t: number,
  worldColor: string,
  bossEntityId: ReturnType<typeof getMissionEnemy>['id'],
  interactables: Interactable[],
  player: { gx: number; gy: number; facing: 1 | -1; moving: boolean },
  nearestId: string,
): void {
  // Chamber backdrop
  ctx.fillStyle = '#080F1A';
  ctx.fillRect(0, 0, w, h);

  // Subtle floor aura
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.5);
  glow.addColorStop(0, 'rgba(0,229,255,0.08)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Isometric room floor tiles
  for (let gx = 0; gx < GRID_W; gx++) {
    for (let gy = 0; gy < GRID_H; gy++) {
      const edge = gx === 0 || gy === 0 || gx === GRID_W - 1 || gy === GRID_H - 1;
      const checker = (gx + gy) % 2 === 0;
      const fill = edge ? '#1A263D' : checker ? '#141F33' : '#111A2B';
      drawIsoTile(
        ctx,
        gx,
        gy,
        cfg,
        fill,
        edge ? 'rgba(242,166,90,0.28)' : 'rgba(0,229,255,0.12)',
        gy === GRID_H - 1 || gx === GRID_W - 1 ? 14 : 0,
      );
    }
  }

  // Cyan eBPF floor trace lines
  const pA = gridToIso(1.4, 2.35, cfg);
  const pB = gridToIso(4.6, 3.2, cfg);
  const pC = gridToIso(7.25, 1.75, cfg);
  ctx.save();
  ctx.strokeStyle = 'rgba(0,229,255,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -t * 24;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y + cfg.tileH * 0.5);
  ctx.lineTo(pB.x, pB.y + cfg.tileH * 0.5);
  ctx.lineTo(pC.x, pC.y + cfg.tileH * 0.5);
  ctx.stroke();
  ctx.restore();

  // Firewall laser boundary along top-left wall
  const fwStart = gridToIso(0.15, 0.25, cfg);
  const fwEnd = gridToIso(0.15, 2.55, cfg);
  ctx.save();
  ctx.strokeStyle = '#F2A65A';
  ctx.shadowColor = '#F2A65A';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(fwStart.x, fwStart.y - 26 - i * 8);
    ctx.lineTo(fwEnd.x, fwEnd.y - 26 - i * 8);
    ctx.stroke();
  }
  ctx.restore();

  // Depth-sorted entities: interactables + player
  const drawList: Array<{ depth: number; draw: () => void }> = [];

  for (const item of interactables) {
    const pos = gridToIso(item.gx, item.gy, cfg);
    const isNear = item.id === nearestId;
    drawList.push({
      depth: item.gx + item.gy,
      draw: () => {
        if (item.kind === 'npc') {
          drawFrankHologram(ctx, pos.x, pos.y + cfg.tileH * 0.45, t, isNear);
        } else if (item.kind === 'boss') {
          const patrolY = Math.sin(t * 1.4) * 5;
          drawThreatEntity(ctx, {
            id: bossEntityId,
            x: pos.x,
            y: pos.y + cfg.tileH * 0.45 + patrolY,
            scale: 0.78,
            time: t,
            hpRatio: item.done ? 0.15 : 1,
            defeated: item.done,
            label: isNear ? `[E] ${item.label}` : item.label,
          });
        } else {
          drawTerminalPedestal(ctx, pos.x, pos.y + cfg.tileH * 0.45, item.color, item.label, isNear, Boolean(item.done), t);
        }
      },
    });
  }

  const pPos = gridToIso(player.gx, player.gy, cfg);
  drawList.push({
    depth: player.gx + player.gy,
    draw: () => {
      drawArchitect(ctx, {
        x: pPos.x,
        y: pPos.y + cfg.tileH * 0.5,
        scale: 0.8,
        pose: player.moving ? 'run' : 'idle',
        facing: player.facing,
        time: t,
      });
    },
  });

  drawList.sort((a, b) => a.depth - b.depth);
  for (const d of drawList) d.draw();

  // Corner Minimap (top-right, desktop/tablet)
  if (w >= 460) {
    const mmW = 104;
    const mmH = 74;
    const mx = w - mmW - 12;
    const my = 12;
    ctx.fillStyle = 'rgba(10,17,29,0.85)';
    ctx.strokeStyle = 'rgba(0,229,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx, my, mmW, mmH, 8);
    ctx.fill();
    ctx.stroke();

    for (const it of interactables) {
      ctx.fillStyle = it.kind === 'boss' ? '#DC2626' : it.kind === 'npc' ? '#00E5FF' : it.done ? '#3CC7B5' : worldColor;
      ctx.beginPath();
      ctx.arc(mx + 10 + (it.gx / GRID_W) * (mmW - 20), my + 10 + (it.gy / GRID_H) * (mmH - 20), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(mx + 10 + (player.gx / GRID_W) * (mmW - 20), my + 10 + (player.gy / GRID_H) * (mmH - 20), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFrankHologram(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, highlight: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  // Base pedestal
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = highlight ? '#00E5FF' : '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Holographic projection glow
  const float = Math.sin(t * 3) * 3;
  ctx.fillStyle = 'rgba(0,229,255,0.28)';
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(-9, -46 + float, 18, 28, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -54 + float, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  const fTxt = highlight ? '[E] FRANK AI' : 'FRANK AI';
  const ftw = ctx.measureText(fTxt).width;
  ctx.fillStyle = 'rgba(10,17,29,0.9)';
  ctx.beginPath();
  ctx.roundRect(-ftw / 2 - 5, -79 + float, ftw + 10, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#00E5FF';
  ctx.textAlign = 'center';
  ctx.fillText(fTxt, 0, -68.5 + float);
  ctx.restore();
}

function drawTerminalPedestal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  highlight: boolean,
  done: boolean,
  t: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (highlight) {
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-13, -34, 26, 30, 4);
  ctx.fill();
  ctx.stroke();

  // Glowing screen
  ctx.fillStyle = done ? '#3CC7B5' : color;
  ctx.globalAlpha = 0.72 + Math.sin(t * 4) * 0.16;
  ctx.fillRect(-9, -29, 18, 12);
  ctx.globalAlpha = 1;

  // Label tag
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  const txt = highlight ? `[E] ${label}` : label;
  const tw = ctx.measureText(txt).width;
  ctx.fillStyle = 'rgba(10,17,29,0.92)';
  ctx.beginPath();
  ctx.roundRect(-tw / 2 - 5, -54, tw + 10, 15, 4);
  ctx.fill();
  ctx.fillStyle = highlight ? '#00E5FF' : '#EAE4D7';
  ctx.textAlign = 'center';
  ctx.fillText(txt, 0, -43.5);
  ctx.restore();
}
