import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Radio, ShieldCheck, GitBranch } from 'lucide-react';
import { ISLAND_BRIDGES, WORLD_ISLANDS, type WorldIslandMeta } from '@shared/rpgData';
import { WORLDS } from '@shared/missions';
import type { MissionProgress, WorldId } from '@shared/types';
import { drawArchitect } from './characterRig';
import { clampToBounds, distance, normalize } from './isoMath';
import { VirtualJoystick } from './VirtualJoystick';
import { audioEngine } from '@client/audio/audioEngine';

interface WorldMapCanvasProps {
  progress: Record<string, MissionProgress | undefined>;
  recommendedWorldId: WorldId;
  reducedMotion: boolean;
  onEnterWorld: (worldId: WorldId) => void;
  onOpenCommandHub: () => void;
  onOpenLoadout: () => void;
  onOpenSkillTree: () => void;
}

const IS_TEXT_TARGET = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return true;
  return Boolean(el.closest('.cm-editor'));
};

export const WorldMapCanvas: React.FC<WorldMapCanvasProps> = ({
  progress,
  recommendedWorldId,
  reducedMotion,
  onEnterWorld,
  onOpenCommandHub,
  onOpenLoadout,
  onOpenSkillTree,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 960, h: 420 });
  const playerRef = useRef({ x: 0.16, y: 0.57, facing: 1 as 1 | -1, moving: false });
  const targetRef = useRef<{ x: number; y: number; enterWorldId?: WorldId } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const stickRef = useRef({ x: 0, y: 0 });
  const timeRef = useRef(0);
  const [nearestIsland, setNearestIsland] = useState<WorldIslandMeta>(
    WORLD_ISLANDS.find((w) => w.worldId === recommendedWorldId) ?? WORLD_ISLANDS[0],
  );
  const nearestRef = useRef<WorldIslandMeta>(nearestIsland);

  const getIslandCompletion = useCallback(
    (worldId: WorldId) => {
      const world = WORLDS.find((w) => w.id === worldId);
      if (!world) return { cleared: 0, total: 1, done: false };
      const cleared = world.missionIds.filter((id) => {
        const st = progress[id]?.status;
        return st === 'cleared' || st === 'mastered';
      }).length;
      return { cleared, total: world.missionIds.length, done: cleared === world.missionIds.length };
    },
    [progress],
  );

  // Sync player starting position near recommended island when mounted
  useEffect(() => {
    const rec = WORLD_ISLANDS.find((i) => i.worldId === recommendedWorldId) ?? WORLD_ISLANDS[0];
    playerRef.current.x = rec.mapPos.x;
    playerRef.current.y = rec.mapPos.y;
    setNearestIsland(rec);
    nearestRef.current = rec;
  }, [recommendedWorldId]);

  const handleInteract = useCallback(() => {
    audioEngine.play('interact');
    onEnterWorld(nearestRef.current.worldId);
  }, [onEnterWorld]);

  // Keyboard controls (WASD / Arrows / E / Space)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (IS_TEXT_TARGET(e.target)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        targetRef.current = null;
      } else if (k === 'e' || k === 'enter') {
        if (k === 'e') {
          e.preventDefault();
          handleInteract();
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keysRef.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleInteract]);

  // ResizeObserver + animation loop
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = w < 640 ? 320 : 410;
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

    const frame = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      timeRef.current += reducedMotion ? 0 : dt;

      // Movement input vector
      let vx = stickRef.current.x;
      let vy = stickRef.current.y;
      if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) vx -= 1;
      if (keysRef.current.has('d') || keysRef.current.has('arrowright')) vx += 1;
      if (keysRef.current.has('w') || keysRef.current.has('arrowup')) vy -= 1;
      if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) vy += 1;

      const speed = 0.28;
      if (Math.hypot(vx, vy) > 0.08) {
        const n = normalize({ x: vx, y: vy });
        playerRef.current.x += n.x * speed * dt;
        playerRef.current.y += n.y * speed * dt;
        if (Math.abs(n.x) > 0.05) playerRef.current.facing = n.x >= 0 ? 1 : -1;
        playerRef.current.moving = true;
      } else if (targetRef.current) {
        const dx = targetRef.current.x - playerRef.current.x;
        const dy = targetRef.current.y - playerRef.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.025) {
          const enterId = targetRef.current.enterWorldId;
          targetRef.current = null;
          playerRef.current.moving = false;
          if (enterId) {
            onEnterWorld(enterId);
            return;
          }
        } else {
          playerRef.current.x += (dx / dist) * speed * 1.35 * dt;
          playerRef.current.y += (dy / dist) * speed * 1.35 * dt;
          if (Math.abs(dx) > 0.01) playerRef.current.facing = dx >= 0 ? 1 : -1;
          playerRef.current.moving = true;
        }
      } else {
        playerRef.current.moving = false;
      }

      const clamped = clampToBounds(playerRef.current, { minX: 0.07, maxX: 0.93, minY: 0.14, maxY: 0.84 });
      playerRef.current.x = clamped.x;
      playerRef.current.y = clamped.y;

      // Nearest island check
      let best = WORLD_ISLANDS[0];
      let bestDist = Infinity;
      for (const isl of WORLD_ISLANDS) {
        const d = distance(playerRef.current, isl.mapPos);
        if (d < bestDist) {
          bestDist = d;
          best = isl;
        }
      }
      if (best.worldId !== nearestRef.current.worldId) {
        nearestRef.current = best;
        setNearestIsland(best);
      }

      // Draw scene
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const { w, h } = sizeRef.current;
        ctx.save();
        ctx.scale(dpr, dpr);
        renderMap(ctx, w, h, timeRef.current, playerRef.current, nearestRef.current.worldId, recommendedWorldId, getIslandCompletion, reducedMotion);
        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [getIslandCompletion, onEnterWorld, recommendedWorldId, reducedMotion]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    // Check if user clicked an island directly
    const clicked = WORLD_ISLANDS.find((isl) => Math.hypot(nx - isl.mapPos.x, ny - isl.mapPos.y) < 0.095);
    if (clicked) {
      audioEngine.play('click');
      if (distance(playerRef.current, clicked.mapPos) < 0.09 || clicked.worldId === nearestRef.current.worldId) {
        onEnterWorld(clicked.worldId);
      } else {
        targetRef.current = { x: clicked.mapPos.x, y: clicked.mapPos.y, enterWorldId: clicked.worldId };
      }
    } else {
      targetRef.current = { x: nx, y: ny };
    }
  };

  return (
    <div
      data-testid="world-map-canvas"
      className="panel-card overflow-hidden border-[#00E5FF]/35 bg-[#0A111D]"
    >
      {/* Map top strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] bg-[#0D1626] px-4 py-2">
        <div className="flex items-center gap-2 font-mono-tech text-[11px]">
          <Compass size={14} className="text-[#00E5FF]" />
          <span className="font-bold uppercase tracking-wider text-[#EAE4D7]">
            World Map: The Architect&apos;s Pathway
          </span>
          <span className="hidden text-[#9AA3B2] sm:inline">
            · Move: WASD / Arrows / Click Island · Enter: E
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono-tech text-[11px]">
          <span className="rounded border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-2 py-0.5 text-[#00E5FF]">
            Near: W{nearestIsland.worldId} {nearestIsland.shortName}
          </span>
          <button
            type="button"
            data-testid="map-enter-world-btn"
            onClick={handleInteract}
            className="hidden min-h-[30px] items-center gap-1 rounded bg-[#F2A65A] px-2.5 text-[11px] font-bold text-[#0A111D] hover:bg-[#f5b470] sm:inline-flex"
          >
            [E] Enter W{nearestIsland.worldId}
          </button>
        </div>
      </div>

      {/* Playable Archipelago Canvas */}
      <div ref={wrapRef} className="relative w-full select-none overflow-hidden bg-[#0A111D]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block w-full cursor-pointer"
          aria-label="Playable isometric world map of Station Nexus"
        />

        <VirtualJoystick
          onMove={(vec) => {
            stickRef.current = vec;
            if (Math.hypot(vec.x, vec.y) > 0.1) targetRef.current = null;
          }}
          onInteract={handleInteract}
          interactLabel={`W${nearestIsland.worldId}`}
          interactActive
        />
      </div>

      {/* Bottom RPG Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3546] bg-[#0D1626] px-4 py-2.5">
        <div className="min-w-0">
          <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F2A65A]">
            {nearestIsland.districtTag}
          </div>
          <div className="truncate text-xs text-[#9AA3B2]">{nearestIsland.description}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="map-open-hub-btn"
            onClick={onOpenCommandHub}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/45 bg-[#00E5FF]/10 px-3 text-xs font-medium text-[#00E5FF] hover:bg-[#00E5FF]/20"
          >
            <Radio size={14} /> Command Hub
          </button>
          <button
            type="button"
            data-testid="map-open-loadout-btn"
            onClick={onOpenLoadout}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#F2A65A]/45 bg-[#F2A65A]/10 px-3 text-xs font-medium text-[#F2A65A] hover:bg-[#F2A65A]/20"
          >
            <ShieldCheck size={14} /> Loadout
          </button>
          <button
            type="button"
            data-testid="map-open-skilltree-btn"
            onClick={onOpenSkillTree}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#A855F7]/45 bg-[#A855F7]/10 px-3 text-xs font-medium text-[#C084FC] hover:bg-[#A855F7]/20"
          >
            <GitBranch size={14} /> Skill Tree
          </button>
        </div>
      </div>
    </div>
  );
};

function renderMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  player: { x: number; y: number; facing: 1 | -1; moving: boolean },
  nearestWorldId: WorldId,
  recommendedWorldId: WorldId,
  getCompletion: (worldId: WorldId) => { cleared: number; total: number; done: boolean },
  reducedMotion: boolean,
): void {
  // Deep orbital-blueprint ocean gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0C1628');
  bg.addColorStop(0.55, '#0A111D');
  bg.addColorStop(1, '#08101A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle isometric blueprint grid
  ctx.strokeStyle = 'rgba(0,229,255,0.055)';
  ctx.lineWidth = 1;
  const step = Math.max(36, Math.round(w / 22));
  for (let x = -h; x < w + h; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h * 0.9, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - h * 0.9, h);
    ctx.stroke();
  }

  // Ambient glow behind archipelago center
  const aura = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.45);
  aura.addColorStop(0, 'rgba(0,229,255,0.09)');
  aura.addColorStop(1, 'rgba(0,229,255,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  // Energy bridges connecting islands
  for (const [aId, bId] of ISLAND_BRIDGES) {
    const a = WORLD_ISLANDS.find((i) => i.worldId === aId)!;
    const b = WORLD_ISLANDS.find((i) => i.worldId === bId)!;
    const ax = a.mapPos.x * w;
    const ay = a.mapPos.y * h;
    const bx = b.mapPos.x * w;
    const by = b.mapPos.y * h;

    ctx.strokeStyle = 'rgba(0,229,255,0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = reducedMotion ? 0 : -t * 28;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving data packet dot
    if (!reducedMotion) {
      const p = (t * 0.35 + aId * 0.19) % 1;
      const px = ax + (bx - ax) * p;
      const py = ay + (by - ay) * p;
      ctx.fillStyle = '#F2A65A';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw floating isometric islands sorted by Y
  const islandScale = Math.max(0.68, Math.min(1.08, w / 920));
  const sorted = [...WORLD_ISLANDS].sort((a, b) => a.mapPos.y - b.mapPos.y);
  for (const isl of sorted) {
    const ix = isl.mapPos.x * w;
    const iy = isl.mapPos.y * h;
    const hover = reducedMotion ? 0 : Math.sin(t * 1.9 + isl.worldId * 1.1) * 3;
    const comp = getCompletion(isl.worldId);
    const isNear = isl.worldId === nearestWorldId;
    const isRec = isl.worldId === recommendedWorldId;

    ctx.save();
    ctx.translate(ix, iy + hover);

    // Shadow on water plane
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 28 * islandScale, 52 * islandScale, 17 * islandScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing next/active ring
    if (isNear || isRec) {
      const pulse = reducedMotion ? 1 : 1 + Math.sin(t * 4) * 0.08;
      ctx.strokeStyle = isNear ? '#00E5FF' : '#F2A65A';
      ctx.lineWidth = isNear ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 2 * islandScale, 58 * islandScale * pulse, 28 * islandScale * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Island underside rock wedge
    ctx.fillStyle = '#14213D';
    ctx.beginPath();
    ctx.moveTo(-48 * islandScale, 2 * islandScale);
    ctx.lineTo(0, 26 * islandScale);
    ctx.lineTo(48 * islandScale, 2 * islandScale);
    ctx.lineTo(0, 40 * islandScale);
    ctx.closePath();
    ctx.fill();

    // Top diamond platform
    ctx.fillStyle = '#1C2A44';
    ctx.strokeStyle = comp.done ? '#3CC7B5' : isl.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -24 * islandScale);
    ctx.lineTo(50 * islandScale, 0);
    ctx.lineTo(0, 24 * islandScale);
    ctx.lineTo(-50 * islandScale, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Architectural landmark
    drawIslandLandmark(ctx, isl.landmark, isl.color, isl.accentColor, islandScale);

    // Label pill below
    const labelText = `W${isl.worldId} · ${isl.shortName}`;
    ctx.font = `700 ${Math.max(9.5, Math.round(11 * islandScale))}px "Space Grotesk", sans-serif`;
    const tw = ctx.measureText(labelText).width;
    ctx.fillStyle = 'rgba(10,17,29,0.92)';
    ctx.strokeStyle = isNear ? '#00E5FF' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-tw / 2 - 8, 28 * islandScale, tw + 16, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EAE4D7';
    ctx.textAlign = 'center';
    ctx.fillText(labelText, 0, 28 * islandScale + 12.5);

    // Completion badge above
    const badge = comp.done ? '✓' : `${comp.cleared}/${comp.total}`;
    ctx.fillStyle = comp.done ? '#3CC7B5' : isl.color;
    ctx.beginPath();
    ctx.roundRect(22 * islandScale, -36 * islandScale, 28, 16, 5);
    ctx.fill();
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#0A111D';
    ctx.fillText(badge, 22 * islandScale + 14, -36 * islandScale + 11.5);

    ctx.restore();
  }

  // Draw playable Faisal + NEXUS-01 avatar
  const px = player.x * w;
  const py = player.y * h - 4;
  drawArchitect(ctx, {
    x: px,
    y: py,
    scale: Math.max(0.58, islandScale * 0.72),
    pose: player.moving ? 'run' : 'idle',
    facing: player.facing,
    time: t,
    showDrone: true,
    showShadow: true,
  });
}

function drawIslandLandmark(
  ctx: CanvasRenderingContext2D,
  landmark: WorldIslandMeta['landmark'],
  color: string,
  accent: string,
  s: number,
): void {
  ctx.save();
  switch (landmark) {
    case 'foundry':
      ctx.fillStyle = '#2D3748';
      ctx.fillRect(-16 * s, -22 * s, 14 * s, 22 * s);
      ctx.fillRect(2 * s, -15 * s, 16 * s, 15 * s);
      ctx.fillStyle = color;
      ctx.fillRect(-13 * s, -28 * s, 5 * s, 6 * s);
      ctx.fillRect(6 * s, -10 * s, 8 * s, 4 * s);
      break;
    case 'nexus':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.arc(0, -14 * s, 12 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -14 * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'spire':
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(0, -34 * s);
      ctx.lineTo(13 * s, -2 * s);
      ctx.lineTo(-13 * s, -2 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-2 * s, -28 * s, 4 * s, 16 * s);
      break;
    case 'archive':
      ctx.fillStyle = '#2D3748';
      ctx.fillRect(-15 * s, -20 * s, 30 * s, 18 * s);
      ctx.strokeStyle = color;
      ctx.strokeRect(-15 * s, -20 * s, 30 * s, 18 * s);
      ctx.fillStyle = color;
      for (const lx of [-10, -2, 6]) ctx.fillRect(lx * s, -15 * s, 4 * s, 9 * s);
      break;
    case 'swarm':
      for (const [hx, hy] of [
        [0, -22],
        [-14, -11],
        [14, -11],
      ]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(hx * s, hy * s, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();
      }
      break;
    case 'citadel':
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(-14 * s, -26 * s, 28 * s, 24 * s);
      ctx.fillStyle = color;
      ctx.fillRect(-10 * s, -32 * s, 6 * s, 8 * s);
      ctx.fillRect(4 * s, -32 * s, 6 * s, 8 * s);
      ctx.fillStyle = accent;
      ctx.fillRect(-3 * s, -18 * s, 6 * s, 10 * s);
      break;
  }
  ctx.restore();
}
