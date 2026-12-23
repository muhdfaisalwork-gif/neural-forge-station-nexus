import { describe, it, expect } from 'vitest';
import { MISSION_LIST, MISSIONS } from '../shared/missions.js';
import { LEARNING_CONTENT } from '../shared/learningContent.js';
import { GLOSSARY, GLOSSARY_BY_ID } from '../shared/glossary.js';

describe('Plain-English learning content & glossary integrity', () => {
  it('provides a complete concept primer and valid glossary refs for every mission', () => {
    for (const mission of MISSION_LIST) {
      const guide = LEARNING_CONTENT[mission.id];
      expect(guide, `Missing learning content for ${mission.id}`).toBeDefined();
      expect(guide.analogy.length).toBeGreaterThan(25);
      expect(guide.conceptSteps).toHaveLength(3);
      for (const step of guide.conceptSteps) {
        expect(step.length).toBeGreaterThan(15);
      }
      expect(guide.controlGuide.length).toBeGreaterThan(15);
      expect(guide.takeaway.length).toBeGreaterThan(25);
      expect(guide.glossaryTerms.length).toBeGreaterThan(0);
      for (const termId of guide.glossaryTerms) {
        expect(GLOSSARY_BY_ID[termId], `Unknown glossary term "${termId}" in mission ${mission.id}`).toBeDefined();
      }
    }
  });

  it('glossary contains 40+ unique terms pointing to valid missions', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    for (const entry of GLOSSARY) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.plainDefinition.length).toBeGreaterThan(20);
      expect(entry.example.length).toBeGreaterThan(15);
      expect(MISSIONS[entry.relatedMissionId], `Invalid missionId ${entry.relatedMissionId} in ${entry.id}`).toBeDefined();
    }
  });
});
