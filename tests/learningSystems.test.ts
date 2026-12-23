import { describe, it, expect } from 'vitest';
import { computeNextFsrsState } from '../client/src/components/PagerDrillView.js';
import { beatsTarget, getBucketIndex } from '../client/src/components/ParetoChart.js';
import type { FsrsCardState, ParetoAxis } from '../shared/types.js';

describe('Learning systems (FSRS + Pareto)', () => {
  it('computes valid next FSRS schedule for Good vs Again', () => {
    const base: FsrsCardState = {
      id: 'c1',
      worldId: 1,
      title: 'Test',
      prompt: 'Prompt',
      answer: 'Ans',
      options: ['A', 'B'],
      correctIndex: 0,
      explanation: 'Exp',
      due: new Date().toISOString(),
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      state: 0,
      lastReview: null,
    };
    const good = computeNextFsrsState(base, 'good');
    const easy = computeNextFsrsState(base, 'easy');
    expect(good.reps).toBe(1);
    expect(good.stability).toBeGreaterThan(0);
    expect(new Date(easy.due).getTime()).toBeGreaterThanOrEqual(new Date(good.due).getTime());
  });

  it('Pareto bucket clamping and target direction work accurately', () => {
    const lowerAxis: ParetoAxis = {
      key: 'x', label: 'Latency', unit: 'ms', direction: 'lower', target: 40,
      bins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], min: 0, max: 100,
    };
    expect(getBucketIndex(lowerAxis, -10)).toBe(0);
    expect(getBucketIndex(lowerAxis, 500)).toBe(9);
    expect(beatsTarget(lowerAxis, 30)).toBe(true);
    expect(beatsTarget(lowerAxis, 55)).toBe(false);

    const higherAxis: ParetoAxis = { ...lowerAxis, direction: 'higher', target: 80 };
    expect(beatsTarget(higherAxis, 85)).toBe(true);
    expect(beatsTarget(higherAxis, 40)).toBe(false);
  });
});
