/**
 * Deterministic 2D arcade physics primitives (pure TypeScript — zero DOM deps).
 * Implements mandatory platformer game feel:
 * - Separate ground accel/friction vs air control
 * - Coyote time (80–120 ms after leaving a ledge)
 * - Jump buffering (100–120 ms before landing)
 * - Variable jump height (short tap vs hold)
 * - Solid & one-way AABB platform resolution
 * - Look-ahead camera + 0.6 s enemy attack telegraphing
 */

export interface PlatformRect {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
}

export interface RunnerBody {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coyoteMs: number;
  jumpBufferMs: number;
  facing: 1 | -1;
}

export interface RunnerInput {
  left: boolean;
  right: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  jumpReleased: boolean;
}

export interface PhysicsParams {
  gravity: number;
  groundAccel: number;
  groundFriction: number;
  airAccel: number;
  airDrag: number;
  maxSpeed: number;
  jumpSpeed: number;
  jumpCutMultiplier: number;
  coyoteWindowMs: number;
  jumpBufferWindowMs: number;
}

export const DEFAULT_PLATFORMER_PARAMS: PhysicsParams = {
  gravity: 1620,
  groundAccel: 2150,
  groundFriction: 1950,
  airAccel: 1380,
  airDrag: 320,
  maxSpeed: 290,
  jumpSpeed: 590,
  jumpCutMultiplier: 0.48,
  coyoteWindowMs: 100,
  jumpBufferWindowMs: 110,
};

export interface StepResult {
  jumped: boolean;
  landed: boolean;
}

export function stepPlatformerBody(
  body: RunnerBody,
  input: RunnerInput,
  platforms: PlatformRect[],
  dt: number,
  params: PhysicsParams = DEFAULT_PLATFORMER_PARAMS,
): StepResult {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const dtMs = safeDt * 1000;
  const wasOnGround = body.onGround;

  // Refresh coyote & jump-buffer timers
  if (body.onGround) {
    body.coyoteMs = params.coyoteWindowMs;
  } else {
    body.coyoteMs = Math.max(0, body.coyoteMs - dtMs);
  }

  if (input.jumpPressed) {
    body.jumpBufferMs = params.jumpBufferWindowMs;
  } else {
    body.jumpBufferMs = Math.max(0, body.jumpBufferMs - dtMs);
  }

  // Horizontal movement — distinct ground vs air feel
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = body.onGround ? params.groundAccel : params.airAccel;
  const drag = body.onGround ? params.groundFriction : params.airDrag;

  if (moveDir !== 0) {
    body.vx += moveDir * accel * safeDt;
    body.facing = moveDir > 0 ? 1 : -1;
  } else {
    if (Math.abs(body.vx) <= drag * safeDt) {
      body.vx = 0;
    } else {
      body.vx -= Math.sign(body.vx) * drag * safeDt;
    }
  }
  body.vx = Math.max(-params.maxSpeed, Math.min(params.maxSpeed, body.vx));

  // Execute buffered or coyote jump
  let jumped = false;
  if (body.jumpBufferMs > 0 && body.coyoteMs > 0) {
    body.vy = -params.jumpSpeed;
    body.onGround = false;
    body.coyoteMs = 0;
    body.jumpBufferMs = 0;
    jumped = true;
  }

  // Variable jump height (short hop on early release)
  if (input.jumpReleased && body.vy < -120) {
    body.vy *= params.jumpCutMultiplier;
  }

  // Apply gravity
  body.vy = Math.min(980, body.vy + params.gravity * safeDt);

  // Horizontal integration + solid wall collision
  body.x += body.vx * safeDt;
  for (const p of platforms) {
    if (p.oneWay) continue;
    if (overlaps(body.x, body.y, body.w, body.h, p.x, p.y, p.w, p.h)) {
      if (body.vx > 0) {
        body.x = p.x - body.w;
        body.vx = 0;
      } else if (body.vx < 0) {
        body.x = p.x + p.w;
        body.vx = 0;
      }
    }
  }

  // Vertical integration + solid/one-way collision
  const prevBottom = body.y + body.h;
  body.y += body.vy * safeDt;
  body.onGround = false;

  for (const p of platforms) {
    if (!overlaps(body.x, body.y, body.w, body.h, p.x, p.y, p.w, p.h)) continue;
    if (p.oneWay) {
      // Land on top only while falling from above the surface
      if (body.vy >= 0 && prevBottom <= p.y + 8) {
        body.y = p.y - body.h;
        body.vy = 0;
        body.onGround = true;
      }
    } else if (body.vy >= 0 && prevBottom <= p.y + 16) {
      body.y = p.y - body.h;
      body.vy = 0;
      body.onGround = true;
    } else if (body.vy < 0 && body.y >= p.y + p.h - 16) {
      body.y = p.y + p.h;
      body.vy = 0;
    }
  }

  return { jumped, landed: !wasOnGround && body.onGround };
}

export function overlaps(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function updateLookAheadCamera(
  camX: number,
  bodyX: number,
  facing: 1 | -1,
  viewW: number,
  levelW: number,
  dt: number,
): number {
  const lead = facing * Math.min(110, viewW * 0.14);
  const desired = bodyX + lead - viewW * 0.42;
  const clamped = Math.max(0, Math.min(Math.max(0, levelW - viewW), desired));
  const smooth = 1 - Math.exp(-7 * Math.min(dt, 0.1));
  return camX + (clamped - camX) * smooth;
}

export type EnemyTelegraphState = 'patrol' | 'telegraph' | 'attack';

export function tickEnemyTelegraph(
  timer: number,
  dt: number,
  cooldownSec = 2.4,
  telegraphSec = 0.6,
  attackSec = 0.45,
): { state: EnemyTelegraphState; timer: number } {
  const cycle = cooldownSec + telegraphSec + attackSec;
  const next = (timer + Math.max(0, dt)) % cycle;
  if (next < cooldownSec) return { state: 'patrol', timer: next };
  if (next < cooldownSec + telegraphSec) return { state: 'telegraph', timer: next };
  return { state: 'attack', timer: next };
}
