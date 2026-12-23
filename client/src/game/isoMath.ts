/**
 * Shared 2D isometric math, depth sorting, collision clamping, and camera follow rig.
 * Pure TypeScript so it can be unit-tested in Node without DOM dependencies.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface IsoConfig {
  tileW: number;
  tileH: number;
  originX: number;
  originY: number;
}

export interface BoundsRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function gridToIso(gx: number, gy: number, cfg: IsoConfig): Vec2 {
  return {
    x: cfg.originX + (gx - gy) * (cfg.tileW * 0.5),
    y: cfg.originY + (gx + gy) * (cfg.tileH * 0.5),
  };
}

export function isoToGrid(sx: number, sy: number, cfg: IsoConfig): Vec2 {
  const dx = sx - cfg.originX;
  const dy = sy - cfg.originY;
  const halfW = cfg.tileW * 0.5;
  const halfH = cfg.tileH * 0.5;
  return {
    x: (dx / halfW + dy / halfH) * 0.5,
    y: (dy / halfH - dx / halfW) * 0.5,
  };
}

export function clampToBounds(pos: Vec2, bounds: BoundsRect, padding = 0): Vec2 {
  return {
    x: Math.max(bounds.minX + padding, Math.min(bounds.maxX - padding, pos.x)),
    y: Math.max(bounds.minY + padding, Math.min(bounds.maxY - padding, pos.y)),
  };
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len < 1e-6) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

export class CameraRig {
  public x = 0;
  public y = 0;
  public trauma = 0;
  private time = 0;

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  public snapTo(targetX: number, targetY: number): void {
    this.x = targetX;
    this.y = targetY;
  }

  public update(targetX: number, targetY: number, dt: number, disableShake = false): { offsetX: number; offsetY: number } {
    const smooth = 1 - Math.exp(-8.5 * Math.min(dt, 0.1));
    this.x = lerp(this.x, targetX, smooth);
    this.y = lerp(this.y, targetY, smooth);
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 2.4);

    if (disableShake || this.trauma <= 0.001) {
      return { offsetX: 0, offsetY: 0 };
    }
    const mag = this.trauma * this.trauma * 9;
    return {
      offsetX: Math.sin(this.time * 47) * mag,
      offsetY: Math.cos(this.time * 53) * mag * 0.7,
    };
  }
}

export function drawIsoTile(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  cfg: IsoConfig,
  fill: string,
  stroke = 'rgba(0,229,255,0.14)',
  height = 0,
  sideLeft = '#121926',
  sideRight = '#0D131F',
): void {
  const top = gridToIso(gx, gy, cfg);
  const hw = cfg.tileW * 0.5;
  const hh = cfg.tileH * 0.5;

  if (height > 0) {
    // Left face
    ctx.beginPath();
    ctx.moveTo(top.x - hw, top.y + hh);
    ctx.lineTo(top.x, top.y + cfg.tileH);
    ctx.lineTo(top.x, top.y + cfg.tileH + height);
    ctx.lineTo(top.x - hw, top.y + hh + height);
    ctx.closePath();
    ctx.fillStyle = sideLeft;
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(top.x + hw, top.y + hh);
    ctx.lineTo(top.x, top.y + cfg.tileH);
    ctx.lineTo(top.x, top.y + cfg.tileH + height);
    ctx.lineTo(top.x + hw, top.y + hh + height);
    ctx.closePath();
    ctx.fillStyle = sideRight;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + hw, top.y + hh);
  ctx.lineTo(top.x, top.y + cfg.tileH);
  ctx.lineTo(top.x - hw, top.y + hh);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}
