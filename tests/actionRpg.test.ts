import { describe, expect, it } from 'vitest';
import {
  ACTION_RPG_LEVELS,
  PATCHED_L3_ASYNC_CODE,
  computeHeroCombatStats,
  computeLevelMissionProgress,
  createInitialBossFixState,
  evaluateBossFix,
} from '../shared/actionRpgLevels.js';
import { MCP_VERIFIED_HASH } from '../shared/practicalSimEngine.js';
import { THREAT_ENTITIES } from '../shared/rpgData.js';

describe('Action-RPG Campaign Levels, Upgrades & Boss Shield Verifiers', () => {
  it('defines 5 progressive levels with unique taskIds and ascending boss HP & XP', () => {
    expect(ACTION_RPG_LEVELS).toHaveLength(5);
    const taskIds = new Set(ACTION_RPG_LEVELS.map((l) => l.taskId));
    expect(taskIds.size).toBe(5);

    for (let i = 0; i < ACTION_RPG_LEVELS.length; i++) {
      const lvl = ACTION_RPG_LEVELS[i];
      expect(THREAT_ENTITIES[lvl.bossId]).toBeDefined();
      expect(THREAT_ENTITIES[lvl.minionId]).toBeDefined();
      if (i > 0) {
        expect(lvl.bossHp).toBeGreaterThan(ACTION_RPG_LEVELS[i - 1].bossHp);
        expect(lvl.xpReward).toBeGreaterThan(ACTION_RPG_LEVELS[i - 1].xpReward);
      }
    }
  });

  it('scales hero combat stats with level and token upgrades', () => {
    const base = computeHeroCombatStats(1, { gauntlet: 0, shield: 0, drone: 0, medkit: 0 });
    const higher = computeHeroCombatStats(5, { gauntlet: 2, shield: 2, drone: 2, medkit: 0 });
    expect(higher.maxHp).toBeGreaterThan(base.maxHp);
    expect(higher.pulseDamage).toBeGreaterThan(base.pulseDamage);
    expect(higher.droneDps).toBeGreaterThan(base.droneDps);
    expect(higher.shieldDurationSec).toBeGreaterThan(base.shieldDurationSec);
  });

  it('fails all 5 boss shield checks initially and passes when real practical fixes are applied', () => {
    const init = createInitialBossFixState();
    for (const id of [1, 2, 3, 4, 5] as const) {
      expect(evaluateBossFix(id, init).passed).toBe(false);
    }

    expect(
      evaluateBossFix(1, {
        ...init,
        l1CablePatched: true,
        l1Ip: '10.10.10.42/24',
        l1Gateway: '10.10.10.1',
        l1RanIpAddr: true,
        l1RanPing: true,
      }).passed,
    ).toBe(true);

    expect(
      evaluateBossFix(2, {
        ...init,
        l2RanAuthLog: true,
        l2BlockedAttacker: true,
        l2ClosedPostgres: true,
      }).passed,
    ).toBe(true);

    expect(
      evaluateBossFix(3, {
        ...init,
        l3Code: PATCHED_L3_ASYNC_CODE,
      }).passed,
    ).toBe(true);

    expect(
      evaluateBossFix(4, {
        ...init,
        l4InspectedHeaders: true,
        l4QuarantinedPhish: true,
        l4CitationGuard: true,
        l4PromptGuard: true,
      }).passed,
    ).toBe(true);

    expect(
      evaluateBossFix(5, {
        ...init,
        l5ZeroGrad: true,
        l5SqlParameterized: true,
        l5McpHash: MCP_VERIFIED_HASH,
      }).passed,
    ).toBe(true);
  });

  it('defines 15 unique collectible engineering tools (3/level) & tracks mission steps', () => {
    const allItemIds = new Set<string>();
    for (const lvl of ACTION_RPG_LEVELS) {
      expect(lvl.collectibles).toHaveLength(3);
      expect(lvl.lessonObjective.length).toBeGreaterThan(20);
      expect(lvl.whyItMatters.length).toBeGreaterThan(15);
      expect(lvl.minionLabel.length).toBeGreaterThan(2);
      const idsInLevel = new Set(lvl.collectibles.map((c) => c.id));
      expect(idsInLevel.has(lvl.interactiveRack.requiredItemId)).toBe(true);
      for (const c of lvl.collectibles) {
        allItemIds.add(c.id);
      }
    }
    expect(allItemIds.size).toBe(15);

    const l1 = ACTION_RPG_LEVELS[0];
    const start = computeLevelMissionProgress(l1, {
      collectedIds: [],
      rackRepaired: false,
      shieldBroken: false,
      bossDefeated: false,
    });
    expect(start.completedSteps).toBe(0);
    expect(start.nextStepIndex).toBe(0);

    const mid = computeLevelMissionProgress(l1, {
      collectedIds: [l1.collectibles[0].id],
      rackRepaired: true,
      shieldBroken: false,
      bossDefeated: false,
    });
    expect(mid.completedSteps).toBe(2);
    expect(mid.nextStepIndex).toBe(2);

    const done = computeLevelMissionProgress(l1, {
      collectedIds: l1.collectibles.map((c) => c.id),
      rackRepaired: true,
      shieldBroken: true,
      bossDefeated: true,
    });
    expect(done.completedSteps).toBe(5);
  });
});
