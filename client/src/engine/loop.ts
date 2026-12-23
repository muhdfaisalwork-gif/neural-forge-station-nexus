/**
 * Deterministic core simulation primitives:
 * - SplitMix64 PRNG (BigInt-free 32-bit safe deterministic PRNG for fast mobile JS)
 * - Glenn Fiedler Fixed-Timestep Accumulator Loop (dt = 1/60s, max frame clamp = 0.25s)
 * - Trauma-based Screen Shake (decaying quadratic shake)
 * - Real-time Hit-Stop controller
 * - Fixed-capacity Object-Pooled Particle System (zero GC spikes)
 */

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.25;

export class SeededRng {
  private state: number;

  constructor(seed = 0x9e3779b9) {
    this.state = seed >>> 0;
  }

  public next(): number {
    // Mulberry32 — fast, deterministic, cross-browser 32-bit PRNG
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

export class FixedTimestepLoop {
  private accumulator = 0;
  private rafId: number | null = null;
  private lastTime = 0;
  private running = false;

  constructor(
    private readonly onStep: (dt: number) => void,
    private readonly onRender: (alpha: number) => void,
    private readonly fixedDt = FIXED_DT,
    private readonly maxDt = MAX_FRAME_DT,
  ) {}

  /** Pure headless advance helper (used in deterministic tests & replays). */
  public advance(rawDtSeconds: number): number {
    const clamped = Math.min(Math.max(0, rawDtSeconds), this.maxDt);
    this.accumulator += clamped;
    let steps = 0;
    while (this.accumulator >= this.fixedDt) {
      this.onStep(this.fixedDt);
      this.accumulator -= this.fixedDt;
      steps++;
    }
    return steps;
  }

  public getAlpha(): number {
    return this.accumulator / this.fixedDt;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      this.advance(dt);
      this.onRender(this.getAlpha());
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.accumulator = 0;
  }
}

export class TraumaShake {
  private trauma = 0;
  private readonly rng = new SeededRng(0x1337c0de);

  public add(amount: number): void {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  public update(dt: number, decayPerSec = 2.6): void {
    this.trauma = Math.max(0, this.trauma - decayPerSec * dt);
  }

  public getOffset(maxPx = 10, disabled = false): { x: number; y: number } {
    if (disabled || this.trauma <= 0.001) return { x: 0, y: 0 };
    const mag = this.trauma * this.trauma * maxPx;
    return {
      x: this.rng.range(-1, 1) * mag,
      y: this.rng.range(-1, 1) * mag,
    };
  }

  public getValue(): number {
    return this.trauma;
  }
}

export class HitStop {
  private remaining = 0;

  public trigger(durationSec: number): void {
    this.remaining = Math.max(this.remaining, Math.min(0.18, durationSec));
  }

  public consume(dt: number): boolean {
    if (this.remaining <= 0) return false;
    this.remaining = Math.max(0, this.remaining - dt);
    return true;
  }
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export class ParticlePool {
  public readonly items: Particle[];
  private cursor = 0;

  constructor(public readonly capacity = 160) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#F2A65A',
    }));
  }

  public burst(x: number, y: number, count: number, color: string, speed = 120): void {
    const n = Math.min(count, this.capacity);
    for (let i = 0; i < n; i++) {
      const p = this.items[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
      const angle = (Math.PI * 2 * i) / Math.max(1, n) + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.life = 0.55 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.size = 2 + Math.random() * 2.5;
      p.color = color;
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.capacity; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
  }

  public activeCount(): number {
    let c = 0;
    for (let i = 0; i < this.capacity; i++) if (this.items[i].active) c++;
    return c;
  }

  public clear(): void {
    for (let i = 0; i < this.capacity; i++) this.items[i].active = false;
  }
}

export class CommandHistory<T> {
  private past: T[] = [];
  private future: T[] = [];

  constructor(private readonly maxEntries = 40) {}

  public push(snapshot: T): void {
    this.past.push(snapshot);
    if (this.past.length > this.maxEntries) this.past.shift();
    this.future = [];
  }

  public undo(current: T): T | null {
    if (this.past.length === 0) return null;
    this.future.push(current);
    return this.past.pop() ?? null;
  }

  public redo(current: T): T | null {
    if (this.future.length === 0) return null;
    this.past.push(current);
    return this.future.pop() ?? null;
  }
}
