import type { MissionId, MissionProgress, WorldId } from './types.js';
import { MISSION_LIST } from './missions.js';

export type ThreatEntityId =
  | 'prompt-injection-wyrm'
  | 'rogue-agent-loop'
  | 'indirect-poisoning-parasite'
  | 'memory-leak-glitch'
  | 'backprop-leviathan';

export type ArtifactRarity = 'rare' | 'epic' | 'legendary';

export type SkillBranchId =
  | 'cs-hardware'
  | 'math-dl'
  | 'agents-orchestration'
  | 'cyber-sandbox'
  | 'prod-mlops';

export interface ThreatEntityMeta {
  id: ThreatEntityId;
  name: string;
  subtitle: string;
  threatClass: string;
  threatLevel: 'Low-Medium' | 'Medium' | 'High' | 'BOSS / APEX';
  baseHp: number;
  primaryColor: string;
  accentColor: string;
  attacks: string[];
  weakness: string;
  plainEnglish: string;
}

export interface WorldIslandMeta {
  worldId: WorldId;
  name: string;
  shortName: string;
  districtTag: string;
  color: string;
  accentColor: string;
  /** Normalized map position in [0..1] inside the isometric archipelago canvas */
  mapPos: { x: number; y: number };
  bossEntityId: ThreatEntityId;
  landmark: 'foundry' | 'nexus' | 'spire' | 'archive' | 'swarm' | 'citadel';
  description: string;
}

export interface ArchitectGearSlot {
  id: 'head' | 'torso' | 'back' | 'left-arm' | 'legs' | 'footwear' | 'companion';
  slotLabel: string;
  name: string;
  rarity: ArtifactRarity;
  effect: string;
  /** Anchor coords on the Loadout portrait canvas (0..100%) */
  anchor: { x: number; y: number };
  side: 'left' | 'right';
}

export interface ArtifactItem {
  id: string;
  missionId: MissionId;
  worldId: WorldId;
  name: string;
  category: string;
  rarity: ArtifactRarity;
  iconKey: 'cpu' | 'database' | 'shield' | 'zap' | 'brain' | 'network' | 'key' | 'radar' | 'mic' | 'coins';
  statBonus: string;
  plainEnglishEffect: string;
  vramGb: number;
}

export interface SkillBranchMeta {
  id: SkillBranchId;
  name: string;
  shortLabel: string;
  color: string;
  hubPos: { x: number; y: number };
}

export interface SkillTreeNode {
  id: string;
  label: string;
  branchId: SkillBranchId | 'root';
  missionId?: MissionId;
  pos: { x: number; y: number };
  prereqs: string[];
  maxRank: number;
  perkSummary: string;
  unlocksDetail: string;
}

export interface DialogueChoice {
  id: string;
  tag: 'ANALYSIS' | 'DEFENSE' | 'AUTOMATION' | 'INQUIRE';
  label: string;
  statHint: string;
  response: string;
  recommendedMissionId: MissionId;
}

export interface CommandHubBriefing {
  worldId: WorldId;
  chapterTitle: string;
  locationLabel: string;
  objectiveLabel: string;
  frankGreeting: string;
  shadowOperatorNote: string;
  sultrixBotNote: string;
  choices: [DialogueChoice, DialogueChoice, DialogueChoice, DialogueChoice];
}

export interface ArchitectStats {
  level: number;
  title: string;
  xp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  tokens: number;
  vramUsedGb: number;
  vramMaxGb: number;
  clearedCount: number;
  masteredCount: number;
  totalMissions: number;
  skillPointsAvailable: number;
  systemIntegrityPct: number;
  completionPct: number;
}

export function rankForScore(score: number, passed: boolean): 'S' | 'A' | 'B' | 'C' {
  if (!passed) return 'C';
  if (score >= 92) return 'S';
  if (score >= 80) return 'A';
  return 'B';
}

export function computeArchitectStats(
  progress: Record<string, MissionProgress | undefined>,
  unlockedCount = 0,
  practicalCompletions: { xpEarned: number; tokensEarned: number }[] = [],
): ArchitectStats {
  const totalMissions = MISSION_LIST.length;
  let clearedCount = 0;
  let masteredCount = 0;
  let xp = 1200; // Base Architect XP so Level 1 feels alive
  let tokens = 300;
  let failedAttemptsTotal = 0;

  for (const pc of practicalCompletions) {
    xp += Math.max(0, pc.xpEarned);
    tokens += Math.max(0, pc.tokensEarned);
  }

  for (const m of MISSION_LIST) {
    const p = progress[m.id];
    if (!p) continue;
    failedAttemptsTotal += Math.max(0, p.attempts - (p.status === 'cleared' || p.status === 'mastered' ? 1 : 0));
    if (p.status === 'cleared' || p.status === 'mastered') {
      clearedCount += 1;
      const bossBonus = m.isBoss ? 450 : 0;
      const scoreBonus = Math.round(p.bestScore * 6);
      xp += 600 + bossBonus + scoreBonus;
      tokens += m.isBoss ? 450 : 220;
      if (p.status === 'mastered' || p.bestScore >= 92) {
        masteredCount += 1;
        xp += 250;
        tokens += 120;
      }
    } else if (p.attempts > 0) {
      xp += Math.min(200, p.attempts * 35);
    }
  }

  xp += unlockedCount * 60;
  const xpPerLevel = 950;
  const level = Math.min(50, Math.max(1, Math.floor(xp / xpPerLevel)));
  const xpIntoLevel = xp % xpPerLevel;
  const title =
    level >= 18
      ? 'Principal AI Architect'
      : level >= 12
        ? 'Senior Systems Architect'
        : level >= 7
          ? 'Systems Architect'
          : level >= 4
            ? 'Field AI Engineer'
            : 'Apprentice Architect';

  const vramMaxGb = 24;
  const vramUsedGb = Number(Math.min(vramMaxGb - 1.2, 6.4 + clearedCount * 0.72).toFixed(1));
  const systemIntegrityPct = Math.max(76, Math.min(100, 100 - Math.min(18, failedAttemptsTotal * 2) + Math.min(12, clearedCount)));
  const completionPct = Math.round((clearedCount / totalMissions) * 100);

  return {
    level,
    title,
    xp,
    xpIntoLevel,
    xpForNextLevel: xpPerLevel,
    tokens,
    vramUsedGb,
    vramMaxGb,
    clearedCount,
    masteredCount,
    totalMissions,
    skillPointsAvailable: Math.max(0, clearedCount * 2 + masteredCount - Math.floor(clearedCount * 0.5)),
    systemIntegrityPct,
    completionPct,
  };
}

