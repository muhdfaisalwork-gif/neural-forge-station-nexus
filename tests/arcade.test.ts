import { describe, expect, it } from 'vitest';
import {
  ARCADE_CABINETS,
  ARCADE_FIELD_NOTES,
  ARCADE_POWERUP_QUESTIONS,
  CAREER_TIERS,
  CYBER_ACTS,
  calcSubnetInfo,
  calcTokenCost,
  calcVramEstimate,
  computeCareerTier,
  getCabinetQuestions,
  isPlausibleArcadeScore,
} from '../shared/arcadeData.js';
import {
  DEFAULT_PLATFORMER_PARAMS,
  stepPlatformerBody,
  tickEnemyTelegraph,
  type PlatformRect,
  type RunnerBody,
} from '../client/src/arcade/platformerPhysics.js';

describe('Arcade Data, Career Ladder & Cyber Citadel', () => {
  it('defines 4 arcade cabinets and 12 power-up questions', () => {
    expect(ARCADE_CABINETS).toHaveLength(4);
    expect(ARCADE_POWERUP_QUESTIONS.length).toBeGreaterThanOrEqual(12);
    for (const q of ARCADE_POWERUP_QUESTIONS) {
      expect(q.options).toHaveLength(3);
      expect([0, 1, 2]).toContain(q.correctIndex);
    }
  });

  it('includes learning objectives, legend items, cabinet quizzes, and field notes for all 4 cabinets', () => {
    for (const cab of ARCADE_CABINETS) {
      expect(cab.learningObjectives.length).toBeGreaterThanOrEqual(3);
      expect(cab.legendItems.length).toBeGreaterThanOrEqual(4);
      const questions = getCabinetQuestions(cab.id);
      expect(questions.length).toBeGreaterThanOrEqual(3);
    }
    const noteKeys = Object.keys(ARCADE_FIELD_NOTES);
    expect(noteKeys.length).toBeGreaterThanOrEqual(12);
    for (const note of Object.values(ARCADE_FIELD_NOTES)) {
      expect(note.title.trim().length).toBeGreaterThan(0);
      expect(note.note.trim().length).toBeGreaterThan(10);
    }
  });

  it('defines 4 clean-room Cyber Citadel acts with 3 scenarios each', () => {
    expect(CYBER_ACTS).toHaveLength(4);
    for (const act of CYBER_ACTS) {
      expect(act.scenarios).toHaveLength(3);
      expect(act.cvHardening.length).toBeGreaterThan(10);
    }
  });

  it('maps XP cleanly across all 5 Career Ladder tiers', () => {
    expect(CAREER_TIERS).toHaveLength(5);
    expect(computeCareerTier(0).tier).toBe(1);
    expect(computeCareerTier(3000).tier).toBe(2);
    expect(computeCareerTier(7000).tier).toBe(3);
    expect(computeCareerTier(12000).tier).toBe(4);
    expect(computeCareerTier(20000).tier).toBe(5);
  });

  it('validates arcade score plausibility caps', () => {
    expect(isPlausibleArcadeScore('super-architect-bros', 2500, 12).ok).toBe(true);
    expect(isPlausibleArcadeScore('super-architect-bros', -5, 10).ok).toBe(false);
    expect(isPlausibleArcadeScore('super-architect-bros', 999999, 5).ok).toBe(false);
    expect(isPlausibleArcadeScore('sandbox-bros', 40000, 1).ok).toBe(false);
  });
});

