import type { ThreatEntityId } from './rpgData.js';
import type { ArcadeModeId } from './types.js';
import { MCP_VERIFIED_HASH } from './practicalSimEngine.js';

export type ActionRpgLevelId = 1 | 2 | 3 | 4 | 5;
export type ActionRpgUpgradeId = 'gauntlet' | 'shield' | 'drone' | 'medkit';

export interface LevelCollectible {
  id: string;
  label: string;
  shortTag: string;
  x: number;
  y: number;
  color: string;
  conceptTitle: string;
  plainEnglish: string;
  commandHint: string;
  xpValue: number;
}

export interface LevelInteractiveRack {
  obstacleIndex: number;
  label: string;
  faultLabel: string;
  fixedLabel: string;
  requiredItemId: string;
  installSummary: string;
}

export interface ActionRpgLevelMeta {
  id: ActionRpgLevelId;
  name: string;
  subtitle: string;
  taskId: string;
  modeId: ArcadeModeId;
  accentColor: string;
  floorTheme: 'rack' | 'firewall' | 'reactor' | 'vault' | 'citadel';
  bossId: ThreatEntityId;
  bossName: string;
  bossHp: number;
  minionId: ThreatEntityId;
  minionLabel: string;
  minionCount: number;
  xpReward: number;
  tokensReward: number;
  rewardBadge: string;
  lessonObjective: string;
  whyItMatters: string;
  practicalTitle: string;
  practicalWhy: string;
  takeaway: string;
  collectibles: [LevelCollectible, LevelCollectible, LevelCollectible];
  interactiveRack: LevelInteractiveRack;
}

export interface LevelMissionStep {
  id: string;
  label: string;
  detail: string;
  done: boolean;
}

export interface RpgUpgradeMeta {
  id: ActionRpgUpgradeId;
  label: string;
  shortDesc: string;
  cost: number;
  maxLevel: number;
}

export interface HeroCombatStats {
  maxHp: number;
  pulseDamage: number;
  droneDps: number;
  shieldDurationSec: number;
  moveSpeed: number;
}

export interface BossFixState {
  // Level 1: Rack Room (Patch RJ45 + VLAN-10 + ip addr + ping)
  l1CablePatched: boolean;
  l1Ip: string;
  l1Gateway: string;
  l1RanIpAddr: boolean;
  l1RanPing: boolean;
  // Level 2: Firewall Citadel (auth.log + ufw deny attacker + ufw deny 5432/tcp)
  l2RanAuthLog: boolean;
  l2BlockedAttacker: boolean;
  l2ClosedPostgres: boolean;
  // Level 3: Async Reactor NOC (FastAPI async/await)
  l3Code: string;
  // Level 4: Phishing & RAG Vault
  l4InspectedHeaders: boolean;
  l4QuarantinedPhish: boolean;
  l4CitationGuard: boolean;
  l4PromptGuard: boolean;
  // Level 5: Citadel Core Triple-Lock Override
  l5ZeroGrad: boolean;
  l5SqlParameterized: boolean;
  l5McpHash: string;
}

export const INITIAL_L3_BUGGY_CODE = `@app.get("/api/chat")
def chat_endpoint(prompt: str):
    # Bug: synchronous sleep + requests freeze the event loop!
    time.sleep(1.5)
    resp = requests.get("http://ollama:11434/api/generate")
    return {"reply": resp.text}`;

export const PATCHED_L3_ASYNC_CODE = `@app.get("/api/chat")
async def chat_endpoint(prompt: str):
    await asyncio.sleep(0.05)
    async with httpx.AsyncClient() as client:
        resp = await client.get("http://ollama:11434/api/generate")
    return {"reply": resp.text}`;

