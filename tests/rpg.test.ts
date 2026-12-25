import { describe, expect, it } from 'vitest';
import { MISSION_LIST } from '../shared/missions.js';
import {
  ARCHITECT_GEAR,
  ARTIFACT_INVENTORY,
  COMMAND_HUB_BRIEFINGS,
  ISLAND_BRIDGES,
  SKILL_BRANCHES,
  SKILL_TREE_NODES,
  THREAT_ENTITIES,
  WORLD_ISLANDS,
  computeArchitectStats,
  getMissionEnemy,
  rankForScore,
} from '../shared/rpgData.js';
import { clampToBounds, distance, gridToIso, isoToGrid, type IsoConfig } from '../client/src/game/isoMath.js';

describe('RPG Data & Progression Integrity', () => {
  it('defines all 6 isometric world islands with valid bridges', () => {
    expect(WORLD_ISLANDS).toHaveLength(6);
    const ids = new Set(WORLD_ISLANDS.map((w) => w.worldId));
    expect(ids.size).toBe(6);
    for (const [a, b] of ISLAND_BRIDGES) {
      expect(ids.has(a)).toBe(true);
      expect(ids.has(b)).toBe(true);
    }
  });

  it('maps every one of the 19 missions to a Threat Entity and an Artifact', () => {
    expect(MISSION_LIST).toHaveLength(19);
    const artifactByMission = new Map(ARTIFACT_INVENTORY.map((a) => [a.missionId, a]));
    expect(artifactByMission.size).toBe(19);
    for (const m of MISSION_LIST) {
      const enemy = getMissionEnemy(m.id);
      expect(THREAT_ENTITIES[enemy.id]).toBeDefined();
      expect(artifactByMission.get(m.id)).toBeDefined();
    }
  });

  it('keeps the 7 visual gear slots and 5 skill tree branches complete', () => {
    expect(ARCHITECT_GEAR).toHaveLength(7);
    expect(SKILL_BRANCHES).toHaveLength(5);
  });

  it('ensures the Knowledge Matrix Skill Tree DAG is strictly acyclic', () => {
    const nodeMap = new Map(SKILL_TREE_NODES.map((n) => [n.id, n]));
    const visiting = new Set<string>();
    const visited = new Set<string>();

    const dfs = (id: string) => {
      if (visiting.has(id)) throw new Error(`Cycle detected at ${id}`);
      if (visited.has(id)) return;
      visiting.add(id);
      const node = nodeMap.get(id);
      expect(node).toBeDefined();
      for (const pre of node!.prereqs) {
        expect(nodeMap.has(pre)).toBe(true);
        dfs(pre);
      }
      visiting.delete(id);
      visited.add(id);
    };

    for (const n of SKILL_TREE_NODES) dfs(n.id);
    expect(visited.size).toBe(SKILL_TREE_NODES.length);
  });

  it('provides 4-choice Command Hub briefings for all 6 worlds', () => {
    const missionSet = new Set(MISSION_LIST.map((m) => m.id));
    for (const wId of [1, 2, 3, 4, 5, 6] as const) {
      const b = COMMAND_HUB_BRIEFINGS[wId];
      expect(b).toBeDefined();
      expect(b.choices).toHaveLength(4);
      for (const c of b.choices) {
        expect(missionSet.has(c.recommendedMissionId)).toBe(true);
      }
    }
  });

  it('computes deterministic Architect stats and S/A/B/C ranks', () => {
    expect(rankForScore(95, true)).toBe('S');
    expect(rankForScore(84, true)).toBe('A');
    expect(rankForScore(72, true)).toBe('B');
    expect(rankForScore(99, false)).toBe('C');

    const base = computeArchitectStats({}, 0);
    expect(base.level).toBeGreaterThanOrEqual(1);
    expect(base.clearedCount).toBe(0);

    const progressed = computeArchitectStats(
      {
        '1.1': { missionId: '1.1', status: 'mastered', bestScore: 98, bestMetrics: null, attempts: 1, lastClearedAt: null, hintsUsed: 0 },
        '1.4': { missionId: '1.4', status: 'cleared', bestScore: 90, bestMetrics: null, attempts: 2, lastClearedAt: null, hintsUsed: 0 },
      },
      2,
    );
    expect(progressed.xp).toBeGreaterThan(base.xp);
    expect(progressed.tokens).toBeGreaterThan(base.tokens);
    expect(progressed.clearedCount).toBe(2);
    expect(progressed.completionPct).toBe(Math.round((2 / 19) * 100));

    const withPractical = computeArchitectStats({}, 0, [{ xpEarned: 950, tokensEarned: 300 }]);
    expect(withPractical.xp).toBeGreaterThan(base.xp);
    expect(withPractical.tokens).toBeGreaterThan(base.tokens);
    expect(withPractical.level).toBeGreaterThan(base.level);
  });
});

describe('Isometric Projection Math', () => {
  const cfg: IsoConfig = { tileW: 64, tileH: 32, originX: 300, originY: 120 };

  it('round-trips gridToIso -> isoToGrid accurately', () => {
    for (const [gx, gy] of [
      [0, 0],
      [3.5, 2.25],
      [8, 6],
      [1.2, 5.7],
    ]) {
      const screen = gridToIso(gx, gy, cfg);
      const back = isoToGrid(screen.x, screen.y, cfg);
      expect(back.x).toBeCloseTo(gx, 6);
      expect(back.y).toBeCloseTo(gy, 6);
    }
  });

  it('clamps positions and computes Euclidean distance', () => {
    const clamped = clampToBounds({ x: -2, y: 12 }, { minX: 0, maxX: 9, minY: 0, maxY: 7 }, 0.5);
    expect(clamped).toEqual({ x: 0.5, y: 6.5 });
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBeCloseTo(5, 6);
  });
});