describe('Architect Pocket Toolkit Math', () => {
  it('computes IPv4 /24, /31, /32 subnets and rejects invalid CIDR', () => {
    const s24 = calcSubnetInfo('192.168.18.47/24');
    expect(s24.valid).toBe(true);
    expect(s24.network).toBe('192.168.18.0');
    expect(s24.broadcast).toBe('192.168.18.255');
    expect(s24.mask).toBe('255.255.255.0');
    expect(s24.usableHosts).toBe(254);

    expect(calcSubnetInfo('10.0.0.1/32').usableHosts).toBe(1);
    expect(calcSubnetInfo('10.0.0.0/31').usableHosts).toBe(2);
    expect(calcSubnetInfo('bad-input').valid).toBe(false);
  });

  it('estimates VRAM fit for FP16 vs Q4_K_M quantization', () => {
    const fp16 = calcVramEstimate({ paramsBillions: 14, quant: 'FP16', contextLength: 8192, batchSize: 4 });
    const q4 = calcVramEstimate({ paramsBillions: 14, quant: 'Q4_K_M', contextLength: 8192, batchSize: 4 });
    expect(fp16.totalGb).toBeGreaterThan(24);
    expect(fp16.fits24Gb).toBe(false);
    expect(q4.totalGb).toBeLessThan(fp16.totalGb);
    expect(q4.fits16Gb).toBe(true);
  });

  it('calculates token costs and prompt cache savings', () => {
    const noCache = calcTokenCost({ inputTokensPerReq: 2000, outputTokensPerReq: 500, requestsPerDay: 1000, cacheHitPct: 0, inputPer1M: 3, outputPer1M: 15 });
    const cached = calcTokenCost({ inputTokensPerReq: 2000, outputTokensPerReq: 500, requestsPerDay: 1000, cacheHitPct: 80, inputPer1M: 3, outputPer1M: 15 });
    expect(cached.monthlyCostUsd).toBeLessThan(noCache.monthlyCostUsd);
    expect(cached.cacheSavingsPct).toBeGreaterThan(20);
  });
});

describe('Platformer Game-Feel Physics', () => {
  const ground: PlatformRect[] = [{ x: 0, y: 200, w: 500, h: 40 }];

  const makeBody = (overrides: Partial<RunnerBody> = {}): RunnerBody => ({
    x: 100,
    y: 148,
    w: 28,
    h: 52,
    vx: 0,
    vy: 0,
    onGround: false,
    coyoteMs: 0,
    jumpBufferMs: 0,
    facing: 1,
    ...overrides,
  });

  it('allows coyote-time jump within window and blocks after expiry', () => {
    const b1 = makeBody({ onGround: false, coyoteMs: 100 });
    const r1 = stepPlatformerBody(
      b1,
      { left: false, right: false, jumpPressed: true, jumpHeld: true, jumpReleased: false },
      ground,
      0.016,
    );
    expect(r1.jumped).toBe(true);
    expect(b1.vy).toBeLessThan(0);

    const b2 = makeBody({ onGround: false, coyoteMs: 10 });
    const r2 = stepPlatformerBody(
      b2,
      { left: false, right: false, jumpPressed: true, jumpHeld: true, jumpReleased: false },
      ground,
      0.02,
    );
    expect(r2.jumped).toBe(false);
  });

  it('buffers a jump pressed slightly before landing and executes on touch', () => {
    const b = makeBody({ y: 146, vy: 120, onGround: false, jumpBufferMs: 100 });
    stepPlatformerBody(
      b,
      { left: false, right: false, jumpPressed: false, jumpHeld: true, jumpReleased: false },
      ground,
      0.02,
    );
    expect(b.onGround).toBe(true);
    expect(b.jumpBufferMs).toBeGreaterThan(0);

    const r2 = stepPlatformerBody(
      b,
      { left: false, right: false, jumpPressed: false, jumpHeld: true, jumpReleased: false },
      ground,
      0.016,
    );
    expect(r2.jumped).toBe(true);
  });

  it('cuts upward velocity on early jump release (variable jump height)', () => {
    const b = makeBody({ onGround: true, vy: -420 });
    stepPlatformerBody(
      b,
      { left: false, right: false, jumpPressed: false, jumpHeld: false, jumpReleased: true },
      ground,
      0.016,
      DEFAULT_PLATFORMER_PARAMS,
    );
    expect(b.vy).toBeGreaterThan(-420 * 0.65);
  });

  it('cycles enemy patrol -> 0.6s telegraph -> attack cleanly', () => {
    expect(tickEnemyTelegraph(0.5, 0.1, 2.0, 0.6, 0.4).state).toBe('patrol');
    expect(tickEnemyTelegraph(2.1, 0.1, 2.0, 0.6, 0.4).state).toBe('telegraph');
    expect(tickEnemyTelegraph(2.7, 0.1, 2.0, 0.6, 0.4).state).toBe('attack');
  });
});