export const ACTION_RPG_LEVELS: ActionRpgLevelMeta[] = [
  {
    id: 1,
    name: 'Level 1 — The Rack Room',
    subtitle: 'Defeat the Memory Leak Glitch & restore VLAN-10 uplink',
    taskId: 'rpg-level-1',
    modeId: 'it-specialist-sim',
    accentColor: '#F2A65A',
    floorTheme: 'rack',
    bossId: 'memory-leak-glitch',
    bossName: 'Memory Leak Glitch',
    bossHp: 1200,
    minionId: 'memory-leak-glitch',
    minionLabel: 'OOM LEAK',
    minionCount: 4,
    xpReward: 550,
    tokensReward: 220,
    rewardBadge: 'Rack Room Champion',
    lessonObjective: 'Diagnose an offline AI workstation from Layer 1 upward: physical RJ45 cable → ip addr → VLAN-10 static IP/gateway → ping.',
    whyItMatters: 'Every real IT/SRE outage starts by confirming the physical link and subnet before blaming software.',
    practicalTitle: 'Patch VLAN-10 & Ping Gateway',
    practicalWhy:
      'The Boss is hiding behind an unpatched switch port and wrong subnet. Plug the RJ45 cable, set IP 10.10.10.42/24 + GW 10.10.10.1, and run ping 10.10.10.1 to overload its shield!',
    takeaway: 'Always debug Layer 1 upward: physical link → ip addr → subnet/gateway → ping.',
    collectibles: [
      {
        id: 'rj45-cable',
        label: 'RJ45 Cat6 Cable',
        shortTag: 'RJ45 CABLE',
        x: 295,
        y: 430,
        color: '#F2A65A',
        conceptTitle: 'Layer 1 Physical Link (NO-CARRIER vs LOWER_UP)',
        plainEnglish: 'Before any IP or website can load, the copper Ethernet cable must be latched into the switch port so the NIC reports LOWER_UP.',
        commandHint: 'ip addr  # look for LOWER_UP',
        xpValue: 80,
      },
      {
        id: 'vlan10-card',
        label: 'VLAN-10 Subnet Card',
        shortTag: 'VLAN-10',
        x: 560,
        y: 255,
        color: '#00E5FF',
        conceptTitle: 'Office VLAN-10 Static IP & Gateway',
        plainEnglish: 'A workstation stuck on 192.168.1.99 cannot reach the 10.10.10.0/24 AI server VLAN until its IPv4 and Default Gateway match the subnet.',
        commandHint: 'IP: 10.10.10.42/24 · GW: 10.10.10.1',
        xpValue: 80,
      },
      {
        id: 'gpu-q4-module',
        label: '16GB q4_k_m GPU',
        shortTag: '16GB GPU',
        x: 560,
        y: 575,
        color: '#3CC7B5',
        conceptTitle: '4-Bit Quantization Stops OOM Crashes',
        plainEnglish: 'A 14B LLM in FP16 needs ~28 GB VRAM (crashes a 16 GB GPU). Quantizing weights to q4_k_m cuts memory ~3.5× so the model fits safely.',
        commandHint: 'quantization: q4_k_m',
        xpValue: 80,
      },
    ],
    interactiveRack: {
      obstacleIndex: 0,
      label: 'RACK-A',
      faultLabel: 'NO CABLE',
      fixedLabel: '1000Mb/s UP',
      requiredItemId: 'rj45-cable',
      installSummary: 'Patched RJ45 Cat6 into SW-PORT-3 ↔ eth0 — fiber link online!',
    },
  },
  {
    id: 2,
    name: 'Level 2 — Firewall Citadel',
    subtitle: 'Block SSH brute-force floods & slay the Prompt Injection Wyrm',
    taskId: 'rpg-level-2',
    modeId: 'network-cyber-sim',
    accentColor: '#00E5FF',
    floorTheme: 'firewall',
    bossId: 'prompt-injection-wyrm',
    bossName: 'Prompt Injection Wyrm',
    bossHp: 1600,
    minionId: 'rogue-agent-loop',
    minionLabel: 'SSH BRUTE',
    minionCount: 5,
    xpReward: 650,
    tokensReward: 260,
    rewardBadge: 'Firewall Warden',
    lessonObjective: 'Read Linux auth logs to catch brute-force attacker IPs, enforce UFW deny rules, and isolate Postgres port 5432 off the public internet.',
    whyItMatters: 'Exposed database ports and unthrottled SSH are the #1 real-world cloud breach vectors.',
    practicalTitle: 'Block Brute-Force IP & Lock Postgres 5432',
    practicalWhy:
      'The Wyrm feeds on 4,182 SSH brute-force packets and an exposed Postgres port. Inspect auth.log, ban 203.0.113.77, and close 5432/tcp with UFW!',
    takeaway: 'Check auth.log first, deny attacker IPs, never expose port 5432 publicly.',
    collectibles: [
      {
        id: 'authlog-key',
        label: 'auth.log Forensic Key',
        shortTag: 'AUTH.LOG',
        x: 295,
        y: 430,
        color: '#00E5FF',
        conceptTitle: 'Catch Attackers in /var/log/auth.log',
        plainEnglish: 'Linux records every failed SSH login with the source IP. Check logs before guessing firewall rules so you block the real attacker.',
        commandHint: 'tail /var/log/auth.log',
        xpValue: 80,
      },
      {
        id: 'ufw-rulebook',
        label: 'UFW Rulebook',
        shortTag: 'UFW RULES',
        x: 560,
        y: 255,
        color: '#F2A65A',
        conceptTitle: 'Least-Privilege Edge Firewall (UFW)',
        plainEnglish: 'Block hostile IPs and close internal DB ports (5432/tcp) while keeping legitimate HTTPS (443/tcp) open.',
        commandHint: 'ufw deny from 203.0.113.77 && ufw deny 5432/tcp',
        xpValue: 80,
      },
      {
        id: 'tls13-cert',
        label: 'TLS 1.3 Cert Core',
        shortTag: 'TLS 1.3',
        x: 560,
        y: 575,
        color: '#3CC7B5',
        conceptTitle: 'Encrypt Wire Traffic Against MITM',
        plainEnglish: 'Plain HTTP/SIP traffic lets sniffers read tokens and voice packets. TLS 1.3 + SRTP wraps data in authenticated encryption.',
        commandHint: 'tls enable  # VLAN 30 + TLS 1.3',
        xpValue: 80,
      },
    ],
    interactiveRack: {
      obstacleIndex: 2,
      label: 'FW-NODE',
      faultLabel: '5432 OPEN',
      fixedLabel: 'UFW ACTIVE',
      requiredItemId: 'ufw-rulebook',
      installSummary: 'Installed UFW Rulebook on FW-NODE — hostile packets dropped!',
    },
  },
  {
    id: 3,
    name: 'Level 3 — Async Reactor NOC',
    subtitle: 'Break the infinite loop & unfreeze FastAPI concurrency',
    taskId: 'rpg-level-3',
    modeId: 'sysadmin-odyssey-sim',
    accentColor: '#3CC7B5',
    floorTheme: 'reactor',
    bossId: 'rogue-agent-loop',
    bossName: 'Rogue Agent Loop',
    bossHp: 2000,
    minionId: 'rogue-agent-loop',
    minionLabel: 'SYNC BLOCK',
    minionCount: 5,
    xpReward: 750,
    tokensReward: 300,
    rewardBadge: 'Async Architect',
    lessonObjective: 'Eliminate Python asyncio event-loop freezes by replacing blocking time.sleep() and requests.get() with non-blocking async/await calls.',
    whyItMatters: 'One blocking call inside an async FastAPI worker freezes requests for every user on your AI SaaS.',
    practicalTitle: 'Unfreeze FastAPI Event Loop (1850ms → 145ms)',
    practicalWhy:
      'Synchronous time.sleep() and requests.get() froze the reactor! Convert the route to async def + await asyncio.sleep + await httpx.AsyncClient to break the loop shield.',
    takeaway: 'Never block Python asyncio event loops with synchronous I/O or time.sleep.',
    collectibles: [
      {
        id: 'asyncio-core',
        label: 'Asyncio Loop Core',
        shortTag: 'ASYNCIO',
        x: 295,
        y: 430,
        color: '#3CC7B5',
        conceptTitle: 'Non-Blocking Event Loops in FastAPI',
        plainEnglish: 'Use async def + await asyncio.sleep() + httpx.AsyncClient so the server serves hundreds of users concurrently while waiting on LLM APIs.',
        commandHint: 'await client.get(...)',
        xpValue: 80,
      },
      {
        id: 'sql-idx-card',
        label: 'SQL Index Card',
        shortTag: 'SQL INDEX',
        x: 560,
        y: 255,
        color: '#00E5FF',
        conceptTitle: 'Composite Indexes Stop Slow Scans',
        plainEnglish: 'Adding CREATE INDEX on (tenant_id, created_at) turns full table scans into ~4 ms lookups while RLS isolates tenants.',
        commandHint: 'CREATE INDEX idx_t ON orders(tenant_id);',
        xpValue: 80,
      },
      {
        id: 'voice-20ms-clk',
        label: '20ms Voice Clock',
        shortTag: '20MS CLK',
        x: 560,
        y: 575,
        color: '#F2A65A',
        conceptTitle: 'Real-Time Voice AudioSocket Pacing',
        plainEnglish: 'Streaming voice agents sound choppy if audio frames drift past 20 ms chunks or miss VAD barge-in cancellation.',
        commandHint: 'frame_ms: 20  # smooth jitter buffer',
        xpValue: 80,
      },
    ],
    interactiveRack: {
      obstacleIndex: 3,
      label: 'DB-01',
      faultLabel: '1850ms LAG',
      fixedLabel: '145ms OK',
      requiredItemId: 'asyncio-core',
      installSummary: 'Installed Asyncio Loop Core on DB-01 — p95 latency dropped!',
    },
  },
  {
    id: 4,
    name: 'Level 4 — Phishing & RAG Vault',
    subtitle: 'Catch spoofed SPF/DKIM headers & purge the Poisoning Parasite',
    taskId: 'rpg-level-4',
    modeId: 'phishing-rag-lab',
    accentColor: '#A855F7',
    floorTheme: 'vault',
    bossId: 'indirect-poisoning-parasite',
    bossName: 'Indirect Poisoning Parasite',
    bossHp: 2400,
    minionId: 'indirect-poisoning-parasite',
    minionLabel: 'PHISH BOT',
    minionCount: 6,
    xpReward: 850,
    tokensReward: 350,
    rewardBadge: 'Zero-Poison Sentinel',
    lessonObjective: 'Verify email authenticity with raw SPF/DKIM/DMARC headers and protect AI RAG pipelines from hidden prompt-injection instructions.',
    whyItMatters: 'Lookalike domains and poisoned PDFs trick both humans and autonomous AI agents into leaking secrets.',
    practicalTitle: 'Catch Spoofed SPF/DKIM & Enable RAG Guard',
    practicalWhy:
      'The Parasite disguises itself as PayPal billing. Inspect raw SPF/DKIM headers, quarantine paypa1-verify.example, and turn on RAG Citation + Injection Guard!',
    takeaway: 'Always verify SPF/DKIM/DMARC & real link domain; guard RAG retrieval against hidden instructions.',
    collectibles: [
      {
        id: 'spf-dkim-loupe',
        label: 'SPF/DKIM Loupe',
        shortTag: 'SPF/DKIM',
        x: 295,
        y: 430,
        color: '#A855F7',
        conceptTitle: 'Inspect Raw Email Headers First',
        plainEnglish: 'Display names lie. Always inspect SPF/DKIM/DMARC alignment and the real hyperlink domain (paypa1-verify.example ≠ paypal.com).',
        commandHint: 'SPF: FAIL · DKIM: FAIL → Quarantine',
        xpValue: 80,
      },
      {
        id: 'dmarc-seal',
        label: 'DMARC Quarantine Seal',
        shortTag: 'DMARC',
        x: 560,
        y: 255,
        color: '#E85D4A',
        conceptTitle: 'DMARC Policy Enforces Domain Trust',
        plainEnglish: 'DMARC tells receiving servers to quarantine or reject mail that fails SPF and DKIM checks.',
        commandHint: 'v=DMARC1; p=quarantine;',
        xpValue: 80,
      },
      {
        id: 'rag-cite-anchor',
        label: 'RAG Citation Pin',
        shortTag: 'RAG GUARD',
        x: 560,
        y: 575,
        color: '#3CC7B5',
        conceptTitle: 'Hybrid RAG + Citation Verification',
        plainEnglish: 'Require grounded chunk citations and scan retrieved documents for indirect prompt injections before passing context to the LLM.',
        commandHint: 'BM25 + pgvector + RRF + Guard',
        xpValue: 80,
      },
    ],
    interactiveRack: {
      obstacleIndex: 2,
      label: 'MAIL-GW',
      faultLabel: 'SPOOF LIVE',
      fixedLabel: 'DMARC LOCK',
      requiredItemId: 'spf-dkim-loupe',
      installSummary: 'Installed SPF/DKIM Loupe on MAIL-GW — spoofed traffic quarantined!',
    },
  },
  {
    id: 5,
    name: 'Level 5 — Citadel Core (Final Boss)',
    subtitle: 'Triple-Lock Override vs. The Backprop Leviathan',
    taskId: 'rpg-level-5',
    modeId: 'it-specialist-sim',
    accentColor: '#E85D4A',
    floorTheme: 'citadel',
    bossId: 'backprop-leviathan',
    bossName: 'BOSS: The Backprop Leviathan',
    bossHp: 3000,
    minionId: 'prompt-injection-wyrm',
    minionLabel: 'SQLi SLIME',
    minionCount: 6,
    xpReward: 1000,
    tokensReward: 500,
    rewardBadge: 'Principal AI Architect',
    lessonObjective: 'Combine all three production defenses: stable PyTorch gradients, parameterized SQL queries, and pinned MCP tool schema hashes.',
    whyItMatters: 'Shipping production AI safely requires stability, data isolation, and supply-chain verification together.',
    practicalTitle: 'Triple-Lock Override: zero_grad + SQL ? + MCP Hash',
    practicalWhy:
      'Final Apex Shield! Stabilize gradients with optimizer.zero_grad(), stop SQL injection with parameterized ?, and pin the verified MCP tool SHA-256 hash!',
    takeaway: 'Production AI systems need all three locks: stable training loops, parameterized DB queries, and pinned tool schemas.',
    collectibles: [
      {
        id: 'zerograd-chip',
        label: 'zero_grad() Chip',
        shortTag: 'ZERO_GRAD',
        x: 295,
        y: 430,
        color: '#E85D4A',
        conceptTitle: 'Clear Accumulated Gradients Every Step',
        plainEnglish: 'PyTorch sums gradients by default across backward() passes. Calling optimizer.zero_grad() stops exploding loss and NaN crashes.',
        commandHint: 'optimizer.zero_grad()',
        xpValue: 80,
      },
      {
        id: 'sql-param-shield',
        label: 'SQL ? Param Shield',
        shortTag: 'SQL PARAM',
        x: 560,
        y: 255,
        color: '#3CC7B5',
        conceptTitle: 'Parameterized SQL Stops Injection',
        plainEnglish: 'Never interpolate user text into SQL strings. Placeholders (?) keep inputs strictly as data so "\' OR 1=1 --" fails harmlessly.',
        commandHint: 'WHERE tenant_id = ?',
        xpValue: 80,
      },
      {
        id: 'mcp-sha-pin',
        label: 'MCP SHA-256 Pin',
        shortTag: 'MCP HASH',
        x: 560,
        y: 575,
        color: '#A855F7',
        conceptTitle: 'Pin Tool Schemas Against MCPTox',
        plainEnglish: 'Cryptographically hash-pinning MCP tool schemas blocks silent rug-pull edits that inject malicious agent instructions later.',
        commandHint: MCP_VERIFIED_HASH.slice(0, 22) + '…',
        xpValue: 80,
      },
    ],
    interactiveRack: {
      obstacleIndex: 0,
      label: 'CITADEL-CORE',
      faultLabel: 'UNLOCKED',
      fixedLabel: 'TRIPLE LOCK',
      requiredItemId: 'zerograd-chip',
      installSummary: 'Stabilized CITADEL-CORE training loop with optimizer.zero_grad()!',
    },
  },
];