export const WORLD_ISLANDS: WorldIslandMeta[] = [
  {
    worldId: 1,
    name: 'Silicon Foundry',
    shortName: 'Silicon Foundry',
    districtTag: 'W1 · Memory & Data',
    color: '#F2A65A',
    accentColor: '#00E5FF',
    mapPos: { x: 0.16, y: 0.57 },
    bossEntityId: 'memory-leak-glitch',
    landmark: 'foundry',
    description: 'Hardware memory tiers, gradient valleys, async event lanes, and multi-tenant SQLite vaults.',
  },
  {
    worldId: 2,
    name: 'Neural Nexus',
    shortName: 'Neural Nexus',
    districtTag: 'W2 · ML & Backprop',
    color: '#5CA4EA',
    accentColor: '#9333EA',
    mapPos: { x: 0.34, y: 0.32 },
    bossEntityId: 'backprop-leviathan',
    landmark: 'nexus',
    description: 'Leak-free evaluation arenas, deep gradient flow chambers, and Rust PyO3 hot-path turbines.',
  },
  {
    worldId: 3,
    name: 'Transformer Spire',
    shortName: 'Transformer Spire',
    districtTag: 'W3 · Attention & KV',
    color: '#3CC7B5',
    accentColor: '#00E5FF',
    mapPos: { x: 0.55, y: 0.24 },
    bossEntityId: 'memory-leak-glitch',
    landmark: 'spire',
    description: 'BPE compression kilns, causal attention prisms, and 24 GB VRAM roofline reactors.',
  },
  {
    worldId: 4,
    name: 'RAG Archive Isle',
    shortName: 'RAG Archive',
    districtTag: 'W4 · Hybrid Search',
    color: '#E0C068',
    accentColor: '#9333EA',
    mapPos: { x: 0.48, y: 0.65 },
    bossEntityId: 'indirect-poisoning-parasite',
    landmark: 'archive',
    description: 'Boundary-aware chunk shelves, BM25 + dense RRF fusion vaults, and zero-hallucination citation gates.',
  },
  {
    worldId: 5,
    name: 'The Autonomous Swarm',
    shortName: 'MCP Archipelago',
    districtTag: 'W5 · Agents & Voice',
    color: '#76D39A',
    accentColor: '#00E5FF',
    mapPos: { x: 0.72, y: 0.48 },
    bossEntityId: 'rogue-agent-loop',
    landmark: 'swarm',
    description: 'Floating MCP islands running Shadow Flow DAGs, 20 ms voice bridges, and QuickJS sandboxes.',
  },
  {
    worldId: 6,
    name: 'OWASP Citadel & Spaceport',
    shortName: 'Citadel & Orbit',
    districtTag: 'W6 · Security & Scale',
    color: '#E85D4A',
    accentColor: '#F2A65A',
    mapPos: { x: 0.87, y: 0.62 },
    bossEntityId: 'prompt-injection-wyrm',
    landmark: 'citadel',
    description: 'Red-team CTF firewalls, Q-learning orbital rovers, and SaaS unit-economics launchpads.',
  },
];

export const ISLAND_BRIDGES: Array<[WorldId, WorldId]> = [
  [1, 2],
  [1, 4],
  [2, 3],
  [3, 5],
  [4, 5],
  [5, 6],
];

