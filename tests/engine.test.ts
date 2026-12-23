import { describe, it, expect } from 'vitest';
import {
  FIXED_DT,
  FixedTimestepLoop,
  HitStop,
  ParticlePool,
  SeededRng,
  TraumaShake,
  CommandHistory,
} from '../client/src/engine/loop.js';

describe('Core deterministic simulation primitives', () => {
  it('SeededRng produces repeatable sequences', () => {
    const a = new SeededRng(42);
    const b = new SeededRng(42);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('FixedTimestepLoop clamps huge frame delta to avoid spiral of death', () => {
    let steps = 0;
    const loop = new FixedTimestepLoop(
      () => steps++,
      () => {},
      FIXED_DT,
      0.25,
    );
    const executed = loop.advance(5.0);
    expect(executed).toBe(15); // 0.25 / (1/60) = 15
    expect(steps).toBe(15);
  });

  it('TraumaShake respects accessibility disable flag and decays', () => {
    const shake = new TraumaShake();
    shake.add(0.9);
    expect(shake.getOffset(10, true)).toEqual({ x: 0, y: 0 });
    const live = shake.getOffset(10, false);
    expect(Math.abs(live.x)).toBeLessThanOrEqual(10);
    shake.update(1.0);
    expect(shake.getValue()).toBe(0);
  });

  it('HitStop pauses simulation briefly and clears', () => {
    const hs = new HitStop();
    hs.trigger(0.06);
    expect(hs.consume(0.03)).toBe(true);
    expect(hs.consume(0.04)).toBe(true);
    expect(hs.consume(0.01)).toBe(false);
  });

  it('ParticlePool enforces fixed capacity without unbounded growth', () => {
    const pool = new ParticlePool(32);
    pool.burst(100, 100, 100, '#F2A65A', 90);
    expect(pool.items.length).toBe(32);
    expect(pool.activeCount()).toBe(32);
    pool.update(2.0);
    expect(pool.activeCount()).toBe(0);
  });

  it('CommandHistory supports undo/redo cleanly', () => {
    const hist = new CommandHistory<number>(5);
    hist.push(1);
    hist.push(2);
    expect(hist.undo(3)).toBe(2);
    expect(hist.undo(2)).toBe(1);
    expect(hist.undo(1)).toBeNull();
    expect(hist.redo(1)).toBe(2);
  });
});