export const RPG_UPGRADES: RpgUpgradeMeta[] = [
  {
    id: 'gauntlet',
    label: 'Gauntlet +25%',
    shortDesc: 'Boosts Neural Pulse bolt damage',
    cost: 120,
    maxLevel: 5,
  },
  {
    id: 'shield',
    label: 'Shield +50%',
    shortDesc: 'Longer PROMPT_SHIELD.SH & faster recharge',
    cost: 120,
    maxLevel: 4,
  },
  {
    id: 'drone',
    label: 'NEXUS-01 Rapid',
    shortDesc: 'Faster & stronger auto-support laser',
    cost: 160,
    maxLevel: 4,
  },
  {
    id: 'medkit',
    label: 'Nano-Heal',
    shortDesc: 'Restore +60% HP immediately',
    cost: 80,
    maxLevel: 99,
  },
];

export function computeHeroCombatStats(
  level: number,
  upgrades: Record<ActionRpgUpgradeId, number>,
): HeroCombatStats {
  const lvl = Math.max(1, Math.floor(level));
  const g = Math.max(0, upgrades.gauntlet ?? 0);
  const s = Math.max(0, upgrades.shield ?? 0);
  const d = Math.max(0, upgrades.drone ?? 0);
  return {
    maxHp: Math.round(140 + (lvl - 1) * 18 + s * 15),
    pulseDamage: Math.round((52 + (lvl - 1) * 6) * (1 + g * 0.25)),
    droneDps: Math.round((34 + (lvl - 1) * 4) * (1 + d * 0.35)),
    shieldDurationSec: Number((2.4 + (lvl - 1) * 0.1 + s * 1.2).toFixed(2)),
    moveSpeed: Math.min(340, Math.round(235 + (lvl - 1) * 4 + g * 4)),
  };
}

