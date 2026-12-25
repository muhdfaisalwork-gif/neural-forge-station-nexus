import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import type { ArchitectStats, ThreatEntityId } from '@shared/rpgData';
import { ArchitectPortrait, drawArchitect } from '@client/game/characterRig';
import { drawThreatEntity } from '@client/game/enemyRigs';
import {
  clampToBounds,
  distance,
  drawIsoTile,
  gridToIso,
  isoToGrid,
  normalize,
  type IsoConfig,
} from '@client/game/isoMath';
import { VirtualJoystick } from '@client/game/VirtualJoystick';
import { audioEngine } from '@client/audio/audioEngine';

export interface OfficeStation {
  id: string;
  label: string;
  sublabel: string;
  gx: number;
  gy: number;
  icon: 'rack' | 'gpu' | 'server' | 'firewall' | 'vlan' | 'agent' | 'api' | 'db' | 'voice' | 'mail' | 'rag';
  passed: boolean;
  threatId?: ThreatEntityId;
  alertText: string;
  fixedText: string;
  xpReward: number;
}

interface OfficeFloorGameCanvasProps {
  floorLabel: string;
  accentColor: string;
  reducedMotion: boolean;
  stations: OfficeStation[];
  activeStationId: string;
  npcGreeting: string;
  statusTelemetry?: string;
  nextFloorLabel?: string;
  stats?: ArchitectStats;
  justSolvedStationId?: string | null;
  onSelectStation: (id: string, fromInteract?: boolean) => void;
  onNextFloor?: () => void;
}

const GRID_W = 9;
const GRID_H = 6;
const NPC_POS = { gx: 0.9, gy: 1.4 };
const ELEVATOR_POS = { gx: 7.7, gy: 2.8 };

const IS_TEXT_TARGET = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return true;
  return Boolean(el.closest('.cm-editor'));
};

