import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert, Zap } from 'lucide-react';
import { getMissionEnemy } from '@shared/rpgData';
import type { MissionId, VerifierResult } from '@shared/types';
import { drawArchitect, type ArchitectPose } from '@client/game/characterRig';
import { drawThreatEntity } from '@client/game/enemyRigs';

interface DebugArenaBannerProps {
  missionId: MissionId;
  lastResult: VerifierResult | null;
  reducedMotion: boolean;
}

/**
 * Compact live Debug Compilation Arena embedded inside MissionView.
 * Animates Faisal + NEXUS-01 casting PROMPT_SHIELD.SH / patch beam against
 * the mission's Threat Entity as real verifier checks pass or fail.
 */
export const DebugArenaBanner: React.FC<DebugArenaBannerProps> = ({
  missionId,
  lastResult,
  reducedMotion,
}) => {
  const enemy = getMissionEnemy(missionId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  const hpRatio = lastResult
    ? lastResult.passed
      ? 0
      : Math.max(0.18, 1 - lastResult.score / 105)
    : 1;
  const pose: ArchitectPose = !lastResult
    ? 'hack'
    : lastResult.passed
      ? 'victory'
      : 'shield';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || collapsed) return;
    let rafId = 0;
    const start = performance.now();

    const draw = (ts: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const t = reducedMotion ? 0 : (ts - start) / 1000;
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Arena backdrop
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#0A1324');
        bg.addColorStop(1, '#111829');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Perspective circuit floor
        ctx.strokeStyle = 'rgba(0,229,255,0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 10; i++) {
          const x = (w / 10) * i;
          ctx.beginPath();
          ctx.moveTo(x, h * 0.68);
          ctx.lineTo(x + (x - w * 0.5) * 0.35, h);
          ctx.stroke();
        }

        // Laser beam on pass or attack spark on fail
        const archX = w * 0.24;
        const archY = h * 0.86;
        const foeX = w * 0.76;
        const foeY = h * 0.84;

        if (lastResult?.passed) {
          ctx.save();
          ctx.strokeStyle = '#3CC7B5';
          ctx.shadowColor = '#3CC7B5';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(archX + 20, archY - 36);
          ctx.lineTo(foeX, foeY - 34);
          ctx.stroke();
          ctx.restore();
        } else if (lastResult && !lastResult.passed) {
          const px = foeX - ((t * 140) % (foeX - archX - 30));
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(px, archY - 36, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        drawArchitect(ctx, {
          x: archX,
          y: archY,
          scale: 0.96,
          pose,
          facing: 1,
          time: t,
          showDrone: true,
          droneTarget: lastResult?.passed ? { x: foeX, y: foeY - 34 } : null,
        });

        drawThreatEntity(ctx, {
          id: enemy.id,
          x: foeX,
          y: foeY,
          scale: 0.95,
          time: t,
          hpRatio,
          hitFlash: lastResult?.passed ? 0.5 : 0,
          defeated: Boolean(lastResult?.passed),
          label: enemy.name,
        });
      }
      if (!reducedMotion) rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [collapsed, enemy.id, hpRatio, lastResult, pose, reducedMotion]);

  return (
    <div
      data-testid="debug-arena-banner"
      className="panel-card overflow-hidden border-[#00E5FF]/35 bg-[#0A111D]"
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between gap-2 border-b border-[#2B3546] bg-[#0D1626] px-4 py-2 text-left"
      >
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
          <ShieldAlert size={14} className={lastResult?.passed ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'} />
          <span className="font-bold uppercase tracking-wider text-[#EAE4D7]">
            Debug Compilation Arena
          </span>
          <span className="text-[#9AA3B2]">vs {enemy.name}</span>
          <span className="hidden rounded border border-[#2B3546] bg-[#0A111D] px-2 py-0.5 text-[10px] text-[#F2A65A] sm:inline">
            Weakness: {enemy.weakness}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono-tech text-[10px]">
          <span className={lastResult?.passed ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}>
            {lastResult?.passed ? 'DEFEATED!' : `HP ${Math.round(hpRatio * enemy.baseHp)}/${enemy.baseHp}`}
          </span>
          {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </div>
      </button>

      {!collapsed && (
        <div className="flex flex-col gap-2 p-2.5 sm:flex-row sm:items-center sm:gap-3">
          <canvas
            ref={canvasRef}
            width={520}
            height={138}
            className="w-full rounded-lg border border-[#2B3546] bg-[#080F1A] sm:w-[62%]"
          />
          <div className="flex-1 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase text-[#00E5FF]">
              <Zap size={12} /> {enemy.threatClass} · {enemy.threatLevel}
            </div>
            <p className="text-[11px] leading-relaxed text-[#9AA3B2]">{enemy.plainEnglish}</p>
            <div className="font-mono-tech text-[10px] text-[#3CC7B5]">
              Counter: {enemy.weakness}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