export function computeLevelMissionProgress(
  meta: ActionRpgLevelMeta,
  state: {
    collectedIds: string[];
    rackRepaired: boolean;
    shieldBroken: boolean;
    bossDefeated: boolean;
  },
): {
  steps: LevelMissionStep[];
  nextStepIndex: number;
  completedSteps: number;
  totalSteps: number;
} {
  const collected = new Set(state.collectedIds);
  const reqItem =
    meta.collectibles.find((c) => c.id === meta.interactiveRack.requiredItemId) ?? meta.collectibles[0];
  const hasReq = collected.has(reqItem.id);
  const allCollected = meta.collectibles.every((c) => collected.has(c.id));
  const collectedCount = meta.collectibles.filter((c) => collected.has(c.id)).length;

  const steps: LevelMissionStep[] = [
    {
      id: 'collect-primary',
      label: `Collect ${reqItem.label}`,
      detail: 'Walk right to grab the glowing tool drop on the floor.',
      done: hasReq,
    },
    {
      id: 'repair-rack',
      label: `Install into ${meta.interactiveRack.label} [E]`,
      detail: hasReq ? `Ready! Walk to ${meta.interactiveRack.label} or tap Repair below.` : `Requires ${reqItem.shortTag} first.`,
      done: state.rackRepaired,
    },
    {
      id: 'collect-all',
      label: `Gather Field Blueprints (${collectedCount}/3)`,
      detail: 'Each pickup unlocks a plain-English card & +80 XP.',
      done: allCollected,
    },
    {
      id: 'hack-terminal',
      label: 'Solve Practical Terminal [E]',
      detail: 'Complete the real CLI/code fix to shatter Boss Shield (-45% HP).',
      done: state.shieldBroken,
    },
    {
      id: 'defeat-boss',
      label: `Defeat ${meta.bossName}`,
      detail: `Claim +${meta.xpReward} XP, +${meta.tokensReward} TKN & unlock next level.`,
      done: state.bossDefeated,
    },
  ];

  const nextStepIndex = steps.findIndex((s) => !s.done);
  return {
    steps,
    nextStepIndex: nextStepIndex === -1 ? steps.length - 1 : nextStepIndex,
    completedSteps: steps.filter((s) => s.done).length,
    totalSteps: steps.length,
  };
}