export const OfficeFloorGameCanvas: React.FC<OfficeFloorGameCanvasProps> = ({
  floorLabel,
  accentColor,
  reducedMotion,
  stations,
  activeStationId,
  npcGreeting,
  statusTelemetry,
  nextFloorLabel,
  stats,
  justSolvedStationId,
  onSelectStation,
  onNextFloor,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 920, h: 270 });
  const playerRef = useRef({ gx: 1.7, gy: 4.2, facing: 1 as 1 | -1, moving: false });
  const targetRef = useRef<{ gx: number; gy: number; stationId?: string; isElevator?: boolean } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const stickRef = useRef({ x: 0, y: 0 });
  const timeRef = useRef(0);
  const floatersRef = useRef<Array<{ x: number; y: number; text: string; color: string; age: number }>>([]);
  const [npcBubbleOpen, setNpcBubbleOpen] = useState(false);

  const allSolved = stations.every((s) => s.passed);
  const nextMissionStation = stations.find((s) => !s.passed) ?? stations[0];
  const [nearestLabel, setNearestLabel] = useState<string>(nextMissionStation?.label ?? 'Station');
  const nearestRef = useRef<{ kind: 'station' | 'npc' | 'elevator'; id?: string; label: string }>({
    kind: 'station',
    id: nextMissionStation?.id,
    label: nextMissionStation?.label ?? 'Station',
  });

  // Spawn celebratory floating XP text when a station gets repaired
  useEffect(() => {
    if (!justSolvedStationId) return;
    const st = stations.find((s) => s.id === justSolvedStationId);
    if (!st) return;
    floatersRef.current.push({
      x: st.gx,
      y: st.gy,
      text: `+${st.xpReward} XP · FIXED!`,
      color: '#3CC7B5',
      age: 0,
    });
  }, [justSolvedStationId, stations]);

  const interactNearest = useCallback(() => {
    const n = nearestRef.current;
    audioEngine.play('interact');
    if (n.kind === 'npc') {
      setNpcBubbleOpen((v) => !v);
    } else if (n.kind === 'elevator' && allSolved && onNextFloor) {
      onNextFloor();
    } else if (n.id) {
      setNpcBubbleOpen(false);
      onSelectStation(n.id, true);
    }
  }, [allSolved, onNextFloor, onSelectStation]);

  // Keyboard movement (WASD / Arrows / E)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (IS_TEXT_TARGET(e.target)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        targetRef.current = null;
      } else if (k === 'e') {
        e.preventDefault();
        interactNearest();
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
  }, [interactNearest]);

  const getIsoCfg = (w: number, h: number): IsoConfig => {
    const isMobile = w < 640;
    const maxTileWByWidth = Math.floor((w - (isMobile ? 22 : 96)) / ((GRID_W + GRID_H) * 0.5));
    const tileW = Math.max(40, Math.min(isMobile ? 52 : 92, maxTileWByWidth));
    const tileH = Math.round(tileW * 0.45);
    const centerY = isMobile ? h * 0.38 : h * 0.53;
    return {
      tileW,
      tileH,
      originX: w * 0.5 - ((GRID_W - GRID_H) * tileW) * 0.25,
      originY: centerY - ((GRID_W + GRID_H) * tileH) * 0.25,
    };
  };

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = w < 640 ? 295 : 315;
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

      let sx = stickRef.current.x;
      let sy = stickRef.current.y;
      if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) sx -= 1;
      if (keysRef.current.has('d') || keysRef.current.has('arrowright')) sx += 1;
      if (keysRef.current.has('w') || keysRef.current.has('arrowup')) sy -= 1;
      if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) sy += 1;

      const speed = 3.4;
      if (Math.hypot(sx, sy) > 0.08) {
        const n = normalize({ x: sx, y: sy });
        playerRef.current.gx += (n.x + n.y) * 0.72 * speed * dt;
        playerRef.current.gy += (n.y - n.x) * 0.72 * speed * dt;
        if (Math.abs(n.x) > 0.05) playerRef.current.facing = n.x >= 0 ? 1 : -1;
        playerRef.current.moving = true;
      } else if (targetRef.current) {
        const dx = targetRef.current.gx - playerRef.current.gx;
        const dy = targetRef.current.gy - playerRef.current.gy;
        const d = Math.hypot(dx, dy);
        if (d < 0.35) {
          const stId = targetRef.current.stationId;
          const isElev = targetRef.current.isElevator;
          targetRef.current = null;
          playerRef.current.moving = false;
          if (isElev && allSolved && onNextFloor) {
            onNextFloor();
          } else if (stId) {
            onSelectStation(stId, true);
          }
        } else {
          playerRef.current.gx += (dx / d) * speed * 1.2 * dt;
          playerRef.current.gy += (dy / d) * speed * 1.2 * dt;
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
      let best: { kind: 'station' | 'npc' | 'elevator'; id?: string; label: string; dist: number } = {
        kind: 'npc',
        label: 'Frank AI',
        dist: distance({ x: playerRef.current.gx, y: playerRef.current.gy }, { x: NPC_POS.gx, y: NPC_POS.gy }),
      };
      for (const st of stations) {
        const d = distance({ x: playerRef.current.gx, y: playerRef.current.gy }, { x: st.gx, y: st.gy });
        if (d < best.dist) best = { kind: 'station', id: st.id, label: st.label, dist: d };
      }
      if (allSolved && onNextFloor) {
        const d = distance({ x: playerRef.current.gx, y: playerRef.current.gy }, { x: ELEVATOR_POS.gx, y: ELEVATOR_POS.gy });
        if (d < best.dist) best = { kind: 'elevator', label: nextFloorLabel ?? 'Next Floor', dist: d };
      }
      if (best.label !== nearestRef.current.label || best.id !== nearestRef.current.id) {
        nearestRef.current = { kind: best.kind, id: best.id, label: best.label };
        setNearestLabel(best.label);
      }

      // Tick floating XP particles
      floatersRef.current = floatersRef.current
        .map((f) => ({ ...f, age: f.age + dt }))
        .filter((f) => f.age < 2.2);

      // Render Isometric Office Floor
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const { w, h } = sizeRef.current;
        const cfg = getIsoCfg(w, h);
        const t = timeRef.current;

        ctx.save();
        ctx.scale(dpr, dpr);

        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0C1628');
        bg.addColorStop(1, '#070E19');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Isometric Floor Tiles
        for (let gy = 0; gy < GRID_H; gy++) {
          for (let gx = 0; gx < GRID_W; gx++) {
            const isEdge = gx === 0 || gy === 0 || gx === GRID_W - 1 || gy === GRID_H - 1;
            const fill = (gx + gy) % 2 === 0 ? '#111C2F' : '#0E1727';
            const stroke = isEdge ? `${accentColor}55` : 'rgba(148,163,184,0.12)';
            drawIsoTile(ctx, gx, gy, cfg, fill, stroke, 1);
          }
        }

        // Floor optical bus line connecting Frank AI -> stations
        ctx.save();
        ctx.strokeStyle = allSolved ? '#3CC7B555' : `${accentColor}45`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const npcIso = gridToIso(NPC_POS.gx + 0.5, NPC_POS.gy + 0.5, cfg);
        ctx.moveTo(npcIso.x, npcIso.y);
        for (const st of stations) {
          const p = gridToIso(st.gx + 0.5, st.gy + 0.5, cfg);
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();

        // Depth-sorted entities (Frank AI, Stations, Elevator, Player)
        const drawList: Array<{ depth: number; draw: () => void }> = [];

        // Frank AI NPC
        drawList.push({
          depth: NPC_POS.gx + NPC_POS.gy,
          draw: () => {
            const p = gridToIso(NPC_POS.gx + 0.5, NPC_POS.gy + 0.5, cfg);
            const pulse = 0.7 + Math.sin(t * 4) * 0.25;
            ctx.fillStyle = `rgba(0,229,255,${pulse * 0.25})`;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 18, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#00E5FF';
            ctx.beginPath();
            ctx.arc(p.x, p.y - 24 + Math.sin(t * 3) * 2.5, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0A111D';
            ctx.fillRect(p.x - 5, p.y - 26 + Math.sin(t * 3) * 2.5, 3, 2.5);
            ctx.fillRect(p.x + 2, p.y - 26 + Math.sin(t * 3) * 2.5, 3, 2.5);
            ctx.font = '700 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#00E5FF';
            ctx.fillText('FRANK AI', p.x, p.y - 40);
          },
        });

        // Mission Stations + Separated Patrolling Threats
        const isMobile = w < 640;
        for (const st of stations) {
          drawList.push({
            depth: st.gx + st.gy,
            draw: () => {
              const p = gridToIso(st.gx + 0.5, st.gy + 0.5, cfg);
              const isSelected = st.id === activeStationId;
              const isNearest = nearestRef.current.kind === 'station' && nearestRef.current.id === st.id;
              const isNextTarget = !allSolved && nextMissionStation?.id === st.id;
              const col = st.passed ? '#3CC7B5' : isSelected ? '#F2A65A' : '#E85D4A';

              // Threat Entity patrols cleanly ABOVE-RIGHT, never colliding with the station badge or label
              if (!st.passed && st.threatId && !isMobile) {
                drawThreatEntity(ctx, {
                  id: st.threatId,
                  x: p.x + 48 + Math.sin(t * 2 + st.gx) * 5,
                  y: p.y - 26 + Math.cos(t * 2.4 + st.gy) * 2.5,
                  scale: 0.28,
                  time: t,
                  hpRatio: 1,
                });
              }

              // Floor pad glow
              ctx.strokeStyle = isNearest ? '#FEF3C7' : col;
              ctx.lineWidth = isNearest || isSelected ? 2.6 : 1.6;
              ctx.beginPath();
              ctx.ellipse(p.x, p.y, isMobile ? 20 : 28, isMobile ? 9 : 12, 0, 0, Math.PI * 2);
              ctx.stroke();

              // Auto-sized status badge box so text never overflows or clips
              const statusTxt = st.passed ? st.fixedText : st.alertText;
              ctx.font = `700 ${isMobile ? '7.5px' : '8.5px'} "JetBrains Mono", monospace`;
              const boxW = Math.max(isMobile ? 48 : 66, Math.ceil(ctx.measureText(statusTxt).width) + 20);
              const boxH = isMobile ? 19 : 22;

              ctx.fillStyle = st.passed ? '#0D2A32' : '#18162A';
              ctx.strokeStyle = col;
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.roundRect(p.x - boxW / 2, p.y - boxH - 4, boxW, boxH, 5);
              ctx.fill();
              ctx.stroke();

              // Blinking status LED
              const ledOn = st.passed || Math.sin(t * 8 + st.gx) > 0;
              ctx.fillStyle = st.passed ? '#3CC7B5' : ledOn ? '#E85D4A' : '#7F1D1D';
              ctx.beginPath();
              ctx.arc(p.x - boxW / 2 + 8, p.y - boxH / 2 - 4, 2.8, 0, Math.PI * 2);
              ctx.fill();

              // Status badge text (centered right of LED)
              ctx.textAlign = 'left';
              ctx.fillStyle = st.passed ? '#3CC7B5' : '#FCA5A5';
              ctx.fillText(statusTxt, p.x - boxW / 2 + 15, p.y - boxH / 2 - 1);

              // Label pill below station with crisp dark backing
              ctx.font = `700 ${isMobile ? '7.5px' : '8.5px'} "JetBrains Mono", monospace`;
              const lblW = Math.ceil(ctx.measureText(st.label).width) + 10;
              ctx.fillStyle = 'rgba(7,14,25,0.88)';
              ctx.beginPath();
              ctx.roundRect(p.x - lblW / 2, p.y + 7, lblW, 13, 3);
              ctx.fill();
              ctx.textAlign = 'center';
              ctx.fillStyle = '#EAE4D7';
              ctx.fillText(st.label, p.x, p.y + 16.5);

              // Waypoint chevron above next unfixed station
              if (isNextTarget) {
                const wy = p.y - boxH - 12 + Math.sin(t * 6) * 3.5;
                ctx.fillStyle = '#F2A65A';
                ctx.beginPath();
                ctx.moveTo(p.x - 6, wy - 7);
                ctx.lineTo(p.x + 6, wy - 7);
                ctx.lineTo(p.x, wy);
                ctx.closePath();
                ctx.fill();
              }
            },
          });
        }

        // Next Floor Elevator (glows gold once all floor stations solved!)
        if (onNextFloor) {
          drawList.push({
            depth: ELEVATOR_POS.gx + ELEVATOR_POS.gy,
            draw: () => {
              const p = gridToIso(ELEVATOR_POS.gx + 0.5, ELEVATOR_POS.gy + 0.5, cfg);
              const col = allSolved ? '#F2A65A' : '#475569';
              const ew = isMobile ? 42 : 52;
              const eh = isMobile ? 28 : 34;
              ctx.fillStyle = allSolved ? 'rgba(242,166,90,0.25)' : 'rgba(15,23,42,0.88)';
              ctx.strokeStyle = col;
              ctx.lineWidth = allSolved ? 2.5 : 1.6;
              ctx.beginPath();
              ctx.roundRect(p.x - ew / 2, p.y - eh, ew, eh, 6);
              ctx.fill();
              ctx.stroke();
              ctx.font = `700 ${isMobile ? '7px' : '8px'} "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.fillStyle = allSolved ? '#FEF3C7' : '#94A3B8';
              ctx.fillText(allSolved ? 'NEXT →' : 'ELEVATOR', p.x, p.y - eh / 2 - 2);
              ctx.font = `600 ${isMobile ? '6.5px' : '7.5px'} "JetBrains Mono", monospace`;
              ctx.fillStyle = allSolved ? '#3CC7B5' : '#64748B';
              ctx.fillText(allSolved ? 'OPEN' : 'LOCKED', p.x, p.y - eh / 2 + 8);
            },
          });
        }

        // Playable Faisal + NEXUS-01
        drawList.push({
          depth: playerRef.current.gx + playerRef.current.gy + 0.05,
          draw: () => {
            const p = gridToIso(playerRef.current.gx + 0.5, playerRef.current.gy + 0.5, cfg);
            drawArchitect(ctx, {
              x: p.x,
              y: p.y,
              scale: w < 640 ? 0.68 : 0.78,
              pose: playerRef.current.moving ? 'run' : justSolvedStationId ? 'victory' : 'idle',
              facing: playerRef.current.facing,
              time: t,
              showDrone: true,
            });
          },
        });

        drawList.sort((a, b) => a.depth - b.depth);
        for (const item of drawList) item.draw();

        // Floating +XP particles
        ctx.textAlign = 'center';
        for (const f of floatersRef.current) {
          const p = gridToIso(f.x + 0.5, f.y + 0.5, cfg);
          const alpha = Math.max(0, 1 - f.age / 2.2);
          ctx.fillStyle = `rgba(60,199,181,${alpha})`;
          ctx.font = '700 12px "JetBrains Mono", monospace';
          ctx.fillText(f.text, p.x, p.y - 46 - f.age * 24);
        }

        // Status telemetry pill
        if (statusTelemetry) {
          ctx.textAlign = 'right';
          ctx.fillStyle = allSolved ? '#3CC7B5' : accentColor;
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText(statusTelemetry, w - 12, 18);
        }
        ctx.textAlign = 'left';

        ctx.restore();
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [accentColor, activeStationId, allSolved, justSolvedStationId, nextFloorLabel, nextMissionStation, onNextFloor, onSelectStation, reducedMotion, stations, statusTelemetry]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cfg = getIsoCfg(sizeRef.current.w, sizeRef.current.h);

    // Check station click first
    for (const st of stations) {
      const sp = gridToIso(st.gx + 0.5, st.gy + 0.5, cfg);
      if (Math.hypot(px - sp.x, py - (sp.y - 10)) < 34) {
        audioEngine.play('click');
        targetRef.current = { gx: st.gx, gy: st.gy + 0.5, stationId: st.id };
        onSelectStation(st.id, false);
        return;
      }
    }
    // Check Frank AI click
    const np = gridToIso(NPC_POS.gx + 0.5, NPC_POS.gy + 0.5, cfg);
    if (Math.hypot(px - np.x, py - (np.y - 14)) < 30) {
      audioEngine.play('click');
      setNpcBubbleOpen((v) => !v);
      return;
    }
    // Check Elevator click
    if (allSolved && onNextFloor) {
      const ep = gridToIso(ELEVATOR_POS.gx + 0.5, ELEVATOR_POS.gy + 0.5, cfg);
      if (Math.hypot(px - ep.x, py - (ep.y - 14)) < 32) {
        targetRef.current = { gx: ELEVATOR_POS.gx, gy: ELEVATOR_POS.gy, isElevator: true };
        return;
      }
    }
    const g = isoToGrid(px, py, cfg);
    targetRef.current = { gx: g.x - 0.5, gy: g.y - 0.5 };
  };

  const xpPct = stats ? Math.round((stats.xpIntoLevel / Math.max(1, stats.xpForNextLevel)) * 100) : 0;

  return (
    <div
      data-testid="office-floor-canvas"
      className="panel-card overflow-hidden border-[#00E5FF]/35 bg-[#08101C]"
    >
      {/* Top Game HUD Strip: Player Level + XP Bar + Active Mission Compass */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] bg-[#0D1626] px-3 py-2">
        <div className="flex items-center gap-2.5">
          <ArchitectPortrait size={30} mood={allSolved ? 'happy' : 'focused'} className="hidden sm:block" />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase" style={{ color: accentColor }}>
              <Compass size={12} /> {floorLabel}
            </div>
            {stats && (
              <div className="mt-0.5 flex items-center gap-2 font-mono-tech text-[10px]">
                <span className="font-bold text-[#F2A65A]">LVL {stats.level}</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#080E18] sm:w-28">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#3CC7B5] transition-all duration-500" style={{ width: `${xpPct}%` }} />
                </div>
                <span className="text-[#9AA3B2]">{stats.xpIntoLevel}/{stats.xpForNextLevel} XP</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
          <span className="hidden rounded border border-[#2B3546] bg-[#0A111D] px-2 py-1 text-[#9AA3B2] md:inline">
            Walk: WASD / Click · Interact: E
          </span>
          <button
            type="button"
            data-testid="office-interact-btn"
            onClick={interactNearest}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#F2A65A] px-2.5 font-bold text-[#0A111D] hover:bg-[#f5b470]"
          >
            <Sparkles size={11} /> [E] {nearestLabel}
          </button>
          {allSolved && onNextFloor && (
            <button
              type="button"
              onClick={onNextFloor}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#3CC7B5] px-2.5 font-bold text-[#0A111D]"
            >
              {nextFloorLabel ?? 'Next Floor'} <ArrowRight size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Playable 2D Isometric Canvas */}
      <div ref={wrapRef} className="relative select-none">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block w-full cursor-pointer"
          aria-label={`Playable isometric room: ${floorLabel}`}
        />

        {/* Frank AI Speech Bubble */}
        {npcBubbleOpen && (
          <div className="absolute left-3 top-3 z-10 max-w-xs rounded-xl border border-[#00E5FF]/60 bg-[#0A1322]/95 p-2.5 text-[11px] text-[#EAE4D7] shadow-xl">
            <div className="mb-0.5 font-mono-tech text-[9.5px] font-bold uppercase text-[#00E5FF]">Frank AI · Mission Briefing</div>
            {npcGreeting}
          </div>
        )}

        {/* Mobile Virtual Joystick & Interact Button */}
        <VirtualJoystick
          onMove={(v) => {
            stickRef.current = v;
          }}
          onInteract={interactNearest}
          interactLabel="OPEN"
          interactActive
        />
      </div>
    </div>
  );
};