export const THREAT_ENTITIES: Record<ThreatEntityId, ThreatEntityMeta> = {
  'prompt-injection-wyrm': {
    id: 'prompt-injection-wyrm',
    name: 'Prompt Injection Wyrm',
    subtitle: 'Adversarial Exploit',
    threatClass: 'OWASP LLM01',
    threatLevel: 'Medium',
    baseHp: 1200,
    primaryColor: '#DC2626',
    accentColor: '#F2A65A',
    attacks: ['Override Payload', 'Direct Context Jailbreak', 'Token Leak Spitting'],
    weakness: 'Meta-Prompt Guard & Input Sanitization',
    plainEnglish: 'A sneaky serpent that hides fake commands inside user text trying to trick your AI into ignoring its rules.',
  },
  'rogue-agent-loop': {
    id: 'rogue-agent-loop',
    name: 'Rogue Agent Loop',
    subtitle: 'Infinite Recursion',
    threatClass: 'Runaway Automation',
    threatLevel: 'Medium',
    baseHp: 950,
    primaryColor: '#F2A65A',
    accentColor: '#DC2626',
    attacks: ['Infinite Context Call', 'Token Consumption Drain', 'Deadlock Cycle Trap'],
    weakness: "Kahn's DAG Topological Sort & Circuit Breaker",
    plainEnglish: 'A runaway drone stuck in a `while True` cycle, burning API tokens forever until you break its graph cycle.',
  },
  'indirect-poisoning-parasite': {
    id: 'indirect-poisoning-parasite',
    name: 'Indirect Poisoning Parasite',
    subtitle: 'Data Contamination',
    threatClass: 'RAG Supply Chain',
    threatLevel: 'Low-Medium',
    baseHp: 750,
    primaryColor: '#9333EA',
    accentColor: '#3CC7B5',
    attacks: ['RAG Corpus Contamination', 'Embedding Drift Burst', 'Falsified Grounding Spores'],
    weakness: 'Context Verification & Citation Auditing',
    plainEnglish: 'A sneaky spider that slips wrong facts or poisoned snippets into your search documents to cause hallucinations.',
  },
  'memory-leak-glitch': {
    id: 'memory-leak-glitch',
    name: 'Memory Leak Glitch',
    subtitle: 'Buffer & VRAM Overflow',
    threatClass: 'System Instability',
    threatLevel: 'High',
    baseHp: 850,
    primaryColor: '#9333EA',
    accentColor: '#00E5FF',
    attacks: ['VRAM Saturation Beam', 'Stack Corruption Pulse', 'Thread Blocking Freeze'],
    weakness: 'Smart Memory Tiers, Paged KV & WAL Isolation',
    plainEnglish: 'A crystal bug that eats RAM and VRAM until your model crashes with an out-of-memory error or stalls the event loop.',
  },
  'backprop-leviathan': {
    id: 'backprop-leviathan',
    name: 'BOSS: The Backprop Leviathan',
    subtitle: 'Apex Training Instability',
    threatClass: 'World 2 Apex Entity',
    threatLevel: 'BOSS / APEX',
    baseHp: 2500,
    primaryColor: '#9333EA',
    accentColor: '#DC2626',
    attacks: ['Vanishing Gradient Beam', 'Cross-Entropy Cataclysm', 'Adversarial Noise Swarm'],
    weakness: 'Autograd Defense, ReLU/GELU & Gradient Clipping',
    plainEnglish: 'A colossal dragon born from exploding and vanishing gradients — tame it with balanced scaling and clean data splits.',
  },
};

export const MISSION_ENEMY_MAP: Record<MissionId, ThreatEntityId> = {
  '1.1': 'memory-leak-glitch',
  '1.2': 'backprop-leviathan',
  '1.3': 'rogue-agent-loop',
  '1.4': 'memory-leak-glitch',
  '2.1': 'indirect-poisoning-parasite',
  '2.2': 'backprop-leviathan',
  '2.3': 'memory-leak-glitch',
  '3.1': 'rogue-agent-loop',
  '3.2': 'backprop-leviathan',
  '3.3': 'memory-leak-glitch',
  '4.1': 'indirect-poisoning-parasite',
  '4.2': 'indirect-poisoning-parasite',
  '4.3': 'indirect-poisoning-parasite',
  '5.1': 'rogue-agent-loop',
  '5.2': 'rogue-agent-loop',
  '5.3': 'prompt-injection-wyrm',
  '6.1': 'prompt-injection-wyrm',
  '6.2': 'rogue-agent-loop',
  '6.3': 'prompt-injection-wyrm',
};

export function getMissionEnemy(missionId: MissionId): ThreatEntityMeta {
  return THREAT_ENTITIES[MISSION_ENEMY_MAP[missionId]];
}

export const ARCHITECT_GEAR: ArchitectGearSlot[] = [
  {
    id: 'head',
    slotLabel: 'HEAD',
    name: 'Neural Audit Visor v3',
    rarity: 'epic',
    effect: '+20% Code Parsing & Diff Clarity',
    anchor: { x: 46, y: 15 },
    side: 'left',
  },
  {
    id: 'torso',
    slotLabel: 'TORSO',
    name: 'Docker Container Exo-Vest',
    rarity: 'rare',
    effect: '+35% Sandbox Isolation Defense',
    anchor: { x: 43, y: 34 },
    side: 'left',
  },
  {
    id: 'left-arm',
    slotLabel: 'LEFT ARM',
    name: 'Neural Gauntlet v2.0',
    rarity: 'legendary',
    effect: 'Equipped: Live MCP API Terminal',
    anchor: { x: 35, y: 49 },
    side: 'left',
  },
  {
    id: 'footwear',
    slotLabel: 'FOOTWEAR',
    name: 'Telephony AudioSocket Boots',
    rarity: 'rare',
    effect: '+15% Jitter Buffer Pacing',
    anchor: { x: 44, y: 86 },
    side: 'left',
  },
  {
    id: 'companion',
    slotLabel: 'COMPANION',
    name: 'NEXUS-01 Diagnostic Drone',
    rarity: 'legendary',
    effect: 'Real-time threat scan & hint uplink',
    anchor: { x: 74, y: 20 },
    side: 'right',
  },
  {
    id: 'back',
    slotLabel: 'BACK',
    name: 'NVMe Core Pack (10 TB)',
    rarity: 'rare',
    effect: '+50% KV Cache Spill Capacity',
    anchor: { x: 57, y: 36 },
    side: 'right',
  },
  {
    id: 'legs',
    slotLabel: 'LEGS',
    name: 'Rust Memory-Safe Cargo',
    rarity: 'rare',
    effect: '+20% Agility & Zero Leakage',
    anchor: { x: 55, y: 66 },
    side: 'right',
  },
];

