import React, { useEffect, useRef, useState } from 'react';
import { Application, Graphics, Text, TextStyle, Container } from 'pixi.js';
import { WORLDS } from '@shared/missions';
import type { MissionProgress, WorldId } from '@shared/types';
import { ParticlePool, TraumaShake } from '@client/engine/loop';
import { audioEngine } from '@client/audio/audioEngine';

interface StationHubCanvasProps {
  progress: Record<string, MissionProgress>;
  duePagerCount: number;
  reducedMotion: boolean;
  disableShake: boolean;
  onSelectWorld: (worldId: WorldId) => void;
}

const CONDUITS: [WorldId, WorldId][] = [
  [1, 2],
  [2, 3],
  [1, 4],
  [2, 5],
  [3, 6],
  [4, 5],
  [5, 6],
  [1, 5],
  [3, 5],
];

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

export const StationHubCanvas: React.FC<StationHubCanvasProps> = ({
  progress,
  duePagerCount,
  reducedMotion,
  disableShake,
  onSelectWorld,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<WorldId | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const progressRef = useRef(progress);
  const reducedRef = useRef(reducedMotion);
  const shakeDisabledRef = useRef(disableShake);
  const dueRef = useRef(duePagerCount);
  const onSelectRef = useRef(onSelectWorld);

  progressRef.current = progress;
  reducedRef.current = reducedMotion;
  shakeDisabledRef.current = disableShake;
  dueRef.current = duePagerCount;
  onSelectRef.current = onSelectWorld;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    let disposed = false;
    let app: Application | null = null;
    const pool = new ParticlePool(96);
    const shake = new TraumaShake();

    const getWorldStats = (id: WorldId) => {
      const w = WORLDS.find((x) => x.id === id)!;
      let cleared = 0;
      for (const mId of w.missionIds) {
        const st = progressRef.current[mId]?.status;
        if (st === 'cleared' || st === 'mastered') cleared++;
      }
      return { cleared, total: w.missionIds.length, pct: Math.round((cleared / w.missionIds.length) * 100) };
    };

    const initPixi = async () => {
      try {
        const nextApp = new Application();
        const width = Math.max(300, host.clientWidth);
        const height = Math.max(260, host.clientHeight);
        await nextApp.init({
          width,
          height,
          backgroundColor: 0x0b0e14,
          antialias: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          autoDensity: true,
          preference: 'webgl',
        });

        if (disposed) {
          nextApp.destroy(true, { children: true });
          return;
        }
        app = nextApp;
        host.innerHTML = '';
        const canvas = app.canvas as HTMLCanvasElement;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        canvas.setAttribute('aria-label', 'Orbital Station Nexus Interactive Map');
        host.appendChild(canvas);

        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setFallbackActive(true);
        });

        const root = new Container();
        app.stage.addChild(root);

        const bgGfx = new Graphics();
        const conduitGfx = new Graphics();
        const packetGfx = new Graphics();
        const particleGfx = new Graphics();
        root.addChild(bgGfx, conduitGfx, packetGfx, particleGfx);

        const bayNodes = WORLDS.map((world) => {
          const c = new Container();
          c.eventMode = 'static';
          c.cursor = 'pointer';
          const shape = new Graphics();
          const codeText = new Text({
            text: world.code,
            style: new TextStyle({
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 13,
              fontWeight: '700',
              fill: hexToNum(world.color),
            }),
          });
          codeText.anchor.set(0.5);
          codeText.y = -11;

          const pctText = new Text({
            text: '0%',
            style: new TextStyle({
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 11,
              fill: 0xeae4d7,
            }),
          });
          pctText.anchor.set(0.5);
          pctText.y = 11;

          const labelText = new Text({
            text: world.title.split('&')[0].trim(),
            style: new TextStyle({
              fontFamily: 'Space Grotesk, sans-serif',
              fontSize: 11,
              fontWeight: '500',
              fill: 0xc5cdd9,
            }),
          });
          labelText.anchor.set(0.5);
          labelText.y = 46;

          c.addChild(shape, codeText, pctText, labelText);
          c.on('pointerover', () => {
            setHoveredId(world.id);
            audioEngine.play('packet', 0.8 + world.id * 0.08);
          });
          c.on('pointerout', () => setHoveredId((prev) => (prev === world.id ? null : prev)));
          c.on('pointertap', () => {
            shake.add(0.22);
            pool.burst(c.x, c.y, 16, world.color, 95);
            onSelectRef.current(world.id);
          });
          root.addChild(c);
          return { world, container: c, shape, pctText, labelText };
        });

        let elapsed = 0;

        const layoutAndDrawBg = (w: number, h: number) => {
          bgGfx.clear();
          // Blueprint concentric station rings
          const cx = w / 2;
          const cy = h / 2;
          const rx = Math.min(w * 0.38, 360);
          const ry = Math.min(h * 0.34, 170);

          // Fine grid lines
          for (let gx = 0; gx < w; gx += 32) {
            bgGfx.moveTo(gx, 0).lineTo(gx, h);
          }
          for (let gy = 0; gy < h; gy += 32) {
            bgGfx.moveTo(0, gy).lineTo(w, gy);
          }
          bgGfx.stroke({ color: 0x243043, width: 1, alpha: 0.35 });

          bgGfx.ellipse(cx, cy, rx * 1.18, ry * 1.24).stroke({ color: 0x2d3849, width: 1, alpha: 0.7 });
          bgGfx.ellipse(cx, cy, rx * 0.65, ry * 0.68).stroke({ color: 0x3cc7b5, width: 1, alpha: 0.22 });
          bgGfx.circle(cx, cy, 24).fill({ color: 0x171d27 }).stroke({ color: 0xf2a65a, width: 1.5, alpha: 0.7 });
          bgGfx.circle(cx, cy, 7).fill({ color: 0xf2a65a, alpha: 0.85 });

          const isCompact = w < 520;
          const scaleX = isCompact ? w * 0.21 : Math.min(w * 0.22, 185);
          const scaleY = isCompact ? h * 0.26 : Math.min(h * 0.24, 98);
          for (const bn of bayNodes) {
            bn.container.x = cx + bn.world.bayCoords.x * scaleX;
            bn.container.y = cy + bn.world.bayCoords.y * scaleY;
            bn.labelText.visible = !isCompact;
          }
        };

        layoutAndDrawBg(app.screen.width, app.screen.height);

        const resizeObserver = new ResizeObserver(() => {
          if (!app || disposed) return;
          const nw = Math.max(300, host.clientWidth);
          const nh = Math.max(260, host.clientHeight);
          app.renderer.resize(nw, nh);
          layoutAndDrawBg(nw, nh);
        });
        resizeObserver.observe(host);

        app.ticker.add((ticker) => {
          if (disposed || !app) return;
          const dt = Math.min(0.05, ticker.deltaMS / 1000);
          elapsed += reducedRef.current ? dt * 0.15 : dt;
          shake.update(dt);
          pool.update(dt);

          const off = shake.getOffset(6, shakeDisabledRef.current || reducedRef.current);
          root.x = off.x;
          root.y = off.y;

          // Draw conduits & flowing telemetry packets
          conduitGfx.clear();
          packetGfx.clear();
          for (let i = 0; i < CONDUITS.length; i++) {
            const [aId, bId] = CONDUITS[i];
            const a = bayNodes[aId - 1].container;
            const b = bayNodes[bId - 1].container;
            const stA = getWorldStats(aId);
            const active = stA.cleared > 0;
            conduitGfx
              .moveTo(a.x, a.y)
              .lineTo(b.x, b.y)
              .stroke({
                color: active ? 0x3cc7b5 : 0x313e52,
                width: active ? 2 : 1.25,
                alpha: active ? 0.6 : 0.48,
              });

            const t = (elapsed * (0.28 + (i % 3) * 0.08) + i * 0.21) % 1;
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            packetGfx.circle(px, py, active ? 3.2 : 2.1).fill({
              color: active ? 0xf2a65a : 0x5ca4ea,
              alpha: active ? 0.95 : 0.55,
            });
          }

          // Update hexagonal bay modules
          const compact = app.screen.width < 520;
          const r = compact ? 29 : 34;
          for (const bn of bayNodes) {
            const stats = getWorldStats(bn.world.id);
            const isMastered = stats.pct >= 85;
            const isAlert = dueRef.current > 0 && bn.world.id === 6;
            const pulse = reducedRef.current ? 0 : Math.sin(elapsed * 2.4 + bn.world.id) * 0.14;
            const strokeColor = isAlert ? 0xe85d4a : isMastered ? 0x3cc7b5 : hexToNum(bn.world.color);

            bn.shape.clear();
            // Outer isometric shadow / glow plate
            const hexPts = (radius: number, yOff = 0) => {
              const pts: number[] = [];
              for (let k = 0; k < 6; k++) {
                const ang = (Math.PI / 3) * k - Math.PI / 2;
                pts.push(Math.cos(ang) * radius, Math.sin(ang) * radius * 0.86 + yOff);
              }
              return pts;
            };
            bn.shape.poly(hexPts(r + 3, 5)).fill({ color: 0x06080c, alpha: 0.7 });
            bn.shape.poly(hexPts(r, 0)).fill({ color: 0x171d27 }).stroke({
              color: strokeColor,
              width: isMastered ? 2.5 : 1.8,
              alpha: 0.85 + pulse,
            });
            // Inner progress arc ring
            if (stats.pct > 0) {
              bn.shape
                .moveTo(0, -r + 5)
                .arc(0, 0, r - 8, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * stats.pct) / 100)
                .stroke({ color: isMastered ? 0x3cc7b5 : 0xf2a65a, width: 3, alpha: 0.9 });
            }
            bn.pctText.text = `${stats.pct}%`;
          }

          // Particles
          particleGfx.clear();
          for (const p of pool.items) {
            if (!p.active) continue;
            const alpha = Math.max(0, p.life / p.maxLife);
            particleGfx.circle(p.x, p.y, p.size * alpha).fill({ color: hexToNum(p.color), alpha });
          }
        });

        return () => resizeObserver.disconnect();
      } catch {
        setFallbackActive(true);
        return undefined;
      }
    };

    let disconnectObserver: (() => void) | undefined;
    initPixi().then((cleanup) => {
      disconnectObserver = cleanup;
    });

    return () => {
      disposed = true;
      disconnectObserver?.();
      if (app) {
        try {
          app.destroy(true, { children: true });
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const hoveredWorld = hoveredId ? WORLDS.find((w) => w.id === hoveredId) : null;

  return (
    <div className="panel-card relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3CC7B5]" />
          <span className="font-mono-tech text-xs uppercase tracking-wider text-[#9AA3B2]">
            Orbital Station Nexus — Live Blueprint
          </span>
        </div>
        <div className="font-mono-tech text-xs text-[#F2A65A]">
          {hoveredWorld ? `${hoveredWorld.code}: ${hoveredWorld.title} (${hoveredWorld.courseParts})` : 'Tap any bay or press 1–6'}
        </div>
      </div>

      {!fallbackActive ? (
        <div
          ref={containerRef}
          className="relative h-[270px] w-full sm:h-[330px] lg:h-[370px]"
          data-testid="station-hub-canvas"
        />
      ) : (
        <div
          className="blueprint-grid relative h-[270px] w-full overflow-hidden bg-[#0B0E14] sm:h-[330px] lg:h-[360px]"
          data-testid="station-hub-fallback"
        >
          <svg
            viewBox="0 0 800 360"
            className="h-full w-full"
            role="img"
            aria-label="Orbital Station Nexus Interactive Blueprint Map"
          >
            <defs>
              <radialGradient id="nf-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F2A65A" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#F2A65A" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Concentric orbital drafting rings */}
            <ellipse cx="400" cy="180" rx="340" ry="152" fill="none" stroke="#2D3849" strokeWidth="1" strokeDasharray="4 6" />
            <ellipse cx="400" cy="180" rx="215" ry="96" fill="none" stroke="#3CC7B5" strokeWidth="1" opacity="0.28" />
            <ellipse cx="400" cy="180" rx="92" ry="42" fill="none" stroke="#F2A65A" strokeWidth="1" opacity="0.35" />

            {/* Core beacon */}
            <circle cx="400" cy="180" r="64" fill="url(#nf-core-glow)" />
            <circle cx="400" cy="180" r="24" fill="#171D27" stroke="#F2A65A" strokeWidth="1.6" />
            <circle cx="400" cy="180" r="6" fill="#F2A65A">
              {!reducedMotion && <animate attributeName="r" values="5;8;5" dur="2.6s" repeatCount="indefinite" />}
            </circle>
            <text x="400" y="218" textAnchor="middle" fill="#9AA3B2" fontSize="9" fontFamily="JetBrains Mono, monospace">
              NEXUS CORE
            </text>

            {/* Optical conduits & animated telemetry packets */}
            {CONDUITS.map(([aId, bId], idx) => {
              const wa = WORLDS[aId - 1];
              const wb = WORLDS[bId - 1];
              const ax = 400 + wa.bayCoords.x * 168;
              const ay = 180 + wa.bayCoords.y * 92;
              const bx = 400 + wb.bayCoords.x * 168;
              const by = 180 + wb.bayCoords.y * 92;
              const active = wa.missionIds.some((id) => {
                const st = progress[id]?.status;
                return st === 'cleared' || st === 'mastered';
              });
              const pathId = `nf-cond-${idx}`;
              return (
                <g key={pathId}>
                  <path
                    id={pathId}
                    d={`M ${ax} ${ay} L ${bx} ${by}`}
                    stroke={active ? '#3CC7B5' : '#313E52'}
                    strokeWidth={active ? 2.2 : 1.3}
                    opacity={active ? 0.72 : 0.55}
                  />
                  {!reducedMotion && (
                    <circle r={active ? 3.5 : 2.3} fill={active ? '#F2A65A' : '#5CA4EA'} opacity="0">
                      <animateMotion dur={`${3.2 + (idx % 3) * 0.9}s`} repeatCount="indefinite" begin={`${idx * 0.35}s`}>
                        <mpath href={`#${pathId}`} />
                      </animateMotion>
                      <animate
                        attributeName="opacity"
                        values="0;1;1;0"
                        keyTimes="0;0.08;0.92;1"
                        dur={`${3.2 + (idx % 3) * 0.9}s`}
                        repeatCount="indefinite"
                        begin={`${idx * 0.35}s`}
                      />
                    </circle>
                  )}
                </g>
              );
            })}

            {/* Isometric hexagonal station bay modules */}
            {WORLDS.map((w) => {
              const cx = 400 + w.bayCoords.x * 168;
              const cy = 180 + w.bayCoords.y * 92;
              const cleared = w.missionIds.filter((id) => {
                const st = progress[id]?.status;
                return st === 'cleared' || st === 'mastered';
              }).length;
              const pct = Math.round((cleared / w.missionIds.length) * 100);
              const isMastered = pct >= 85;
              const isAlert = duePagerCount > 0 && w.id === 6;
              const stroke = isAlert ? '#E85D4A' : isMastered ? '#3CC7B5' : w.color;
              const r = 34;
              const hex = (rad: number, dy = 0) =>
                Array.from({ length: 6 }, (_, k) => {
                  const ang = (Math.PI / 3) * k - Math.PI / 2;
                  return `${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad * 0.86 + dy).toFixed(1)}`;
                }).join(' ');
              const ringCirc = 2 * Math.PI * (r - 9);
              const dashOffset = ringCirc * (1 - pct / 100);

              return (
                <g
                  key={w.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${w.code}: ${w.title} (${pct}% complete)`}
                  className="cursor-pointer outline-none"
                  onMouseEnter={() => {
                    setHoveredId(w.id);
                    audioEngine.play('packet', 0.8 + w.id * 0.08);
                  }}
                  onMouseLeave={() => setHoveredId((p) => (p === w.id ? null : p))}
                  onClick={() => onSelectWorld(w.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectWorld(w.id);
                    }
                  }}
                >
                  <polygon points={hex(r + 3, 6)} fill="#06080C" opacity="0.78" />
                  <polygon points={hex(r, 0)} fill="#171D27" stroke={stroke} strokeWidth={hoveredId === w.id ? 2.8 : 1.9} />
                  {pct > 0 && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r - 9}
                      fill="none"
                      stroke={isMastered ? '#3CC7B5' : '#F2A65A'}
                      strokeWidth="3"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={dashOffset}
                      transform={`rotate(-90 ${cx} ${cy})`}
                    />
                  )}
                  <text
                    x={cx}
                    y={cy - 4}
                    textAnchor="middle"
                    fill={w.color}
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {w.code}
                  </text>
                  <text
                    x={cx}
                    y={cy + 13}
                    textAnchor="middle"
                    fill="#EAE4D7"
                    fontSize="10.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pct}%
                  </text>
                  <text
                    x={cx}
                    y={cy + 46}
                    textAnchor="middle"
                    fill="#C5CDD9"
                    fontSize="11"
                    fontWeight="500"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {w.title.split('&')[0].trim()}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
