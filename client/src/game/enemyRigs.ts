import type { ThreatEntityId } from '@shared/rpgData';

export interface DrawThreatOpts {
  id: ThreatEntityId;
  x: number;
  y: number;
  scale?: number;
  time?: number;
  hpRatio?: number;
  hitFlash?: number;
  defeated?: boolean;
  label?: string;
}

/**
 * Animated procedural 2D Canvas rigs for all 5 Threat Entities from the Enemy Reference Guide.
 */
export function drawThreatEntity(ctx: CanvasRenderingContext2D, opts: DrawThreatOpts): void {
  const { id, x, y, scale = 1, time = 0, hpRatio = 1, hitFlash = 0, defeated = false, label } = opts;

  ctx.save();
  ctx.translate(x, y);
  if (defeated) {
    ctx.globalAlpha = 0.25;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 6 * scale, 28 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(time * 3.1) * 4 * scale;
  ctx.save();
  ctx.translate(0, bob);

  if (hitFlash > 0.01) {
    ctx.filter = `brightness(${1 + hitFlash * 1.4})`;
  }

  switch (id) {
    case 'prompt-injection-wyrm':
      drawWyrm(ctx, scale, time);
      break;
    case 'rogue-agent-loop':
      drawRogueLoop(ctx, scale, time);
      break;
    case 'indirect-poisoning-parasite':
      drawParasite(ctx, scale, time);
      break;
    case 'memory-leak-glitch':
      drawMemoryGlitch(ctx, scale, time);
      break;
    case 'backprop-leviathan':
      drawLeviathan(ctx, scale, time);
      break;
  }
  ctx.restore();

  // Floating HP bar
  const barW = 68 * scale;
  const barH = 6 * scale;
  const barY = (id === 'backprop-leviathan' ? -84 : -68) * scale;
  ctx.fillStyle = 'rgba(10,17,29,0.88)';
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-barW / 2, barY, barW, barH, 3);
  ctx.fill();
  ctx.stroke();

  const ratio = Math.max(0, Math.min(1, hpRatio));
  ctx.fillStyle = ratio > 0.5 ? '#DC2626' : ratio > 0.2 ? '#F2A65A' : '#3CC7B5';
  if (ratio > 0) {
    ctx.beginPath();
    ctx.roundRect(-barW / 2 + 1, barY + 1, Math.max(4, (barW - 2) * ratio), barH - 2, 2);
    ctx.fill();
  }

  if (label) {
    ctx.font = `700 ${Math.max(9, Math.round(9.5 * scale))}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#EAE4D7';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, barY - 5);
  }

  ctx.restore();
}

function drawWyrm(ctx: CanvasRenderingContext2D, s: number, t: number): void {
  // Coiled serpent body
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#DC2626';
  ctx.shadowColor = '#DC2626';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 13 * s;
  ctx.beginPath();
  ctx.moveTo(22 * s, -4 * s);
  ctx.bezierCurveTo(32 * s, -22 * s, -26 * s, -12 * s, -12 * s, -30 * s + Math.sin(t * 4) * 3 * s);
  ctx.bezierCurveTo(0, -48 * s, -24 * s, -46 * s, -14 * s, -54 * s);
  ctx.stroke();

  ctx.strokeStyle = '#F2A65A';
  ctx.lineWidth = 2.5 * s;
  ctx.setLineDash([4 * s, 5 * s]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Dragon-serpent head
  ctx.fillStyle = '#7F1D1D';
  ctx.strokeStyle = '#F2A65A';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.ellipse(-16 * s, -52 * s, 14 * s, 9 * s, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing eye + jaw flame
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(-20 * s, -54 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRogueLoop(ctx: CanvasRenderingContext2D, s: number, t: number): void {
  // 4 spinning drone rotors
  const offsets = [
    [-22, -44],
    [22, -44],
    [-22, -20],
    [22, -20],
  ];
  ctx.strokeStyle = '#F2A65A';
  ctx.lineWidth = 2 * s;
  for (const [ox, oy] of offsets) {
    ctx.beginPath();
    ctx.moveTo(0, -32 * s);
    ctx.lineTo(ox * s, oy * s);
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(ox * s, oy * s, 10 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,229,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(ox * s, oy * s, 7 * s * Math.abs(Math.cos(t * 14 + ox)), 2.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#F2A65A';
  }
  // Core ring
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 2.6 * s;
  ctx.shadowColor = '#DC2626';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(0, -32 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 ${Math.max(7, Math.round(7.5 * s))}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#F2A65A';
  ctx.textAlign = 'center';
  ctx.fillText('while(1)', 0, -29.5 * s);
  ctx.restore();
}

function drawParasite(ctx: CanvasRenderingContext2D, s: number, t: number): void {
  // Spider legs
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.2 * s;
  for (let i = -1; i <= 1; i += 0.66) {
    const wig = Math.sin(t * 7 + i * 3) * 3 * s;
    ctx.beginPath();
    ctx.moveTo(i * 10 * s, -22 * s);
    ctx.lineTo(i * 22 * s, -30 * s + wig);
    ctx.lineTo(i * 26 * s, -8 * s);
    ctx.stroke();
  }
  // Syringe spines
  ctx.strokeStyle = '#3CC7B5';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(-10 * s, -42 * s);
  ctx.lineTo(-18 * s, -58 * s);
  ctx.moveTo(10 * s, -42 * s);
  ctx.lineTo(18 * s, -58 * s);
  ctx.stroke();
  // Toxic purple core
  ctx.save();
  ctx.fillStyle = '#9333EA';
  ctx.shadowColor = '#A855F7';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(0, -28 * s, 17 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E9D5FF';
  ctx.beginPath();
  ctx.arc(-5 * s, -31 * s, 3 * s, 0, Math.PI * 2);
  ctx.arc(5 * s, -31 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMemoryGlitch(ctx: CanvasRenderingContext2D, s: number, t: number): void {
  // Floating fragmented shards
  ctx.save();
  const jitter = Math.sin(t * 17) * 2 * s;
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i + t * 0.9;
    const dist = (22 + Math.sin(t * 4 + i) * 4) * s;
    const sx = Math.cos(ang) * dist + jitter * 0.5;
    const sy = -32 * s + Math.sin(ang) * dist * 0.72;
    ctx.fillStyle = i % 2 === 0 ? '#00E5FF' : '#9333EA';
    ctx.fillRect(sx - 4 * s, sy - 4 * s, 8 * s, 8 * s);
  }
  // Central crystal
  ctx.fillStyle = '#A855F7';
  ctx.strokeStyle = '#E9D5FF';
  ctx.shadowColor = '#9333EA';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, -56 * s);
  ctx.lineTo(15 * s, -32 * s);
  ctx.lineTo(0, -10 * s);
  ctx.lineTo(-15 * s, -32 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 ${Math.max(7, Math.round(7.5 * s))}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#E0FAFF';
  ctx.textAlign = 'center';
  ctx.fillText('OOM', 0, -29.5 * s);
  ctx.restore();
}

function drawLeviathan(ctx: CanvasRenderingContext2D, s: number, t: number): void {
  // Armored tail + dorsal spines
  ctx.save();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 10 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14 * s, -28 * s);
  ctx.quadraticCurveTo(36 * s, -16 * s, 44 * s, -36 * s + Math.sin(t * 3) * 5 * s);
  ctx.stroke();

  // Body armor
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#9333EA';
  ctx.lineWidth = 2.2 * s;
  ctx.shadowColor = '#9333EA';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.ellipse(0, -34 * s, 26 * s, 20 * s, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing skip-connection spines
  ctx.fillStyle = '#D946EF';
  for (const sx of [-12, -2, 8, 18]) {
    ctx.beginPath();
    ctx.moveTo(sx * s, -50 * s);
    ctx.lineTo((sx - 4) * s, -66 * s);
    ctx.lineTo((sx + 5) * s, -48 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.ellipse(-26 * s, -48 * s, 16 * s, 11 * s, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fierce eye & core
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(-31 * s, -51 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#00E5FF';
  ctx.beginPath();
  ctx.arc(-2 * s, -32 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