export const ARTIFACT_INVENTORY: ArtifactItem[] = [
  { id: 'mod-1.1', missionId: '1.1', worldId: 1, name: 'Memory Locality Profiler', category: 'Hardware Module', rarity: 'rare', iconKey: 'cpu', statBonus: '-40% stall latency', plainEnglishEffect: 'Keeps hot attention math in fast cache instead of slow disk.', vramGb: 0.8 },
  { id: 'mod-1.2', missionId: '1.2', worldId: 1, name: 'Stable Optimizer Kernel', category: 'Math Core', rarity: 'rare', iconKey: 'zap', statBonus: '+25% convergence speed', plainEnglishEffect: 'Stops learning-rate overshoot with smooth momentum.', vramGb: 0.6 },
  { id: 'mod-1.3', missionId: '1.3', worldId: 1, name: 'FastAPI Async Event Loop', category: 'Runtime Utility', rarity: 'rare', iconKey: 'network', statBonus: 'Non-blocking bursts', plainEnglishEffect: 'Routes slow I/O waits away from CPU work so calls never freeze.', vramGb: 0.5 },
  { id: 'mod-1.4', missionId: '1.4', worldId: 1, name: 'Supabase RLS Lockbox', category: 'Epic Shield', rarity: 'epic', iconKey: 'database', statBonus: '100% tenant isolation', plainEnglishEffect: 'Locks every SQL query to one tenant and adds a fast composite index.', vramGb: 1.0 },
  { id: 'mod-2.1', missionId: '2.1', worldId: 2, name: 'Leak-Free Eval Harness', category: 'ML Guard', rarity: 'rare', iconKey: 'radar', statBonus: '+PR-AUC clarity', plainEnglishEffect: 'Splits data before scaling so fraud scores stay honest.', vramGb: 0.7 },
  { id: 'mod-2.2', missionId: '2.2', worldId: 2, name: 'PyTorch Autograd Core', category: 'Legendary Artifact', rarity: 'legendary', iconKey: 'brain', statBonus: '1.5× backprop health', plainEnglishEffect: 'Keeps gradients flowing cleanly through deep neural layers.', vramGb: 1.6 },
  { id: 'mod-2.3', missionId: '2.3', worldId: 2, name: 'Rust PyO3 Redact Kernel', category: 'Epic Module', rarity: 'epic', iconKey: 'cpu', statBonus: '6× batch speed', plainEnglishEffect: 'Moves tight PII loops to zero-copy Rust across one boundary call.', vramGb: 0.9 },
  { id: 'mod-3.1', missionId: '3.1', worldId: 3, name: 'BPE Tokenizer Gem', category: 'Compression Relic', rarity: 'rare', iconKey: 'key', statBonus: '-30% prompt tokens', plainEnglishEffect: 'Merges common letter pairs so every API call costs less.', vramGb: 0.4 },
  { id: 'mod-3.2', missionId: '3.2', worldId: 3, name: 'Causal Attention Prism', category: 'Epic Optics', rarity: 'epic', iconKey: 'brain', statBonus: '0% future leakage', plainEnglishEffect: 'Masks future tokens and scales dot products so attention stays crisp.', vramGb: 1.2 },
  { id: 'mod-3.3', missionId: '3.3', worldId: 3, name: 'vLLM KV-Cache Governor', category: 'Legendary Core', rarity: 'legendary', iconKey: 'zap', statBonus: '32× concurrent slots', plainEnglishEffect: 'Quantizes weights and pages KV blocks to fit cleanly inside 24 GB VRAM.', vramGb: 2.0 },
  { id: 'mod-4.1', missionId: '4.1', worldId: 4, name: 'Boundary-Aware Chunker', category: 'Archive Tool', rarity: 'rare', iconKey: 'database', statBonus: '95% intact facts', plainEnglishEffect: 'Snaps document slices to headings with safe overlap.', vramGb: 0.5 },
  { id: 'mod-4.2', missionId: '4.2', worldId: 4, name: 'RRF Hybrid Retriever', category: 'Search Engine', rarity: 'epic', iconKey: 'radar', statBonus: '100% Recall@3', plainEnglishEffect: 'Combines exact keyword hits (BM25) with meaning search (Dense).', vramGb: 1.1 },
  { id: 'mod-4.3', missionId: '4.3', worldId: 4, name: 'Grounded Citation Gate', category: 'Epic Shield', rarity: 'epic', iconKey: 'shield', statBonus: '0 false citations', plainEnglishEffect: 'Verifies every claim number against retrieved source text.', vramGb: 0.8 },
  { id: 'mod-5.1', missionId: '5.1', worldId: 5, name: "Kahn's DAG Pipeline Card", category: 'Epic Module', rarity: 'epic', iconKey: 'network', statBonus: 'Prevents agent loops', plainEnglishEffect: 'Runs parallel agents in safe waves and blocks infinite cycles.', vramGb: 1.0 },
  { id: 'mod-5.2', missionId: '5.2', worldId: 5, name: 'AudioSocket 20ms Frame', category: 'Voice Module', rarity: 'rare', iconKey: 'mic', statBonus: '<460 ms turn latency', plainEnglishEffect: 'Balances jitter buffer and barge-in so voice AI feels natural.', vramGb: 0.6 },
  { id: 'mod-5.3', missionId: '5.3', worldId: 5, name: 'QuickJS Safe Sandbox', category: 'Legendary Shield', rarity: 'legendary', iconKey: 'shield', statBonus: '100% escape block', plainEnglishEffect: 'Isolates untrusted formulas in WASM instead of dangerous host eval().', vramGb: 0.9 },
  { id: 'mod-6.1', missionId: '6.1', worldId: 6, name: 'Promptfoo Red-Team Probe', category: 'Cyber Defense', rarity: 'epic', iconKey: 'shield', statBonus: 'Rule-of-Two guard', plainEnglishEffect: 'Separates untrusted web text from secret keys and write actions.', vramGb: 0.8 },
  { id: 'mod-6.2', missionId: '6.2', worldId: 6, name: 'Q-Policy Navigator', category: 'RL Module', rarity: 'rare', iconKey: 'radar', statBonus: '+90% goal success', plainEnglishEffect: 'Teaches a rover safe routes via balanced reward discounting.', vramGb: 0.6 },
  { id: 'mod-6.3', missionId: '6.3', worldId: 6, name: 'Sultrix Margin Router', category: 'Legendary Ledger', rarity: 'legendary', iconKey: 'coins', statBonus: '≥70% gross margin', plainEnglishEffect: 'Sends easy tasks to compact models and caches repeated prompts.', vramGb: 0.7 },
];

