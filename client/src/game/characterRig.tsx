import React from 'react';

export type ArchitectPose = 'idle' | 'run' | 'hack' | 'shield' | 'deploy' | 'victory';
export type DroneMode = 'hover' | 'scan' | 'beam';

export interface DrawArchitectOpts {
  x: number;
  y: number;
  scale?: number;
  pose?: ArchitectPose;
  facing?: 1 | -1;
  time?: number;
  showShadow?: boolean;
  showDrone?: boolean;
  droneTarget?: { x: number; y: number } | null;
  shieldLabel?: string;
}

/**
 * Procedural articulated 2D character renderer for
 * Muhammad Faisal Afzal — "The AI Architect" + companion drone NEXUS-01.
 * Unified palette matching the reference sheets:
 * #14213D navy jacket, #00E5FF emissive cyan seams, #2D3748 tactical pants, #F2A65A accent.
 */
export function drawNexusDrone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  time = 0,
  mode: DroneMode = 'hover',
  beamTarget?: { x: number; y: number } | null,
): void {
  const bob = Math.sin(time * 3.4) * 4 * scale;
  const tilt = mode === 'beam' ? 0.16 : Math.sin(time * 1.9) * 0.08;

  ctx.save();
  ctx.translate(x, y + bob);

  // Beam / scan cone
  if (mode === 'beam' && beamTarget) {
    ctx.save();
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2.5 * scale;
    ctx.shadowColor = '#00E5FF';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(beamTarget.x - x, beamTarget.y - (y + bob));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(234,251,255,0.85)';
    ctx.lineWidth = 1.1 * scale;
    ctx.stroke();
    ctx.restore();
  } else if (mode === 'scan') {
    const grad = ctx.createLinearGradient(0, 0, 26 * scale, 18 * scale);
    grad.addColorStop(0, 'rgba(0,229,255,0.34)');
    grad.addColorStop(1, 'rgba(0,229,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(6 * scale, 2 * scale);
    ctx.lineTo(36 * scale, -10 * scale);
    ctx.lineTo(36 * scale, 24 * scale);
    ctx.closePath();
    ctx.fill();
  }

  ctx.rotate(tilt);

  // Thruster flames
  const thrust = (5 + Math.sin(time * 22) * 2) * scale;
  for (const tx of [-9, 9]) {
    ctx.fillStyle = 'rgba(0,229,255,0.65)';
    ctx.beginPath();
    ctx.moveTo((tx - 2.6) * scale, 7 * scale);
    ctx.lineTo((tx + 2.6) * scale, 7 * scale);
    ctx.lineTo(tx * scale, 7 * scale + thrust);
    ctx.closePath();
    ctx.fill();
  }

  // Side thruster pods
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.roundRect(-14 * scale, 2 * scale, 7 * scale, 7 * scale, 3 * scale);
  ctx.roundRect(7 * scale, 2 * scale, 7 * scale, 7 * scale, 3 * scale);
  ctx.fill();
  ctx.stroke();

  // Antenna
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.4 * scale;
  ctx.beginPath();
  ctx.moveTo(6 * scale, -8 * scale);
  ctx.lineTo(8 * scale, -15 * scale);
  ctx.stroke();
  ctx.fillStyle = '#00E5FF';
  ctx.beginPath();
  ctx.arc(8 * scale, -15.5 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Rounded white-slate chassis
  const hull = ctx.createRadialGradient(-3 * scale, -4 * scale, 2 * scale, 0, 0, 14 * scale);
  hull.addColorStop(0, '#F1F5F9');
  hull.addColorStop(0.65, '#CBD5E1');
  hull.addColorStop(1, '#64748B');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12.5 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.2 * scale;
  ctx.stroke();

  // Glowing cyan lens eye
  ctx.fillStyle = '#0A111D';
  ctx.beginPath();
  ctx.arc(0, 0, 5.4 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 10 * scale;
  ctx.fillStyle = '#00E5FF';
  ctx.beginPath();
  ctx.arc(0.5 * scale, 0, 3.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#E0FAFF';
  ctx.beginPath();
  ctx.arc(-0.8 * scale, -1.2 * scale, 1.2 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawArchitect(ctx: CanvasRenderingContext2D, opts: DrawArchitectOpts): void {
  const {
    x,
    y,
    scale = 1,
    pose = 'idle',
    facing = 1,
    time = 0,
    showShadow = true,
    showDrone = true,
    droneTarget = null,
    shieldLabel = 'PROMPT_SHIELD.SH',
  } = opts;

  const breath = pose === 'run' ? Math.abs(Math.sin(time * 11)) * -3.5 : Math.sin(time * 2.8) * 1.5;
  const runSwing = pose === 'run' ? Math.sin(time * 11) * 9 : 0;
  const armRaise =
    pose === 'victory'
      ? -1.25
      : pose === 'hack'
        ? -0.45 + Math.sin(time * 6) * 0.08
        : pose === 'shield'
          ? -0.22
          : pose === 'deploy'
            ? -0.6
            : Math.sin(time * 2.8) * 0.06;

  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  if (showShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, 17 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle architect cyan ground ring
    ctx.strokeStyle = 'rgba(0,229,255,0.42)';
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, 22 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.scale(facing, 1);
  ctx.translate(0, breath * scale);

  // NVMe Core Pack backpack (behind torso)
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.roundRect(-14.5 * scale, -44 * scale, 10 * scale, 22 * scale, 3 * scale);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.fillStyle = '#00E5FF';
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 7;
  ctx.fillRect(-12.5 * scale, -39 * scale, 3 * scale, 10 * scale);
  ctx.restore();

  // Back leg
  drawLeg(ctx, -4 * scale - runSwing * 0.45 * scale, -22 * scale, scale, '#1E293B', '#00E5FF');
  // Front leg
  drawLeg(ctx, 4 * scale + runSwing * 0.45 * scale, -22 * scale, scale, '#2D3748', '#00E5FF');

  // Torso (Navy Tactical Jacket #14213D)
  ctx.fillStyle = '#14213D';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.3 * scale;
  ctx.beginPath();
  ctx.moveTo(-10 * scale, -45 * scale);
  ctx.lineTo(10 * scale, -45 * scale);
  ctx.lineTo(12 * scale, -21 * scale);
  ctx.lineTo(-11 * scale, -21 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner dark shirt
  ctx.fillStyle = '#0A111D';
  ctx.fillRect(-3.5 * scale, -45 * scale, 7 * scale, 22 * scale);

  // Cyan tactical chest seams
  ctx.strokeStyle = '#00E5FF';
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(-6 * scale, -42 * scale);
  ctx.lineTo(-4 * scale, -28 * scale);
  ctx.moveTo(6 * scale, -42 * scale);
  ctx.lineTo(4 * scale, -28 * scale);
  ctx.stroke();

  // Utility belt
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-11 * scale, -23 * scale, 23 * scale, 4 * scale);
  ctx.fillStyle = '#F2A65A';
  ctx.fillRect(-2.5 * scale, -23 * scale, 5 * scale, 4 * scale);

  // Rear arm
  ctx.save();
  ctx.translate(-8 * scale, -42 * scale);
  ctx.rotate(pose === 'run' ? -runSwing * 0.06 : pose === 'victory' ? -0.9 : 0.14);
  ctx.fillStyle = '#14213D';
  ctx.beginPath();
  ctx.roundRect(-3.5 * scale, 0, 7 * scale, 18 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = '#C99672';
  ctx.beginPath();
  ctx.arc(0, 19 * scale, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head
  ctx.fillStyle = '#D19E79';
  ctx.beginPath();
  ctx.roundRect(-8.5 * scale, -64 * scale, 17 * scale, 19 * scale, 7 * scale);
  ctx.fill();

  // Beard / stubble contour
  ctx.fillStyle = 'rgba(26, 20, 16, 0.52)';
  ctx.beginPath();
  ctx.arc(0.5 * scale, -49.5 * scale, 7.2 * scale, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.fill();

  // Styled dark hair
  ctx.fillStyle = '#1F1B18';
  ctx.beginPath();
  ctx.moveTo(-9.5 * scale, -57 * scale);
  ctx.quadraticCurveTo(-9.5 * scale, -69 * scale, 0, -68 * scale);
  ctx.quadraticCurveTo(10 * scale, -69 * scale, 9.5 * scale, -57 * scale);
  ctx.lineTo(6.5 * scale, -60 * scale);
  ctx.quadraticCurveTo(0, -63 * scale, -7 * scale, -60 * scale);
  ctx.closePath();
  ctx.fill();

  // Glasses (signature Faisal trait)
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6 * scale;
  ctx.fillStyle = 'rgba(0,229,255,0.2)';
  ctx.beginPath();
  ctx.roundRect(-5.5 * scale, -57.5 * scale, 5.5 * scale, 4.2 * scale, 1 * scale);
  ctx.roundRect(1.5 * scale, -57.5 * scale, 5.5 * scale, 4.2 * scale, 1 * scale);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -55.4 * scale);
  ctx.lineTo(1.5 * scale, -55.4 * scale);
  ctx.stroke();

  // Smile on victory
  if (pose === 'victory') {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.3 * scale;
    ctx.beginPath();
    ctx.arc(1.5 * scale, -50.5 * scale, 3 * scale, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  // Front arm + Neural Gauntlet v2.0
  ctx.save();
  ctx.translate(8 * scale, -42 * scale);
  ctx.rotate(armRaise);
  ctx.fillStyle = '#192949';
  ctx.strokeStyle = '#00E5FF';
  ctx.lineWidth = 1 * scale;
  ctx.beginPath();
  ctx.roundRect(-3.5 * scale, 0, 7.5 * scale, 13 * scale, 3 * scale);
  ctx.fill();
  ctx.stroke();

  // Neural Gauntlet wrist terminal
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(-4.2 * scale, 10.5 * scale, 9 * scale, 8.5 * scale, 2.5 * scale);
  ctx.fill();
  ctx.save();
  ctx.fillStyle = '#00E5FF';
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 8;
  ctx.fillRect(-2.5 * scale, 12.2 * scale, 5.5 * scale, 4.5 * scale);
  ctx.restore();

  // Holographic projection when hacking
  if (pose === 'hack' || pose === 'deploy') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,229,255,0.22)';
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.roundRect(10 * scale, 5 * scale, 18 * scale, 12 * scale, 2 * scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3CC7B5';
    ctx.fillRect(12.5 * scale, 8 * scale, 9 * scale, 1.8 * scale);
    ctx.fillRect(12.5 * scale, 11.5 * scale, 12.5 * scale, 1.8 * scale);
    ctx.restore();
  }
  ctx.restore();

  // Hexagonal Prompt Shield barrier
  if (pose === 'shield') {
    ctx.save();
    const sx = 24 * scale;
    const sy = -33 * scale;
    ctx.strokeStyle = '#00E5FF';
    ctx.fillStyle = 'rgba(0,229,255,0.16)';
    ctx.shadowColor = '#00E5FF';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 6;
      const px = sx + Math.cos(ang) * 19 * scale;
      const py = sy + Math.sin(ang) * 26 * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (shieldLabel) {
      ctx.font = `700 ${Math.max(8, Math.round(8.5 * scale))}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#00E5FF';
      ctx.textAlign = 'center';
      ctx.fillText(shieldLabel, sx, sy - 31 * scale);
    }
    ctx.restore();
  }

  ctx.restore(); // undo facing & breath

  // Companion Drone NEXUS-01 hovering nearby
  if (showDrone) {
    const dx = -facing * 26 * scale + (pose === 'deploy' ? facing * 14 * scale : 0);
    const dy = -58 * scale + (pose === 'victory' ? -8 * scale : 0);
    const mode: DroneMode = droneTarget ? 'beam' : pose === 'hack' ? 'scan' : 'hover';
    drawNexusDrone(
      ctx,
      dx,
      dy,
      scale * 0.85,
      time,
      mode,
      droneTarget ? { x: droneTarget.x - x, y: droneTarget.y - y } : null,
    );
  }

  ctx.restore();
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pantColor: string,
  accentColor: string,
): void {
  ctx.fillStyle = pantColor;
  ctx.beginPath();
  ctx.roundRect(x - 4 * scale, y, 8 * scale, 18 * scale, 3 * scale);
  ctx.fill();
  // Boot
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(x - 4.5 * scale, y + 15 * scale, 11 * scale, 6.5 * scale, 2.5 * scale);
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.fillRect(x - 2 * scale, y + 19.5 * scale, 7 * scale, 1.5 * scale);
}

/** Crisp SVG portrait component for HUD, Command Hub, Loadout, and Victory cards */
export const ArchitectPortrait: React.FC<{
  size?: number;
  mood?: 'focused' | 'happy' | 'alert';
  className?: string;
}> = ({ size = 56, mood = 'focused', className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={`shrink-0 rounded-xl border border-[#00E5FF]/50 bg-[#0A111D] ${className}`}
    aria-label="Faisal Afzal — AI Architect"
  >
    <defs>
      <linearGradient id="nf-jacket-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#14213D" />
        <stop offset="100%" stopColor="#0A111D" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" fill="url(#nf-jacket-bg)" />
    <circle cx="32" cy="30" r="24" fill="none" stroke="rgba(0,229,255,0.18)" strokeDasharray="3 3" />
    {/* Shoulders & jacket */}
    <path d="M10 64 Q14 45 32 45 Q50 45 54 64 Z" fill="#14213D" stroke="#00E5FF" strokeWidth="1.2" />
    <path d="M25 46 L28 64 M39 46 L36 64" stroke="#00E5FF" strokeWidth="1.2" opacity="0.8" />
    {/* Neck & Head */}
    <rect x="27" y="38" width="10" height="9" rx="3" fill="#C48F69" />
    <rect x="20" y="16" width="24" height="26" rx="11" fill="#D4A07B" />
    {/* Beard contour */}
    <path d="M22 33 Q32 44 42 33 Q40 41 32 42 Q24 41 22 33 Z" fill="#2A201B" opacity="0.65" />
    {/* Hair */}
    <path d="M19 26 Q18 11 32 11 Q46 11 45 26 Q40 19 32 19 Q24 19 19 26 Z" fill="#1B1714" />
    {/* Glasses */}
    <rect x="22" y="25" width="9" height="6" rx="1.5" fill="rgba(0,229,255,0.18)" stroke="#0A111D" strokeWidth="1.8" />
    <rect x="33" y="25" width="9" height="6" rx="1.5" fill="rgba(0,229,255,0.18)" stroke="#0A111D" strokeWidth="1.8" />
    <line x1="31" y1="28" x2="33" y2="28" stroke="#0A111D" strokeWidth="1.8" />
    {/* Eyes */}
    <circle cx="26.5" cy="28" r="1.4" fill="#0F172A" />
    <circle cx="37.5" cy="28" r="1.4" fill="#0F172A" />
    {/* Expression */}
    {mood === 'happy' ? (
      <path d="M27 35 Q32 39 37 35" stroke="#FFFFFF" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    ) : mood === 'alert' ? (
      <line x1="28" y1="36" x2="36" y2="36" stroke="#F2A65A" strokeWidth="1.8" strokeLinecap="round" />
    ) : (
      <path d="M28 36 Q32 37.5 36 36" stroke="#3B2B23" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    )}
    {/* Mini NEXUS-01 dot */}
    <circle cx="53" cy="14" r="5" fill="#CBD5E1" stroke="#0A111D" strokeWidth="1" />
    <circle cx="53" cy="14" r="2.6" fill="#00E5FF" />
  </svg>
);