export function createInitialBossFixState(): BossFixState {
  return {
    l1CablePatched: false,
    l1Ip: '192.168.1.99/24',
    l1Gateway: '192.168.1.1',
    l1RanIpAddr: false,
    l1RanPing: false,
    l2RanAuthLog: false,
    l2BlockedAttacker: false,
    l2ClosedPostgres: false,
    l3Code: INITIAL_L3_BUGGY_CODE,
    l4InspectedHeaders: false,
    l4QuarantinedPhish: false,
    l4CitationGuard: false,
    l4PromptGuard: false,
    l5ZeroGrad: false,
    l5SqlParameterized: false,
    l5McpHash: '',
  };
}

export function evaluateBossFix(
  levelNum: ActionRpgLevelId,
  state: BossFixState,
): { passed: boolean; checks: { label: string; ok: boolean }[] } {
  if (levelNum === 1) {
    const ipOk = state.l1Ip.trim() === '10.10.10.42/24' && state.l1Gateway.trim() === '10.10.10.1';
    const checks = [
      { label: 'Patch RJ45 cable (SW-PORT-3 ↔ eth0)', ok: state.l1CablePatched },
      { label: 'Inspect link with ip addr', ok: state.l1RanIpAddr },
      { label: 'Set VLAN-10 IP 10.10.10.42/24 & GW 10.10.10.1', ok: ipOk },
      { label: 'Verify gateway with ping 10.10.10.1', ok: state.l1RanPing && state.l1CablePatched && ipOk },
    ];
    return { passed: checks.every((c) => c.ok), checks };
  }

  if (levelNum === 2) {
    const checks = [
      { label: 'Inspect SSH flood in tail /var/log/auth.log', ok: state.l2RanAuthLog },
      { label: 'Ban brute-forcer: ufw deny from 203.0.113.77', ok: state.l2BlockedAttacker },
      { label: 'Close public Postgres: ufw deny 5432/tcp', ok: state.l2ClosedPostgres },
    ];
    return { passed: checks.every((c) => c.ok), checks };
  }

  if (levelNum === 3) {
    const code = state.l3Code;
    const checks = [
      { label: 'Declare async def chat_endpoint', ok: /async\s+def\s+chat_endpoint/.test(code) },
      { label: 'Replace time.sleep with await asyncio.sleep', ok: !/time\.sleep\s*\(/.test(code) && /await\s+asyncio\.sleep\s*\(/.test(code) },
      { label: 'Replace requests.get with await httpx.AsyncClient', ok: !/requests\.get\s*\(/.test(code) && /AsyncClient/.test(code) && /await\s+client\.get|await\s+resp/.test(code) },
    ];
    return { passed: checks.every((c) => c.ok), checks };
  }

  if (levelNum === 4) {
    const checks = [
      { label: 'Inspect raw SPF / DKIM / DMARC headers', ok: state.l4InspectedHeaders },
      { label: 'Quarantine spoofed paypa1-verify.example email', ok: state.l4QuarantinedPhish },
      { label: 'Enable RAG Citation Verification', ok: state.l4CitationGuard },
      { label: 'Enable Indirect Prompt-Injection Guard', ok: state.l4PromptGuard },
    ];
    return { passed: checks.every((c) => c.ok), checks };
  }

  const hashOk = state.l5McpHash.trim().toLowerCase() === MCP_VERIFIED_HASH.toLowerCase();
  const checks = [
    { label: 'Lock 1: Add optimizer.zero_grad() before backward()', ok: state.l5ZeroGrad },
    { label: 'Lock 2: Parameterize SQL query with ? placeholder', ok: state.l5SqlParameterized },
    { label: `Lock 3: Pin MCP SHA-256 hash (${MCP_VERIFIED_HASH.slice(0, 14)}…)`, ok: hashOk },
  ];
  return { passed: checks.every((c) => c.ok), checks };
}