export const SKILL_BRANCHES: SkillBranchMeta[] = [
  { id: 'cs-hardware', name: 'CS & Hardware Foundations', shortLabel: 'CS & HARDWARE', color: '#5CA4EA', hubPos: { x: 255, y: 365 } },
  { id: 'math-dl', name: 'Mathematics & Deep Learning', shortLabel: 'MATH & DEEP LEARNING', color: '#A855F7', hubPos: { x: 355, y: 240 } },
  { id: 'agents-orchestration', name: 'Autonomous Agents & Protocols', shortLabel: 'AUTONOMOUS AGENTS', color: '#00E5FF', hubPos: { x: 500, y: 215 } },
  { id: 'cyber-sandbox', name: 'Cybersecurity & Sandboxing', shortLabel: 'CYBER & SANDBOXING', color: '#E85D4A', hubPos: { x: 645, y: 240 } },
  { id: 'prod-mlops', name: 'Production MLOps & Scaling', shortLabel: 'PROD MLOPS & RAG', color: '#F2A65A', hubPos: { x: 745, y: 365 } },
];

/** Strictly acyclic constellation DAG — viewBox 0 0 1000 540 */
export const SKILL_TREE_NODES: SkillTreeNode[] = [
  {
    id: 'root-architect',
    label: 'ROOT ARCHITECT',
    branchId: 'root',
    pos: { x: 500, y: 455 },
    prereqs: [],
    maxRank: 1,
    perkSummary: 'Baseline access to all 6 AI Engineering districts on Station Nexus.',
    unlocksDetail: 'Start in any branch — clearing missions lights up linked nodes automatically.',
  },
  // Branch 1: CS & Hardware
  { id: 'node-1.1', label: 'Memory Hierarchy', branchId: 'cs-hardware', missionId: '1.1', pos: { x: 170, y: 425 }, prereqs: ['root-architect'], maxRank: 3, perkSummary: 'Place hot tensors in SRAM/VRAM to kill disk stalls.', unlocksDetail: 'Unlocks Memory Locality Profiler artifact.' },
  { id: 'node-1.3', label: 'Async Event Loop', branchId: 'cs-hardware', missionId: '1.3', pos: { x: 92, y: 318 }, prereqs: ['node-1.1'], maxRank: 3, perkSummary: 'Isolate blocking CPU jobs from Python asyncio.', unlocksDetail: 'Unlocks FastAPI Async Event Loop.' },
  { id: 'node-1.4', label: 'PostgreSQL / RLS', branchId: 'cs-hardware', missionId: '1.4', pos: { x: 214, y: 278 }, prereqs: ['node-1.1'], maxRank: 2, perkSummary: 'Composite indexing & zero-leak tenant isolation.', unlocksDetail: 'Boss node: Supabase RLS Lockbox.' },
  { id: 'node-2.3', label: 'Rust PyO3 Hot-Path', branchId: 'cs-hardware', missionId: '2.3', pos: { x: 112, y: 196 }, prereqs: ['node-1.3', 'node-1.4'], maxRank: 3, perkSummary: 'Zero-copy batch acceleration across 200K log lines.', unlocksDetail: 'Boss node: Rust PyO3 Redact Kernel.' },

  // Branch 2: Math & Deep Learning
  { id: 'node-1.2', label: 'Gradient Descent', branchId: 'math-dl', missionId: '1.2', pos: { x: 310, y: 315 }, prereqs: ['root-architect'], maxRank: 3, perkSummary: 'Balance learning rate and momentum without divergence.', unlocksDetail: 'Unlocks Stable Optimizer Kernel.' },
  { id: 'node-2.1', label: 'Fraud & PR-AUC', branchId: 'math-dl', missionId: '2.1', pos: { x: 265, y: 185 }, prereqs: ['node-1.2'], maxRank: 2, perkSummary: 'Catch data leakage & beat severe class imbalance.', unlocksDetail: 'Unlocks Leak-Free Eval Harness.' },
  { id: 'node-2.2', label: 'Backprop Autograd', branchId: 'math-dl', missionId: '2.2', pos: { x: 345, y: 115 }, prereqs: ['node-1.2'], maxRank: 3, perkSummary: 'Fix vanishing/exploding gradients with ReLU & clipping.', unlocksDetail: 'Unlocks PyTorch Autograd Core.' },
  { id: 'node-3.2', label: 'Causal Attention', branchId: 'math-dl', missionId: '3.2', pos: { x: 225, y: 95 }, prereqs: ['node-2.2'], maxRank: 2, perkSummary: 'Upper-triangle masking & 1/√d_k softmax scaling.', unlocksDetail: 'Unlocks 3D Transformer Explorer & Prism.' },

  // Branch 3: Autonomous Agents & Protocols
  { id: 'node-5.1', label: "Kahn's DAG Swarm", branchId: 'agents-orchestration', missionId: '5.1', pos: { x: 500, y: 300 }, prereqs: ['root-architect'], maxRank: 3, perkSummary: 'Cycle-free multi-agent waves with MCP strict schemas.', unlocksDetail: "Boss node: Kahn's DAG Pipeline Card." },
  { id: 'node-5.2', label: 'Shadow Voice 20ms', branchId: 'agents-orchestration', missionId: '5.2', pos: { x: 455, y: 155 }, prereqs: ['node-5.1'], maxRank: 2, perkSummary: 'Low-latency jitter buffer & VAD barge-in cancellation.', unlocksDetail: 'Unlocks AudioSocket 20ms Frame.' },
  { id: 'node-6.2', label: 'Q-Policy Rover RL', branchId: 'agents-orchestration', missionId: '6.2', pos: { x: 555, y: 140 }, prereqs: ['node-5.1'], maxRank: 2, perkSummary: 'Tune α, γ, ε for safe optimal corridor policies.', unlocksDetail: 'Unlocks Q-Policy Navigator.' },

  // Branch 4: Cybersecurity & Sandboxing
  { id: 'node-5.3', label: 'QuickJS Micro-VM', branchId: 'cyber-sandbox', missionId: '5.3', pos: { x: 675, y: 310 }, prereqs: ['root-architect'], maxRank: 2, perkSummary: 'Block prototype & constructor escapes inside WASM.', unlocksDetail: 'Boss node: QuickJS Safe Sandbox.' },
  { id: 'node-6.1', label: 'OWASP Prompt Guard', branchId: 'cyber-sandbox', missionId: '6.1', pos: { x: 675, y: 165 }, prereqs: ['node-5.3'], maxRank: 2, perkSummary: 'Red-team indirect injection + Rule of Two defense.', unlocksDetail: 'Unlocks Promptfoo Red-Team Probe.' },
  { id: 'node-4.3', label: 'Zero-Hallucination Gate', branchId: 'cyber-sandbox', missionId: '4.3', pos: { x: 765, y: 115 }, prereqs: ['node-6.1'], maxRank: 2, perkSummary: 'Drop fabricated citations before publishing answers.', unlocksDetail: 'Boss node: Grounded Citation Gate.' },

  // Branch 5: Production MLOps & RAG
  { id: 'node-3.1', label: 'BPE Compression', branchId: 'prod-mlops', missionId: '3.1', pos: { x: 805, y: 410 }, prereqs: ['root-architect'], maxRank: 2, perkSummary: 'Shrink token costs via optimal byte-pair merges.', unlocksDetail: 'Unlocks BPE Tokenizer Gem.' },
  { id: 'node-4.1', label: 'Boundary Chunker', branchId: 'prod-mlops', missionId: '4.1', pos: { x: 880, y: 325 }, prereqs: ['node-3.1'], maxRank: 2, perkSummary: 'Keep key clauses intact across document chunks.', unlocksDetail: 'Unlocks Boundary-Aware Chunker.' },
  { id: 'node-4.2', label: 'BM25 + Dense RRF', branchId: 'prod-mlops', missionId: '4.2', pos: { x: 810, y: 255 }, prereqs: ['node-4.1'], maxRank: 3, perkSummary: 'Blend exact error codes with semantic meaning search.', unlocksDetail: 'Unlocks RRF Hybrid Retriever.' },
  { id: 'node-3.3', label: 'vLLM KV-Cache Tuning', branchId: 'prod-mlops', missionId: '3.3', pos: { x: 910, y: 190 }, prereqs: ['node-4.2'], maxRank: 3, perkSummary: 'Fit 32 sessions in 24 GB VRAM with PagedAttention.', unlocksDetail: 'Boss node: vLLM KV-Cache Governor.' },
  { id: 'node-6.3', label: 'Unit Econ Router', branchId: 'prod-mlops', missionId: '6.3', pos: { x: 885, y: 95 }, prereqs: ['node-3.3'], maxRank: 2, perkSummary: 'Tiered model routing & prompt caching for ≥70% margin.', unlocksDetail: 'Boss node: Sultrix Margin Router.' },
];

export const COMMAND_HUB_BRIEFINGS: Record<WorldId, CommandHubBriefing> = {
  1: {
    worldId: 1,
    chapterTitle: 'Chapter 1: Foundations Awake',
    locationLabel: 'Lahore Command Hub · Bay W1',
    objectiveLabel: 'Stabilize memory tiers, async lanes & SQL tenant locks',
    frankGreeting: 'Faisal, the Silicon Foundry telemetry just spiked! Hot attention tensors are spilling onto slow NVMe disk, and the RM SOL CRM table is leaking Tenant B rows. Where should we strike first?',
    shadowOperatorNote: 'Latency p95 is over 1,200 ms on the main asyncio loop. Keep CPU-heavy tasks off the event loop!',
    sultrixBotNote: 'Recommendation: Start with Mission 1.1 to calibrate SRAM vs VRAM tiers before tackling the SQL Boss.',
    choices: [
      { id: 'w1-a', tag: 'ANALYSIS', label: 'Profile SRAM vs NVMe cache tiers first.', statHint: '+15 Insight', response: 'Smart move. Putting hot math in fast SRAM/VRAM stops stalls before you buy bigger GPUs. Open Mission 1.1 to wire the tiers.', recommendedMissionId: '1.1' },
      { id: 'w1-d', tag: 'DEFENSE', label: 'Patch the RM SOL CRM tenant leak immediately.', statHint: '+15 Security', response: 'High priority! Always filter by tenant_id AND add a composite index so SQLite uses SEARCH instead of a slow full-table SCAN.', recommendedMissionId: '1.4' },
      { id: 'w1-au', tag: 'AUTOMATION', label: 'Offload blocking work off the Python event loop.', statHint: '+12 Efficiency', response: 'Yes — async event loops excel at waiting on I/O, not crunching CPU loops. Move heavy tasks to worker pools in Mission 1.3.', recommendedMissionId: '1.3' },
      { id: 'w1-i', tag: 'INQUIRE', label: 'Frank, why does gradient descent overshoot?', statHint: 'Gather Intel', response: 'Imagine walking downhill in thick fog. Too huge a step size (learning rate) makes you leap straight across the valley onto the opposite wall!', recommendedMissionId: '1.2' },
    ],
  },
  2: {
    worldId: 2,
    chapterTitle: 'Chapter 2: Taming the Leviathan',
    locationLabel: 'Lahore Command Hub · Bay W2',
    objectiveLabel: 'Expose data leakage & restore deep gradient flow',
    frankGreeting: 'Warning! A junior model hit 98% accuracy on fraud data — by catching zero fraudsters! Meanwhile, Layer 1 weights froze inside the Backprop Leviathan chamber.',
    shadowOperatorNote: 'Check the preprocessing split order. Fitting a scaler before train/test split cheats the exam!',
    sultrixBotNote: '200,000 PII log lines are queued for redaction. Batched Rust PyO3 will slice runtime cleanly.',
    choices: [
      { id: 'w2-a', tag: 'ANALYSIS', label: 'Switch fraud evaluation from Accuracy to PR-AUC.', statHint: '+15 Insight', response: 'Spot on. When only 2% of transactions are fraud, predicting "safe" every time gets 98% accuracy and fails completely.', recommendedMissionId: '2.1' },
      { id: 'w2-d', tag: 'DEFENSE', label: 'Use ReLU/GELU and gradient clipping on Layer 1.', statHint: '+15 Security', response: 'That weakens the Backprop Leviathan immediately — balanced variance scaling keeps gradients healthy instead of vanishing to zero.', recommendedMissionId: '2.2' },
      { id: 'w2-au', tag: 'AUTOMATION', label: 'Batch all 200K logs into one Rust PyO3 call.', statHint: '+14 Efficiency', response: 'Crossing the Python→Rust border once with zero-copy slicing beats calling Rust 200,000 separate times!', recommendedMissionId: '2.3' },
      { id: 'w2-i', tag: 'INQUIRE', label: 'Frank, what actually IS backpropagation?', statHint: 'Gather Intel', response: 'It is just tracing blame backward through a chain of math steps so every weight learns how much to nudge to shrink error.', recommendedMissionId: '2.2' },
    ],
  },
  3: {
    worldId: 3,
    chapterTitle: 'Chapter 3: Physics of Attention',
    locationLabel: 'Lahore Command Hub · Bay W3',
    objectiveLabel: 'Compress tokens, mask future leaks & fit 24 GB VRAM',
    frankGreeting: 'The Transformer Spire is overheating! Repetitive JSON keys are burning tokens, the decoder head is peeking at future words, and 32 concurrent sessions just blew past 24 GB VRAM.',
    shadowOperatorNote: 'Enable causal masking above the main diagonal and scale logits by 1/√d_k.',
    sultrixBotNote: 'PagedAttention + Q4_K_M quantization will protect JSON tool validity under 24 GB.',
    choices: [
      { id: 'w3-a', tag: 'ANALYSIS', label: 'Run BPE merges to shrink repetitive token waste.', statHint: '+12 Insight', response: 'Fewer tokens mean faster speed AND lower API bills. Always merge the most frequent adjacent character pair first.', recommendedMissionId: '3.1' },
      { id: 'w3-d', tag: 'DEFENSE', label: 'Mask the upper triangle to stop future-token peeking.', statHint: '+15 Security', response: 'Without a causal mask, a decoder cheats during training and collapses in real life. Jump into Mission 3.2 (with the 3D view!).', recommendedMissionId: '3.2' },
      { id: 'w3-au', tag: 'AUTOMATION', label: 'Tune GQA + PagedAttention + Q4_K_M KV cache.', statHint: '+15 Efficiency', response: 'That is real inference physics: stop wasting VRAM on empty cache gaps while guarding JSON schema pass rates.', recommendedMissionId: '3.3' },
      { id: 'w3-i', tag: 'INQUIRE', label: 'Frank, why does KV cache eat so much VRAM?', statHint: 'Gather Intel', response: 'Every word a model generates re-reads earlier words. Caching their Keys & Values saves math — but multiplies memory across long chats and users!', recommendedMissionId: '3.3' },
    ],
  },
  4: {
    worldId: 4,
    chapterTitle: 'Chapter 4: Truth in the Archive',
    locationLabel: 'Lahore Command Hub · Bay W4',
    objectiveLabel: 'Stop document slicing bugs & poison-citation leaks',
    frankGreeting: 'An Indirect Poisoning Parasite infiltrated the RAG Archive! Naive chunks are slicing API rules in half, dense search misses exact code ERR_4091, and two fabricated quotes slipped into the final brief.',
    shadowOperatorNote: 'Reciprocal Rank Fusion (BM25 + Dense) catches both exact IDs and paraphrased questions.',
    sultrixBotNote: 'Audit every claim number carefully against retrieved snippets — never trust a real URL with a twisted stat.',
    choices: [
      { id: 'w4-a', tag: 'ANALYSIS', label: 'Snap chunk boundaries to headings with safe overlap.', statHint: '+12 Insight', response: 'Keeping complete clauses together prevents half-baked answers before search even starts.', recommendedMissionId: '4.1' },
      { id: 'w4-d', tag: 'DEFENSE', label: 'Launch the Zero-Hallucination Citation Auditor.', statHint: '+15 Security', response: 'A single fake number ruins enterprise trust. Verify every claim line by line in Mission 4.3.', recommendedMissionId: '4.3' },
      { id: 'w4-au', tag: 'AUTOMATION', label: 'Fuse BM25 keyword scores with Dense vector search.', statHint: '+14 Efficiency', response: 'RRF lets keyword precision and semantic meaning vote together so Recall@3 hits 100%.', recommendedMissionId: '4.2' },
      { id: 'w4-i', tag: 'INQUIRE', label: 'Frank, why isn’t pure vector search enough?', statHint: 'Gather Intel', response: 'Vectors are great at vibes ("retry storm"), but terrible at exact serial numbers like ERR_4091. Hybrid search gives you both superpowers.', recommendedMissionId: '4.2' },
    ],
  },
  5: {
    worldId: 5,
    chapterTitle: 'Chapter 5: The Swarm Awakens',
    locationLabel: 'Lahore Command Hub · Bay W5',
    objectiveLabel: 'Break DAG deadlocks, tune 20 ms voice & sandbox JS',
    frankGreeting: 'Faisal, the Sultrix Trade OS agent reports cycle deadlocks on the Autonomous Swarm stream! Caller voice latency crossed 700 ms, and untrusted formulas are still hitting host eval(). What is your immediate strategy?',
    shadowOperatorNote: 'AudioSocket playout prefers 40–80 ms jitter buffers paired with instant VAD barge-in cancellation.',
    sultrixBotNote: 'Deploying QuickJS-WASM blocks __proto__, constructor, and process escape vectors cleanly.',
    choices: [
      { id: 'w5-a', tag: 'ANALYSIS', label: "Run Kahn's topological sort to break execution cycles.", statHint: '+15 Insight', response: 'Removing the backward Reviewer→Supervisor edge lets Researcher and Coder run in parallel Wave 2!', recommendedMissionId: '5.1' },
      { id: 'w5-d', tag: 'DEFENSE', label: 'Move workflow formulas into QuickJS-WASM + AST allowlist.', statHint: '+15 Security', response: 'Critical save. Never execute untrusted user expressions inside your main Node/host runtime.', recommendedMissionId: '5.3' },
      { id: 'w5-au', tag: 'AUTOMATION', label: 'Tune jitter buffer & barge-in for sub-460 ms voice turns.', statHint: '+12 Efficiency', response: 'Natural conversation happens fast — callers should be able to interrupt the bot seamlessly.', recommendedMissionId: '5.2' },
      { id: 'w5-i', tag: 'INQUIRE', label: 'Frank, what makes MCP schemas so important?', statHint: 'Gather Intel', response: 'Strict schemas (additionalProperties: false) stop agents from sneaking unexpected arguments into powerful tools.', recommendedMissionId: '5.1' },
    ],
  },
  6: {
    worldId: 6,
    chapterTitle: 'Chapter 6: Citadel & Production Orbit',
    locationLabel: 'Lahore Command Hub · Bay W6',
    objectiveLabel: 'Defeat Prompt Injection Wyrm & ship sustainable margins',
    frankGreeting: 'Final sector, Architect! The Prompt Injection Wyrm is probing our inbox agent for secret keys, the orbital rover needs a safe RL policy, and frontier-only routing pushed gross margins underwater.',
    shadowOperatorNote: 'Apply the Rule of Two: never combine untrusted web text, secret credentials, and write tools in one turn.',
    sultrixBotNote: 'Route easy requests to compact models and raise prompt-cache hit rates past 60% to hit ≥70% gross margin.',
    choices: [
      { id: 'w6-a', tag: 'ANALYSIS', label: 'Architect tiered model routing & deterministic grading.', statHint: '+15 Insight', response: 'Great engineering also pays its own bills — save frontier models for genuinely hard reasoning.', recommendedMissionId: '6.3' },
      { id: 'w6-d', tag: 'DEFENSE', label: 'Exploit then seal the inbox agent (Rule of Two CTF).', statHint: '+15 Security', response: 'Attack like a red-teamer first so you truly understand how indirect prompt injection sneaks past naive filters.', recommendedMissionId: '6.1' },
      { id: 'w6-au', tag: 'AUTOMATION', label: 'Train the rover with balanced α, γ, and ε Q-Learning.', statHint: '+12 Efficiency', response: 'High enough discount γ lets the rover value distant rewards and steer around radiation hazards.', recommendedMissionId: '6.2' },
      { id: 'w6-i', tag: 'INQUIRE', label: 'Frank, what is the Rule of Two?', statHint: 'Gather Intel', response: 'Never give one AI turn all three: (1) untrusted outside text, (2) private secrets, AND (3) the power to send/withdraw data.', recommendedMissionId: '6.1' },
    ],
  },
};
