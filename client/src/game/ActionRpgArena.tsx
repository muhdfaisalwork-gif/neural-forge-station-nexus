import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Coins,
  Cpu,
  Flame,
  GraduationCap,
  Heart,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Terminal,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  ACTION_RPG_LEVELS,
  PATCHED_L3_ASYNC_CODE,
  RPG_UPGRADES,
  computeHeroCombatStats,
  computeLevelMissionProgress,
  createInitialBossFixState,
  evaluateBossFix,
  type ActionRpgLevelId,
  type ActionRpgUpgradeId,
  type BossFixState,
  type LevelCollectible,
} from '@shared/actionRpgLevels';
import { MCP_VERIFIED_HASH } from '@shared/practicalSimEngine';
import type { ArchitectStats, ThreatEntityId } from '@shared/rpgData';
import type { ArcadeModeId, PracticalCompletionRecord } from '@shared/types';
import { ArchitectPortrait, drawArchitect, drawNexusDrone, type ArchitectPose } from '@client/game/characterRig';
import { drawThreatEntity } from '@client/game/enemyRigs';
import { VirtualJoystick } from '@client/game/VirtualJoystick';
import { audioEngine } from '@client/audio/audioEngine';
import { MissionLevelUpModal, type LevelUpCelebration } from '@client/arcade/MissionLevelUpModal';
import type { PracticalCompleteCallbackResult } from '@client/arcade/ArcadeHubView';

interface ActionRpgArenaProps {
  stats: ArchitectStats;
  practicalCompletions: PracticalCompletionRecord[];
  reducedMotion: boolean;
  onCompletePractical: (payload: {
    taskId: string;
    modeId: ArcadeModeId;
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }) => Promise<PracticalCompleteCallbackResult>;
  onBack: () => void;
  onOpenLoadout: () => void;
  onOpenSkillTree: () => void;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  damage: number;
  parried?: boolean;
  color: string;
  life: number;
  radius: number;
}

interface Enemy {
  id: number;
  threatId: ThreatEntityId;
  isBoss: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  shootCd: number;
  telegraph: number;
  hitFlash: number;
  shielded: boolean;
}

interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'xp' | 'token' | 'hp';
  value: number;
  age: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

interface HudSnapshot {
  hp: number;
  maxHp: number;
  shieldEnergy: number;
  shieldMax: number;
  shieldActive: boolean;
  phase: 'minions' | 'boss' | 'cleared';
  minionsLeft: number;
  bossHp: number;
  bossMaxHp: number;
  bossShielded: boolean;
  bossAwake: boolean;
  shieldBroken: boolean;
  sessionXp: number;
  sessionTokens: number;
  kills: number;
  parries: number;
  defeated: boolean;
  nearRack: boolean;
}

const ARENA_W = 1440;
const ARENA_H = 860;
const TERM_POS = { x: 760, y: 430 };
const PORTAL_POS = { x: 1320, y: 430 };

const OBSTACLES: Obstacle[] = [
  { x: 340, y: 200, w: 96, h: 52, label: 'RACK-A' },
  { x: 340, y: 608, w: 96, h: 52, label: 'RACK-B' },
  { x: 960, y: 200, w: 96, h: 52, label: 'FW-NODE' },
  { x: 960, y: 608, w: 96, h: 52, label: 'DB-01' },
];

const IS_TEXT_TARGET = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return true;
  return Boolean(el.closest('.cm-editor'));
};

export const ActionRpgArena: React.FC<ActionRpgArenaProps> = ({
  stats,
  practicalCompletions,
  reducedMotion,
  onCompletePractical,
  onBack,
  onOpenLoadout,
  onOpenSkillTree,
}) => {
  const [levelId, setLevelId] = useState<ActionRpgLevelId>(1);
  const [cozyMode, setCozyMode] = useState(true);
  const [mobileTab, setMobileTab] = useState<'arena' | 'guide'>('arena');
  const [upgrades, setUpgrades] = useState<Record<ActionRpgUpgradeId, number>>({
    gauntlet: 0,
    shield: 0,
    drone: 0,
    medkit: 0,
  });
  const [spentTokens, setSpentTokens] = useState(0);
  const [collectedIds, setCollectedIds] = useState<string[]>([]);
  const [rackRepaired, setRackRepaired] = useState(false);
  const [selectedKnowledgeId, setSelectedKnowledgeId] = useState<string | null>(null);
  const [hackOpen, setHackOpen] = useState(false);
  const [fixState, setFixState] = useState<BossFixState>(() => createInitialBossFixState());
  const [l1Log, setL1Log] = useState<string[]>([
    'eth0: NO-CARRIER  inet 192.168.1.99/24 — Boss shield powered by wrong VLAN!',
  ]);
  const [l2Log, setL2Log] = useState<string[]>([
    '[SOC ALERT] Active SSH brute-force detected on gateway. Inspect auth.log.',
  ]);
  const [celebration, setCelebration] = useState<LevelUpCelebration | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const levelMeta = useMemo(
    () => ACTION_RPG_LEVELS.find((l) => l.id === levelId) ?? ACTION_RPG_LEVELS[0],
    [levelId],
  );
  const clearedIds = useMemo(
    () => new Set(practicalCompletions.map((c) => c.taskId)),
    [practicalCompletions],
  );

  const effectiveLevel = stats.level;
  const combatStats = useMemo(
    () => computeHeroCombatStats(effectiveLevel, upgrades),
    [effectiveLevel, upgrades],
  );
  const fixEval = useMemo(() => evaluateBossFix(levelId, fixState), [fixState, levelId]);

  const [hud, setHud] = useState<HudSnapshot>({
    hp: combatStats.maxHp,
    maxHp: combatStats.maxHp,
    shieldEnergy: combatStats.shieldDurationSec,
    shieldMax: combatStats.shieldDurationSec,
    shieldActive: false,
    phase: 'minions',
    minionsLeft: levelMeta.minionCount,
    bossHp: levelMeta.bossHp,
    bossMaxHp: levelMeta.bossHp,
    bossShielded: false,
    bossAwake: false,
    shieldBroken: false,
    sessionXp: 0,
    sessionTokens: 0,
    kills: 0,
    parries: 0,
    defeated: false,
    nearRack: false,
  });

  const missionProgress = useMemo(
    () =>
      computeLevelMissionProgress(levelMeta, {
        collectedIds,
        rackRepaired,
        shieldBroken: hud.shieldBroken,
        bossDefeated: hud.phase === 'cleared',
      }),
    [collectedIds, hud.phase, hud.shieldBroken, levelMeta, rackRepaired],
  );

  const activeKnowledgeItem: LevelCollectible | null = useMemo(() => {
    if (selectedKnowledgeId) {
      return levelMeta.collectibles.find((c) => c.id === selectedKnowledgeId) ?? null;
    }
    const lastId = collectedIds[collectedIds.length - 1];
    return levelMeta.collectibles.find((c) => c.id === lastId) ?? null;
  }, [collectedIds, levelMeta.collectibles, selectedKnowledgeId]);

  const hasRequiredRackItem = collectedIds.includes(levelMeta.interactiveRack.requiredItemId);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 790, h: 460 });
  const keysRef = useRef<Set<string>>(new Set());
  const stickRef = useRef({ x: 0, y: 0 });
  const mouseWorldRef = useRef<{ x: number; y: number } | null>(null);
  const mouseDownRef = useRef(false);
  const pausedRef = useRef(false);
  const cozyModeRef = useRef(cozyMode);
  const combatStatsRef = useRef(combatStats);
  const levelMetaRef = useRef(levelMeta);
  const reducedMotionRef = useRef(reducedMotion);
  const mobileShieldRef = useRef(false);
  const collectedRef = useRef<Set<string>>(new Set());
  const rackRepairedRef = useRef(false);

  useEffect(() => {
    combatStatsRef.current = combatStats;
  }, [combatStats]);
  useEffect(() => {
    levelMetaRef.current = levelMeta;
  }, [levelMeta]);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);
  useEffect(() => {
    cozyModeRef.current = cozyMode;
  }, [cozyMode]);
  useEffect(() => {
    pausedRef.current = hackOpen || Boolean(celebration);
  }, [celebration, hackOpen]);

  const simRef = useRef<{
    player: {
      x: number;
      y: number;
      facing: 1 | -1;
      hp: number;
      shieldEnergy: number;
      shieldActive: boolean;
      fireCd: number;
      dashCd: number;
      dashTimer: number;
      dashVx: number;
      dashVy: number;
      invuln: number;
      pose: ArchitectPose;
    };
    drone: { x: number; y: number; fireCd: number; beamTimer: number; targetX: number; targetY: number };
    cam: { x: number; y: number };
    enemies: Enemy[];
    bullets: Bullet[];
    orbs: Orb[];
    particles: Particle[];
    texts: FloatingText[];
    time: number;
    shake: number;
    overloadBeamTimer: number;
    overloadTargetX: number;
    overloadTargetY: number;
    phase: 'minions' | 'boss' | 'cleared';
    shieldBroken: boolean;
    bossDefeatedTriggered: boolean;
    sessionXp: number;
    sessionTokens: number;
    kills: number;
    parries: number;
    defeated: boolean;
    lastHudPush: number;
  }>({
    player: {
      x: 200,
      y: 430,
      facing: 1,
      hp: combatStats.maxHp,
      shieldEnergy: combatStats.shieldDurationSec,
      shieldActive: false,
      fireCd: 0,
      dashCd: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      invuln: 0,
      pose: 'idle',
    },
    drone: { x: 165, y: 380, fireCd: 0.4, beamTimer: 0, targetX: 0, targetY: 0 },
    cam: { x: 0, y: 0 },
    enemies: [],
    bullets: [],
    orbs: [],
    particles: [],
    texts: [],
    time: 0,
    shake: 0,
    overloadBeamTimer: 0,
    overloadTargetX: 0,
    overloadTargetY: 0,
    phase: 'minions',
    shieldBroken: false,
    bossDefeatedTriggered: false,
    sessionXp: 0,
    sessionTokens: 0,
    kills: 0,
    parries: 0,
    defeated: false,
    lastHudPush: 0,
  });

  const flashBanner = useCallback((msg: string) => {
    setBannerMsg(msg);
  }, []);

  const spawnMinions = useCallback((meta: typeof levelMeta) => {
    const list: Enemy[] = [];
    const baseHp = 95 + meta.id * 42;
    for (let i = 0; i < meta.minionCount; i++) {
      const ang = (Math.PI * 2 * i) / meta.minionCount;
      let sx = Math.max(490, Math.min(ARENA_W - 140, 860 + Math.cos(ang) * 215));
      let sy = Math.max(120, Math.min(ARENA_H - 120, 430 + Math.sin(ang) * 195));
      for (const ob of OBSTACLES) {
        if (sx > ob.x - 46 && sx < ob.x + ob.w + 46 && sy > ob.y - 46 && sy < ob.y + ob.h + 46) {
          sy = ob.y < ARENA_H / 2 ? ob.y + ob.h + 60 : ob.y - 60;
        }
      }
      list.push({
        id: i + 1,
        threatId: meta.minionId,
        isBoss: false,
        x: sx,
        y: sy,
        hp: baseHp,
        maxHp: baseHp,
        speed: 62 + meta.id * 7,
        radius: 24,
        shootCd: 1.5 + i * 0.45,
        telegraph: 0,
        hitFlash: 0,
        shielded: false,
      });
    }
    return list;
  }, []);

  const spawnBoss = useCallback((meta: typeof levelMeta, _alreadyBroken = false): Enemy => {
    return {
      id: 999,
      threatId: meta.bossId,
      isBoss: true,
      x: 1120,
      y: 430,
      hp: meta.bossHp,
      maxHp: meta.bossHp,
      speed: 72 + meta.id * 6,
      radius: 40,
      shootCd: 1.3,
      telegraph: 0,
      hitFlash: 0,
      shielded: false,
    };
  }, []);

  const initLevel = useCallback(
    (targetId: ActionRpgLevelId) => {
      const meta = ACTION_RPG_LEVELS.find((l) => l.id === targetId) ?? ACTION_RPG_LEVELS[0];
      const cs = combatStatsRef.current;
      const s = simRef.current;
      s.player = {
        x: 200,
        y: 430,
        facing: 1,
        hp: cs.maxHp,
        shieldEnergy: cs.shieldDurationSec,
        shieldActive: false,
        fireCd: 0,
        dashCd: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        invuln: 0.6,
        pose: 'idle',
      };
      s.drone = { x: 165, y: 380, fireCd: 0.4, beamTimer: 0, targetX: 0, targetY: 0 };
      s.enemies = spawnMinions(meta);
      s.bullets = [];
      s.orbs = [];
      s.particles = [];
      s.texts = [];
      s.phase = 'minions';
      s.shieldBroken = false;
      s.bossDefeatedTriggered = false;
      s.defeated = false;
      s.shake = 0;
      s.overloadBeamTimer = 0;
      collectedRef.current = new Set();
      rackRepairedRef.current = false;
      setCollectedIds([]);
      setRackRepaired(false);
      setSelectedKnowledgeId(null);
      setHackOpen(false);
      setCelebration(null);
      setFixState(createInitialBossFixState());
      setL1Log(['eth0: NO-CARRIER  inet 192.168.1.99/24 — Boss shield powered by wrong VLAN!']);
      setL2Log(['[SOC ALERT] Active SSH brute-force detected on gateway. Inspect auth.log.']);
      const reqItem =
        meta.collectibles.find((c) => c.id === meta.interactiveRack.requiredItemId) ?? meta.collectibles[0];
      flashBanner(`STEP 1: Grab ${reqItem.label} (gold arrow) to repair ${meta.interactiveRack.label}!`);
      setHud((prev) => ({
        ...prev,
        hp: cs.maxHp,
        maxHp: cs.maxHp,
        shieldEnergy: cs.shieldDurationSec,
        shieldMax: cs.shieldDurationSec,
        phase: 'minions',
        minionsLeft: s.enemies.length,
        bossHp: meta.bossHp,
        bossMaxHp: meta.bossHp,
        bossShielded: false,
        bossAwake: false,
        shieldBroken: false,
        defeated: false,
        nearRack: false,
      }));
    },
    [flashBanner, spawnMinions],
  );

  useEffect(() => {
    initLevel(levelId);
  }, [initLevel, levelId]);

  const handleRepairRack = useCallback(() => {
    const meta = levelMetaRef.current;
    if (rackRepairedRef.current) return;
    if (!collectedRef.current.has(meta.interactiveRack.requiredItemId)) {
      const req = meta.collectibles.find((c) => c.id === meta.interactiveRack.requiredItemId);
      flashBanner(`Grab ${req?.label ?? 'the required item'} first!`);
      audioEngine.play('alert');
      return;
    }
    rackRepairedRef.current = true;
    setRackRepaired(true);
    const s = simRef.current;
    const rack = OBSTACLES[meta.interactiveRack.obstacleIndex];
    const rx = rack.x + rack.w / 2;
    const ry = rack.y + rack.h / 2;
    s.sessionXp += 120;
    s.sessionTokens += 50;
    s.shake = 7;
    s.texts.push({ x: rx, y: ry - 36, text: `+120 XP · ${meta.interactiveRack.fixedLabel}!`, color: '#3CC7B5', life: 1.8 });
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      s.particles.push({ x: rx, y: ry, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, color: i % 2 === 0 ? '#3CC7B5' : '#00E5FF', life: 0.55, maxLife: 0.55, size: 4 });
    }
    // Shock active minions when infrastructure stabilizes!
    for (const e of s.enemies) {
      if (!e.isBoss && !e.shielded) {
        const dmg = Math.round(e.maxHp * 0.25);
        e.hp -= dmg;
        e.hitFlash = 1;
        s.texts.push({ x: e.x, y: e.y - 50, text: `-${dmg} RACK SHOCK`, color: '#00E5FF', life: 0.9 });
      }
    }
    if (meta.id === 1) {
      setFixState((st) => ({ ...st, l1CablePatched: true }));
      setL1Log((l) => [...l, '[RACK-A] Patched RJ45 Cat6 cable: SW-PORT-3 ↔ eth0 (1000Mb/s UP)']);
    }
    audioEngine.play('victory');
    flashBanner(`${meta.interactiveRack.installSummary}`);
  }, [flashBanner]);

  const firePulse = useCallback(() => {
    const s = simRef.current;
    if (pausedRef.current || s.defeated || s.player.fireCd > 0) return;
    const cs = combatStatsRef.current;
    let aimX = s.player.facing;
    let aimY = 0;

    if (mouseWorldRef.current) {
      const dx = mouseWorldRef.current.x - s.player.x;
      const dy = mouseWorldRef.current.y - (s.player.y - 26);
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        aimX = dx / len;
        aimY = dy / len;
      }
    } else if (s.enemies.length > 0) {
      let best = s.enemies[0];
      let bestD = Infinity;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - s.player.x, e.y - s.player.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      const dx = best.x - s.player.x;
      const dy = best.y - 24 - (s.player.y - 26);
      const len = Math.hypot(dx, dy) || 1;
      aimX = dx / len;
      aimY = dy / len;
    }

    s.player.facing = aimX >= 0 ? 1 : -1;
    s.player.fireCd = 0.19;
    s.bullets.push({
      x: s.player.x + s.player.facing * 20,
      y: s.player.y - 28,
      vx: aimX * 640,
      vy: aimY * 640,
      fromPlayer: true,
      damage: cs.pulseDamage,
      color: '#00E5FF',
      life: 1.4,
      radius: 7,
    });
    audioEngine.play('beam', 1.15);
  }, []);

  const triggerDash = useCallback(() => {
    const s = simRef.current;
    if (pausedRef.current || s.defeated || s.player.dashCd > 0) return;
    let dx = stickRef.current.x;
    let dy = stickRef.current.y;
    if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) dx -= 1;
    if (keysRef.current.has('d') || keysRef.current.has('arrowright')) dx += 1;
    if (keysRef.current.has('w') || keysRef.current.has('arrowup')) dy -= 1;
    if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len < 0.05) {
      dx = s.player.facing;
      dy = 0;
    } else {
      dx /= len;
      dy /= len;
    }
    s.player.dashVx = dx * 690;
    s.player.dashVy = dy * 690;
    s.player.dashTimer = 0.16;
    s.player.invuln = 0.34;
    s.player.dashCd = 1.15;
    audioEngine.play('toggle', 1.3);
    for (let i = 0; i < 8; i++) {
      s.particles.push({
        x: s.player.x,
        y: s.player.y - 20,
        vx: -dx * (60 + Math.random() * 110) + (Math.random() - 0.5) * 60,
        vy: -dy * (60 + Math.random() * 110) + (Math.random() - 0.5) * 60,
        color: '#00E5FF',
        life: 0.32,
        maxLife: 0.32,
        size: 4,
      });
    }
  }, []);

  const openHackModal = useCallback(() => {
    const s = simRef.current;
    if (s.defeated || s.phase === 'cleared') return;
    if (levelMetaRef.current.id === 1 && rackRepairedRef.current) {
      setFixState((st) => (st.l1CablePatched ? st : { ...st, l1CablePatched: true }));
    }
    audioEngine.play('interact');
    keysRef.current.clear();
    mouseDownRef.current = false;
    setHackOpen(true);
  }, []);

  const handleSmartInteract = useCallback(() => {
    const s = simRef.current;
    const meta = levelMetaRef.current;
    const rack = OBSTACLES[meta.interactiveRack.obstacleIndex];
    const dRack = Math.hypot(s.player.x - (rack.x + rack.w / 2), s.player.y - (rack.y + rack.h / 2));
    if (!rackRepairedRef.current && dRack < 130 && collectedRef.current.has(meta.interactiveRack.requiredItemId)) {
      handleRepairRack();
      return;
    }
    openHackModal();
  }, [handleRepairRack, openHackModal]);

  const triggerBossVictory = useCallback(
    (bossX: number, bossY: number) => {
      const s = simRef.current;
      if (s.bossDefeatedTriggered) return;
      s.bossDefeatedTriggered = true;
      s.phase = 'cleared';
      s.bullets = s.bullets.filter((b) => b.fromPlayer);
      s.player.pose = 'victory';
      s.shake = 14;
      audioEngine.play('boss_clear');

      const meta = levelMetaRef.current;
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        s.orbs.push({
          x: bossX,
          y: bossY - 24,
          vx: Math.cos(a) * (100 + Math.random() * 130),
          vy: Math.sin(a) * (100 + Math.random() * 130),
          kind: i % 3 === 0 ? 'token' : 'xp',
          value: i % 3 === 0 ? 15 : 25,
          age: 0,
        });
      }
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 260;
        s.particles.push({
          x: bossX,
          y: bossY - 24,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: i % 2 === 0 ? '#3CC7B5' : '#F2A65A',
          life: 0.75 + Math.random() * 0.4,
          maxLife: 1.1,
          size: 4 + Math.random() * 4,
        });
      }
      s.texts.push({ x: bossX, y: bossY - 70, text: 'BOSS DEFEATED!', color: '#F2A65A', life: 2.2 });

      void onCompletePractical({
        taskId: meta.taskId,
        modeId: meta.modeId,
        xpEarned: meta.xpReward,
        tokensEarned: meta.tokensReward,
        rewardBadge: meta.rewardBadge,
      }).then((res) => {
        setCelebration({
          taskTitle: `${meta.name}: ${meta.bossName}`,
          rewardBadge: meta.rewardBadge,
          takeaway: meta.takeaway,
          xpEarned: meta.xpReward,
          tokensEarned: meta.tokensReward,
          leveledUp: res.leveledUp,
          prevLevel: res.prevLevel,
          newLevel: res.newLevel,
          newlyCompleted: res.newlyCompleted,
          floorCleared: meta.id < 5,
          nextFloorLabel: meta.id < 5 ? `Level ${meta.id + 1}` : undefined,
        });
      });
    },
    [onCompletePractical],
  );

  const handleShatterShield = () => {
    if (!fixEval.passed) return;
    const s = simRef.current;
    const meta = levelMetaRef.current;
    setHackOpen(false);
    s.shieldBroken = true;

    if (s.phase === 'minions') {
      s.enemies = [spawnBoss(meta, true)];
      s.phase = 'boss';
    }
    const boss = s.enemies.find((e) => e.isBoss);
    if (boss) {
      boss.shielded = false;
      const nukeDmg = Math.round(boss.maxHp * 0.45);
      boss.hp = Math.max(120, boss.hp - nukeDmg);
      boss.hitFlash = 1;
      s.overloadBeamTimer = 1.05;
      s.overloadTargetX = boss.x;
      s.overloadTargetY = boss.y - 26;
      s.shake = 12;
      s.texts.push({
        x: boss.x,
        y: boss.y - 76,
        text: `SHIELD SHATTERED! -${nukeDmg}`,
        color: '#00E5FF',
        life: 1.9,
      });
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        s.particles.push({
          x: boss.x,
          y: boss.y - 26,
          vx: Math.cos(a) * (100 + Math.random() * 190),
          vy: Math.sin(a) * (100 + Math.random() * 190),
          color: i % 2 === 0 ? '#00E5FF' : '#F2A65A',
          life: 0.65,
          maxLife: 0.65,
          size: 4 + Math.random() * 3,
        });
      }
    }
    audioEngine.play('boss_clear');
    flashBanner('SHIELD SHATTERED! Finish off the Boss with Neural Pulses!');
  };

  const handleBuyUpgrade = (id: ActionRpgUpgradeId) => {
    const meta = RPG_UPGRADES.find((u) => u.id === id);
    if (!meta) return;
    const avail = stats.tokens + hud.sessionTokens - spentTokens;
    const cur = upgrades[id] ?? 0;
    if (avail < meta.cost || cur >= meta.maxLevel) return;
    setSpentTokens((t) => t + meta.cost);
    if (id === 'medkit') {
      const s = simRef.current;
      const heal = Math.round(combatStatsRef.current.maxHp * 0.6);
      s.player.hp = Math.min(combatStatsRef.current.maxHp, s.player.hp + heal);
      s.texts.push({ x: s.player.x, y: s.player.y - 54, text: `+${heal} HP`, color: '#3CC7B5', life: 1.2 });
      audioEngine.play('pass');
    } else {
      setUpgrades((prev) => ({ ...prev, [id]: prev[id] + 1 }));
      audioEngine.play('victory');
      flashBanner(`Upgraded ${meta.label}!`);
    }
  };

  // Keyboard bindings
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (IS_TEXT_TARGET(e.target)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (!pausedRef.current) e.preventDefault();
      }
      keysRef.current.add(k);
      if (k === ' ') firePulse();
      if (k === 'q') triggerDash();
      if (k === 'e' && !pausedRef.current) handleSmartInteract();
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    const onBlur = () => {
      keysRef.current.clear();
      mouseDownRef.current = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [firePulse, handleSmartInteract, triggerDash]);

  // Main 60 FPS Simulation + Render Loop
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = w < 640 ? 375 : 535;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { w, h };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;
      const cs = combatStatsRef.current;
      const meta = levelMetaRef.current;
      const rm = reducedMotionRef.current;
      const cozy = cozyModeRef.current;
      const { w, h } = sizeRef.current;

      if (!document.hidden && !pausedRef.current && !s.defeated) {
        s.time += dt;
        s.shake = Math.max(0, s.shake - dt * 28);
        s.overloadBeamTimer = Math.max(0, s.overloadBeamTimer - dt);
        s.player.fireCd = Math.max(0, s.player.fireCd - dt);
        s.player.dashCd = Math.max(0, s.player.dashCd - dt);
        s.player.invuln = Math.max(0, s.player.invuln - dt);

        // Shield activation (Shift or mobile button)
        const wantShield = keysRef.current.has('shift') || mobileShieldRef.current;
        if (wantShield && s.player.shieldEnergy > 0.08) {
          s.player.shieldActive = true;
          s.player.shieldEnergy = Math.max(0, s.player.shieldEnergy - dt);
        } else {
          s.player.shieldActive = false;
          s.player.shieldEnergy = Math.min(cs.shieldDurationSec, s.player.shieldEnergy + dt * 0.72);
        }

        // Player movement
        let mx = stickRef.current.x;
        let my = stickRef.current.y;
        if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) mx -= 1;
        if (keysRef.current.has('d') || keysRef.current.has('arrowright')) mx += 1;
        if (keysRef.current.has('w') || keysRef.current.has('arrowup')) my -= 1;
        if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) my += 1;

        if (s.player.dashTimer > 0) {
          s.player.dashTimer = Math.max(0, s.player.dashTimer - dt);
          s.player.x += s.player.dashVx * dt;
          s.player.y += s.player.dashVy * dt;
        } else if (Math.hypot(mx, my) > 0.08) {
          const len = Math.hypot(mx, my);
          const spd = s.player.shieldActive ? cs.moveSpeed * 0.72 : cs.moveSpeed;
          s.player.x += (mx / len) * spd * dt;
          s.player.y += (my / len) * spd * dt;
          if (Math.abs(mx) > 0.06) s.player.facing = mx >= 0 ? 1 : -1;
          s.player.pose = s.player.shieldActive ? 'shield' : 'run';
        } else {
          s.player.pose = s.phase === 'cleared' ? 'victory' : s.player.shieldActive ? 'shield' : 'idle';
        }

        if (mouseDownRef.current || keysRef.current.has(' ')) {
          firePulse();
        }

        // Clamp hero to arena & push cleanly out of server rack obstacles
        s.player.x = Math.max(46, Math.min(ARENA_W - 46, s.player.x));
        s.player.y = Math.max(76, Math.min(ARENA_H - 36, s.player.y));
        for (const ob of OBSTACLES) {
          const cx = Math.max(ob.x, Math.min(ob.x + ob.w, s.player.x));
          const cy = Math.max(ob.y, Math.min(ob.y + ob.h, s.player.y));
          const dx = s.player.x - cx;
          const dy = s.player.y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < 22) {
            const nx = dist > 0.01 ? dx / dist : 0;
            const ny = dist > 0.01 ? dy / dist : 1;
            s.player.x = cx + nx * 22;
            s.player.y = cy + ny * 22;
          }
        }

        // Physical Collectible Pickups!
        for (const item of meta.collectibles) {
          if (collectedRef.current.has(item.id)) continue;
          if (Math.hypot(s.player.x - item.x, s.player.y - 18 - item.y) < 52) {
            collectedRef.current.add(item.id);
            const nextList = Array.from(collectedRef.current);
            setCollectedIds(nextList);
            setSelectedKnowledgeId(item.id);
            s.sessionXp += item.xpValue;
            s.sessionTokens += 30;
            s.texts.push({ x: item.x, y: item.y - 26, text: `+${item.xpValue} XP · ${item.shortTag}!`, color: item.color, life: 1.8 });
            for (let i = 0; i < 14; i++) {
              const a = Math.random() * Math.PI * 2;
              s.particles.push({ x: item.x, y: item.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, color: item.color, life: 0.45, maxLife: 0.45, size: 4 });
            }
            audioEngine.play('pass', 1.25);
            if (item.id === meta.interactiveRack.requiredItemId && !rackRepairedRef.current) {
              flashBanner(`GOT ${item.label}! Next: Install into ${meta.interactiveRack.label} [E]!`);
            } else {
              flashBanner(`LEARNED: ${item.conceptTitle}`);
            }
          }
        }

        // NEXUS-01 drone hover + auto-laser support
        const targetDroneX = s.player.x - s.player.facing * 40;
        const targetDroneY = s.player.y - 54;
        s.drone.x += (targetDroneX - s.drone.x) * Math.min(1, dt * 7);
        s.drone.y += (targetDroneY - s.drone.y) * Math.min(1, dt * 7);
        s.drone.beamTimer = Math.max(0, s.drone.beamTimer - dt);
        s.drone.fireCd -= dt;
        if (s.drone.fireCd <= 0 && s.enemies.length > 0) {
          let best = s.enemies[0];
          let bestD = Infinity;
          for (const e of s.enemies) {
            const d = Math.hypot(e.x - s.drone.x, e.y - s.drone.y);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          if (bestD < 520) {
            s.drone.fireCd = Math.max(0.32, 0.9 - upgrades.drone * 0.14);
            s.drone.beamTimer = 0.16;
            s.drone.targetX = best.x;
            s.drone.targetY = best.y - 24;
            if (!best.shielded) {
              const dDmg = Math.round(cs.droneDps * 0.65);
              best.hp -= dDmg;
              best.hitFlash = 0.6;
              s.texts.push({ x: best.x + (Math.random() - 0.5) * 16, y: best.y - 46, text: `-${dDmg}`, color: '#3CC7B5', life: 0.6 });
            }
          }
        }

        // Enemy AI + telegraphed attacks (respects Cozy Learn Mode!)
        const speedMul = cozy ? 0.62 : 1;
        const dmgMul = cozy ? 0.45 : 1;
        for (const e of s.enemies) {
          e.hitFlash = Math.max(0, e.hitFlash - dt * 3.5);
          const dx = s.player.x - e.x;
          const dy = s.player.y - e.y;
          const dist = Math.hypot(dx, dy) || 1;
          const desiredDist = e.isBoss ? 250 : 210;
          if (dist > desiredDist) {
            e.x += (dx / dist) * e.speed * speedMul * dt;
            e.y += (dy / dist) * e.speed * speedMul * dt;
          } else if (dist < desiredDist - 55) {
            e.x -= (dx / dist) * e.speed * 0.5 * speedMul * dt;
            e.y -= (dy / dist) * e.speed * 0.5 * speedMul * dt;
          } else {
            e.x += (-dy / dist) * e.speed * 0.3 * speedMul * Math.sin(s.time * 1.4 + e.id) * dt;
            e.y += (dx / dist) * e.speed * 0.3 * speedMul * Math.sin(s.time * 1.4 + e.id) * dt;
          }
          e.x = Math.max(60, Math.min(ARENA_W - 60, e.x));
          e.y = Math.max(90, Math.min(ARENA_H - 50, e.y));

          // Push enemies cleanly outside tactical server racks
          for (const ob of OBSTACLES) {
            const cx = Math.max(ob.x, Math.min(ob.x + ob.w, e.x));
            const cy = Math.max(ob.y, Math.min(ob.y + ob.h, e.y));
            const odx = e.x - cx;
            const ody = e.y - cy;
            const od = Math.hypot(odx, ody);
            if (od < e.radius + 10) {
              const nx = od > 0.01 ? odx / od : 0;
              const ny = od > 0.01 ? ody / od : 1;
              e.x = cx + nx * (e.radius + 10);
              e.y = cy + ny * (e.radius + 10);
            }
          }

          if (e.isBoss && !s.shieldBroken && !e.shielded && e.hp <= e.maxHp * 0.55) {
            e.shielded = true;
            s.texts.push({ x: e.x, y: e.y - 78, text: 'SHIELDED! HACK [E]', color: '#F2A65A', life: 2.0 });
            audioEngine.play('alert');
            flashBanner('Boss raised Corruption Shield! Press [E] or tap HACK TERMINAL to break it!');
          }

          if (e.telegraph > 0) {
            e.telegraph -= dt;
            if (e.telegraph <= 0) {
              const ang = Math.atan2(s.player.y - 24 - (e.y - 22), s.player.x - e.x);
              const count = e.isBoss ? (cozy ? 2 : 3) : 1;
              for (let k = 0; k < count; k++) {
                const spread = count === 1 ? 0 : (k - (count - 1) / 2) * 0.24;
                const spd = (e.isBoss ? 280 : 220) * (cozy ? 0.72 : 1);
                s.bullets.push({
                  x: e.x,
                  y: e.y - 22,
                  vx: Math.cos(ang + spread) * spd,
                  vy: Math.sin(ang + spread) * spd,
                  fromPlayer: false,
                  damage: Math.max(4, Math.round((e.isBoss ? 18 : 11) * dmgMul)),
                  color: e.isBoss ? '#A855F7' : '#E85D4A',
                  life: 2.8,
                  radius: e.isBoss ? 8 : 6,
                });
              }
            }
          } else {
            e.shootCd -= dt;
            if (e.shootCd <= 0 && dist < 740) {
              e.telegraph = cozy ? 0.65 : 0.46;
              e.shootCd = (e.isBoss ? Math.max(1.2, 2.0 - meta.id * 0.12) : 2.3 + Math.random() * 0.9) * (cozy ? 1.55 : 1);
            }
          }
        }

        // Bullets update & collisions
        const nextBullets: Bullet[] = [];
        for (const b of s.bullets) {
          b.life -= dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.life <= 0 || b.x < 0 || b.x > ARENA_W || b.y < 0 || b.y > ARENA_H) continue;

          if (!b.fromPlayer && OBSTACLES.some((o) => b.x > o.x && b.x < o.x + o.w && b.y > o.y && b.y < o.y + o.h)) {
            s.particles.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, color: b.color, life: 0.25, maxLife: 0.25, size: 3 });
            continue;
          }

          if (b.fromPlayer) {
            let hit = false;
            for (const e of s.enemies) {
              if (Math.hypot(b.x - e.x, b.y - (e.y - 24)) < e.radius + b.radius) {
                hit = true;
                if (e.shielded) {
                  s.texts.push({ x: e.x, y: e.y - 62, text: 'BLOCKED! HACK [E]', color: '#F2A65A', life: 0.75 });
                  audioEngine.play('toggle', 0.65);
                } else {
                  e.hp -= b.damage;
                  e.hitFlash = 1;
                  s.texts.push({
                    x: e.x + (Math.random() - 0.5) * 18,
                    y: e.y - 54,
                    text: b.parried ? `-${b.damage} PARRY!` : `-${b.damage}`,
                    color: b.parried ? '#F2A65A' : '#00E5FF',
                    life: 0.7,
                  });
                }
                s.particles.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, color: b.color, life: 0.28, maxLife: 0.28, size: 3.5 });
                break;
              }
            }
            if (!hit) nextBullets.push(b);
          } else {
            const pd = Math.hypot(b.x - s.player.x, b.y - (s.player.y - 26));
            if (s.player.shieldActive && pd < 44) {
              s.parries += 1;
              audioEngine.play('shield', 1.2);
              s.texts.push({ x: s.player.x, y: s.player.y - 64, text: 'PARRY 2×!', color: '#F2A65A', life: 0.85 });
              nextBullets.push({
                ...b,
                vx: -b.vx * 1.45,
                vy: -b.vy * 1.45,
                fromPlayer: true,
                parried: true,
                damage: Math.max(90, cs.pulseDamage * 2),
                color: '#F2A65A',
                life: 1.5,
              });
              continue;
            }
            if (pd < 20) {
              if (s.player.invuln <= 0) {
                s.player.hp = Math.max(0, s.player.hp - b.damage);
                s.player.invuln = cozy ? 0.55 : 0.35;
                s.shake = 6;
                audioEngine.play('fail', 0.8);
                s.texts.push({ x: s.player.x, y: s.player.y - 54, text: `-${b.damage}`, color: '#E85D4A', life: 0.7 });
                if (s.player.hp <= 0) {
                  s.defeated = true;
                  audioEngine.play('alert');
                }
              }
              continue;
            }
            nextBullets.push(b);
          }
        }
        s.bullets = nextBullets;

        // Defeated enemies -> XP orbs & tokens
        const alive: Enemy[] = [];
        for (const e of s.enemies) {
          if (e.hp <= 0) {
            s.kills += 1;
            if (e.isBoss) {
              triggerBossVictory(e.x, e.y);
            } else {
              audioEngine.play('pass', 1.15);
              s.orbs.push({ x: e.x - 10, y: e.y - 16, vx: -40, vy: -30, kind: 'xp', value: 35, age: 0 });
              s.orbs.push({ x: e.x + 10, y: e.y - 16, vx: 40, vy: -20, kind: 'token', value: 20, age: 0 });
              if (Math.random() < (cozy ? 0.65 : 0.45)) {
                s.orbs.push({ x: e.x, y: e.y - 24, vx: 0, vy: -45, kind: 'hp', value: 28, age: 0 });
              }
              for (let i = 0; i < 12; i++) {
                const a = Math.random() * Math.PI * 2;
                s.particles.push({ x: e.x, y: e.y - 20, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, color: '#F2A65A', life: 0.45, maxLife: 0.45, size: 4 });
              }
            }
          } else {
            alive.push(e);
          }
        }
        s.enemies = alive;

        if (s.phase === 'minions' && s.enemies.length === 0) {
          s.phase = 'boss';
          const boss = spawnBoss(meta, s.shieldBroken);
          s.enemies.push(boss);
          s.shake = 8;
          audioEngine.play('alert');
          flashBanner(`${meta.bossName} AWAKENS! Hit it, or Hack Terminal [E] to shatter its shield!`);
        }

        // Magnetic orbs zoom into Faisal
        const nextOrbs: Orb[] = [];
        for (const o of s.orbs) {
          o.age += dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.vx *= 0.92;
          o.vy *= 0.92;
          const dx = s.player.x - o.x;
          const dy = s.player.y - 20 - o.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 220 || o.age > 2.2) {
            o.x += (dx / d) * 380 * dt;
            o.y += (dy / d) * 380 * dt;
          }
          if (d < 28) {
            if (o.kind === 'xp') {
              s.sessionXp += o.value;
              s.texts.push({ x: s.player.x, y: s.player.y - 60, text: `+${o.value} XP`, color: '#00E5FF', life: 0.7 });
            } else if (o.kind === 'token') {
              s.sessionTokens += o.value;
              s.texts.push({ x: s.player.x, y: s.player.y - 60, text: `+${o.value} TKN`, color: '#F2A65A', life: 0.7 });
            } else {
              s.player.hp = Math.min(cs.maxHp, s.player.hp + o.value);
              s.texts.push({ x: s.player.x, y: s.player.y - 60, text: `+${o.value} HP`, color: '#3CC7B5', life: 0.7 });
            }
            continue;
          }
          nextOrbs.push(o);
        }
        s.orbs = nextOrbs;

        s.particles = s.particles
          .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, life: p.life - dt }))
          .filter((p) => p.life > 0);
        s.texts = s.texts
          .map((ft) => ({ ...ft, y: ft.y - 34 * dt, life: ft.life - dt }))
          .filter((ft) => ft.life > 0);
      }

      // Smooth camera follow clamped to arena bounds
      const targetCamX = Math.max(0, Math.min(ARENA_W - w, s.player.x - w * (w < 640 ? 0.25 : 0.42)));
      const targetCamY = Math.max(0, Math.min(ARENA_H - h, s.player.y - h * 0.5));
      s.cam.x += (targetCamX - s.cam.x) * Math.min(1, dt * 6.5);
      s.cam.y += (targetCamY - s.cam.y) * Math.min(1, dt * 6.5);

      // Push throttled HUD snapshot (~10 Hz)
      if (ts - s.lastHudPush > 95) {
        s.lastHudPush = ts;
        const boss = s.enemies.find((e) => e.isBoss);
        const rack = OBSTACLES[meta.interactiveRack.obstacleIndex];
        const nearRack = Math.hypot(s.player.x - (rack.x + rack.w / 2), s.player.y - (rack.y + rack.h / 2)) < 130;
        setHud({
          hp: Math.round(s.player.hp),
          maxHp: cs.maxHp,
          shieldEnergy: s.player.shieldEnergy,
          shieldMax: cs.shieldDurationSec,
          shieldActive: s.player.shieldActive,
          phase: s.phase,
          minionsLeft: s.enemies.filter((e) => !e.isBoss).length,
          bossHp: boss ? Math.max(0, Math.round(boss.hp)) : s.phase === 'cleared' ? 0 : meta.bossHp,
          bossMaxHp: meta.bossHp,
          bossShielded: Boolean(boss?.shielded),
          bossAwake: Boolean(boss),
          shieldBroken: s.shieldBroken,
          sessionXp: s.sessionXp,
          sessionTokens: s.sessionTokens,
          kills: s.kills,
          parries: s.parries,
          defeated: s.defeated,
          nearRack,
        });
      }

      // Render 60 FPS Sci-Fi Combat & Learning Arena
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const sx = !rm && s.shake > 0.2 ? (Math.random() - 0.5) * s.shake : 0;
        const sy = !rm && s.shake > 0.2 ? (Math.random() - 0.5) * s.shake : 0;

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#070D18';
        ctx.fillRect(0, 0, w, h);
        ctx.translate(-s.cam.x + sx, -s.cam.y + sy);

        // Floor circuit grid
        ctx.strokeStyle = `${meta.accentColor}1E`;
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= ARENA_W; gx += 64) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, ARENA_H);
          ctx.stroke();
        }
        for (let gy = 0; gy <= ARENA_H; gy += 64) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(ARENA_W, gy);
          ctx.stroke();
        }

        // Neon outer perimeter
        ctx.strokeStyle = `${meta.accentColor}99`;
        ctx.lineWidth = 4;
        ctx.strokeRect(18, 42, ARENA_W - 36, ARENA_H - 64);

        // Fiber conduit line from repaired target rack to HACK TERMINAL!
        const targetRack = OBSTACLES[meta.interactiveRack.obstacleIndex];
        if (rackRepairedRef.current) {
          ctx.save();
          ctx.strokeStyle = '#3CC7B5';
          ctx.shadowColor = '#3CC7B5';
          ctx.shadowBlur = 10;
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -s.time * 40;
          ctx.beginPath();
          ctx.moveTo(targetRack.x + targetRack.w / 2, targetRack.y + targetRack.h / 2);
          ctx.lineTo(TERM_POS.x, TERM_POS.y);
          ctx.stroke();
          ctx.restore();
        }

        // Tactical server-rack cover blocks (highlighting interactive target rack!)
        OBSTACLES.forEach((ob, idx) => {
          const isTarget = idx === meta.interactiveRack.obstacleIndex;
          const fixed = isTarget && rackRepairedRef.current;
          const col = isTarget ? (fixed ? '#3CC7B5' : '#F2A65A') : `${meta.accentColor}77`;
          ctx.save();
          ctx.fillStyle = isTarget ? (fixed ? '#0D292F' : '#241826') : '#111C2F';
          ctx.strokeStyle = col;
          ctx.lineWidth = isTarget ? 2.8 : 2;
          ctx.beginPath();
          ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isTarget ? '#EAE4D7' : '#94A3B8';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(isTarget ? meta.interactiveRack.label : ob.label, ob.x + ob.w / 2, ob.y + (isTarget ? 21 : ob.h / 2 + 4));

          if (isTarget) {
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillStyle = fixed ? '#3CC7B5' : '#FCA5A5';
            ctx.fillText(fixed ? `${meta.interactiveRack.fixedLabel} ✓` : meta.interactiveRack.faultLabel, ob.x + ob.w / 2, ob.y + 39);
          }
          ctx.restore();
        });

        // Glowing Collectible Engineering Items on the Floor!
        for (const item of meta.collectibles) {
          if (collectedRef.current.has(item.id)) continue;
          const bob = Math.sin(s.time * 4 + item.x * 0.02) * 5;
          ctx.save();
          // Aura pulse ring
          ctx.strokeStyle = `${item.color}AA`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(item.x, item.y + bob, 20 + Math.sin(s.time * 5) * 4, 0, Math.PI * 2);
          ctx.stroke();
          // Glowing diamond badge
          ctx.fillStyle = item.color;
          ctx.shadowColor = item.color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(item.x, item.y + bob - 14);
          ctx.lineTo(item.x + 13, item.y + bob);
          ctx.lineTo(item.x, item.y + bob + 14);
          ctx.lineTo(item.x - 13, item.y + bob);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#07101C';
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('+', item.x, item.y + bob + 4);
          // Crisp dark-backed item label
          ctx.font = '700 9px "JetBrains Mono", monospace';
          const tw = Math.ceil(ctx.measureText(item.shortTag).width) + 12;
          ctx.fillStyle = 'rgba(7,14,25,0.92)';
          ctx.strokeStyle = item.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(item.x - tw / 2, item.y + bob + 18, tw, 16, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = item.color;
          ctx.fillText(item.shortTag, item.x, item.y + bob + 29);
          ctx.restore();
        }

        // Glowing HACK TERMINAL pedestal
        const bossShieldedNow = s.enemies.some((e) => e.isBoss && e.shielded);
        const termGlow = bossShieldedNow ? '#F2A65A' : '#00E5FF';
        ctx.save();
        ctx.fillStyle = `${termGlow}22`;
        ctx.strokeStyle = termGlow;
        ctx.lineWidth = bossShieldedNow ? 3 : 2;
        ctx.beginPath();
        ctx.ellipse(TERM_POS.x, TERM_POS.y, 46, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0F1A2E';
        ctx.beginPath();
        ctx.roundRect(TERM_POS.x - 28, TERM_POS.y - 42, 56, 34, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = termGlow;
        ctx.fillText('HACK [E]', TERM_POS.x, TERM_POS.y - 22);
        ctx.restore();

        // Next Level Portal
        ctx.save();
        const pCol = s.phase === 'cleared' ? '#3CC7B5' : '#475569';
        ctx.fillStyle = s.phase === 'cleared' ? 'rgba(60,199,181,0.22)' : 'rgba(15,23,42,0.7)';
        ctx.strokeStyle = pCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(PORTAL_POS.x, PORTAL_POS.y, 38, 56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = s.phase === 'cleared' ? '#E0FAFF' : '#94A3B8';
        ctx.textAlign = 'center';
        ctx.fillText(s.phase === 'cleared' ? 'NEXT LVL' : 'LOCKED', PORTAL_POS.x, PORTAL_POS.y + 4);
        ctx.restore();

        // Dynamic Gold Waypoint Arrow above the exact next objective!
        let wp: { x: number; y: number } | null = null;
        const reqItem = meta.collectibles.find((c) => c.id === meta.interactiveRack.requiredItemId);
        if (reqItem && !collectedRef.current.has(reqItem.id)) {
          wp = { x: reqItem.x, y: reqItem.y - 36 };
        } else if (!rackRepairedRef.current) {
          wp = { x: targetRack.x + targetRack.w / 2, y: targetRack.y - 14 };
        } else {
          const nextLeft = meta.collectibles.find((c) => !collectedRef.current.has(c.id));
          if (nextLeft) {
            wp = { x: nextLeft.x, y: nextLeft.y - 36 };
          } else if (!s.shieldBroken) {
            wp = { x: TERM_POS.x, y: TERM_POS.y - 54 };
          } else if (s.phase === 'cleared') {
            wp = { x: PORTAL_POS.x, y: PORTAL_POS.y - 68 };
          }
        }
        if (wp) {
          const cy = wp.y + Math.sin(s.time * 7) * 5;
          ctx.fillStyle = '#F2A65A';
          ctx.beginPath();
          ctx.moveTo(wp.x - 9, cy - 11);
          ctx.lineTo(wp.x + 9, cy - 11);
          ctx.lineTo(wp.x, cy);
          ctx.closePath();
          ctx.fill();
        }

        // Magnetic XP / Token / HP Orbs
        for (const o of s.orbs) {
          ctx.fillStyle = o.kind === 'xp' ? '#00E5FF' : o.kind === 'token' ? '#F2A65A' : '#3CC7B5';
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.kind === 'hp' ? 7 : 5.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Enemies + Telegraphed Rings + Real-World Threat Tags
        for (const e of s.enemies) {
          if (e.telegraph > 0) {
            ctx.strokeStyle = 'rgba(232,93,74,0.85)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(e.x, e.y - 24, e.radius + 8 + e.telegraph * 24, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawThreatEntity(ctx, {
            id: e.threatId,
            x: e.x,
            y: e.y,
            scale: e.isBoss ? 1.25 : 0.62,
            time: s.time,
            hpRatio: Math.max(0, e.hp / e.maxHp),
            hitFlash: e.hitFlash,
            label: e.isBoss ? meta.bossName.toUpperCase() : undefined,
          });
          if (!e.isBoss) {
            ctx.font = '700 8px "JetBrains Mono", monospace';
            const etw = Math.ceil(ctx.measureText(meta.minionLabel).width) + 8;
            ctx.fillStyle = 'rgba(7,14,25,0.88)';
            ctx.beginPath();
            ctx.roundRect(e.x - etw / 2, e.y + 8, etw, 13, 3);
            ctx.fill();
            ctx.textAlign = 'center';
            ctx.fillStyle = '#FCA5A5';
            ctx.fillText(meta.minionLabel, e.x, e.y + 17.5);
          }
          if (e.shielded) {
            ctx.save();
            ctx.strokeStyle = '#F2A65A';
            ctx.fillStyle = 'rgba(242,166,90,0.18)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(e.x, e.y - 34, 62 + Math.sin(s.time * 6) * 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = '700 10px "JetBrains Mono", monospace';
            ctx.fillStyle = '#FEF3C7';
            ctx.textAlign = 'center';
            ctx.fillText('SHIELDED · HACK [E]', e.x, e.y - 104);
            ctx.restore();
          }
        }

        // Overload Shatter Beam
        if (s.overloadBeamTimer > 0) {
          ctx.save();
          ctx.strokeStyle = '#00E5FF';
          ctx.shadowColor = '#00E5FF';
          ctx.shadowBlur = 22;
          ctx.lineWidth = 10 + s.overloadBeamTimer * 12;
          ctx.beginPath();
          ctx.moveTo(s.player.x + s.player.facing * 20, s.player.y - 30);
          ctx.lineTo(s.overloadTargetX, s.overloadTargetY);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();
        }

        // Playable Hero: Faisal + NEXUS-01
        drawArchitect(ctx, {
          x: s.player.x,
          y: s.player.y,
          scale: 0.92,
          pose: s.player.pose,
          facing: s.player.facing,
          time: s.time,
          showDrone: false,
          shieldLabel: s.player.shieldActive ? 'PROMPT_SHIELD.SH' : undefined,
        });
        drawNexusDrone(
          ctx,
          s.drone.x,
          s.drone.y,
          0.95,
          s.time,
          s.drone.beamTimer > 0 ? 'beam' : 'hover',
          s.drone.beamTimer > 0 ? { x: s.drone.targetX, y: s.drone.targetY } : null,
        );

        // Projectiles
        for (const b of s.bullets) {
          ctx.save();
          ctx.fillStyle = b.color;
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Particles
        for (const p of s.particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        // Floating combat & XP numbers
        for (const ft of s.texts) {
          ctx.font = '700 12px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, ft.y);
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [firePulse, flashBanner, spawnBoss, triggerBossVictory, upgrades.drone]);

  const availableTokens = Math.max(0, stats.tokens + hud.sessionTokens - spentTokens);
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const shPct = Math.max(0, Math.min(100, Math.round((hud.shieldEnergy / Math.max(0.1, hud.shieldMax)) * 100)));
  const bossPct = Math.max(0, Math.min(100, Math.round((hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((stats.xpIntoLevel / Math.max(1, stats.xpForNextLevel)) * 100)));

  return (
    <div className="space-y-3" data-testid="action-rpg-view">
      {/* Level Selector & Pacing Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
          >
            <ArrowLeft size={14} /> Hub
          </button>
          <div className="flex flex-wrap items-center gap-1">
            {ACTION_RPG_LEVELS.map((lvl) => {
              const active = lvl.id === levelId;
              const cleared = clearedIds.has(lvl.taskId);
              return (
                <button
                  key={lvl.id}
                  type="button"
                  data-testid={`rpg-level-btn-${lvl.id}`}
                  onClick={() => setLevelId(lvl.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 font-mono-tech text-[11px] font-bold transition ${
                    active
                      ? 'border-[#F2A65A] bg-[#F2A65A]/20 text-[#F2A65A]'
                      : cleared
                        ? 'border-[#3CC7B5]/50 bg-[#3CC7B5]/12 text-[#3CC7B5]'
                        : 'border-[#2B3546] bg-[#111827] text-[#9AA3B2] hover:text-[#EAE4D7]'
                  }`}
                >
                  {cleared && <CheckCircle2 size={12} />}
                  L{lvl.id}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[11px]">
          <button
            type="button"
            data-testid="rpg-pacing-toggle"
            onClick={() => setCozyMode((v) => !v)}
            className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 font-bold transition ${
              cozyMode
                ? 'border-[#3CC7B5]/60 bg-[#3CC7B5]/15 text-[#3CC7B5]'
                : 'border-[#E85D4A]/60 bg-[#E85D4A]/15 text-[#FCA5A5]'
            }`}
            title="Switch between gentle Cozy Learning Mode and full-speed Action Arcade Mode"
          >
            {cozyMode ? <GraduationCap size={13} /> : <Flame size={13} />}
            {cozyMode ? 'Cozy Learn' : 'Action Arcade'}
          </button>
          <span className="inline-flex items-center gap-1 rounded border border-[#F2A65A]/50 bg-[#F2A65A]/15 px-2.5 py-1 font-bold text-[#F2A65A]">
            <Coins size={12} /> {availableTokens} TKN
          </span>
          <button
            type="button"
            onClick={onOpenLoadout}
            className="hidden rounded border border-[#2B3546] bg-[#111827] px-2 py-1 text-[#EAE4D7] hover:border-[#00E5FF] sm:inline-flex"
          >
            Loadout
          </button>
          <button
            type="button"
            onClick={onOpenSkillTree}
            className="hidden rounded border border-[#2B3546] bg-[#111827] px-2 py-1 text-[#EAE4D7] hover:border-[#A855F7] sm:inline-flex"
          >
            Skill Tree
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Switcher (< xl) */}
      <div className="grid grid-cols-2 gap-2 xl:hidden">
        <button
          type="button"
          data-testid="rpg-mobile-arena-tab"
          onClick={() => setMobileTab('arena')}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border font-mono-tech text-xs font-bold ${
            mobileTab === 'arena'
              ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
              : 'border-[#2B3546] bg-[#111827] text-[#9AA3B2]'
          }`}
        >
          <Swords size={14} /> 1. Play Arena
        </button>
        <button
          type="button"
          data-testid="rpg-mobile-guide-tab"
          onClick={() => setMobileTab('guide')}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border font-mono-tech text-xs font-bold ${
            mobileTab === 'guide'
              ? 'border-[#F2A65A] bg-[#F2A65A]/15 text-[#F2A65A]'
              : 'border-[#2B3546] bg-[#111827] text-[#9AA3B2]'
          }`}
        >
          <BookOpen size={14} /> 2. Guide &amp; Items ({collectedIds.length}/3)
        </button>
      </div>

      {/* Responsive Split Workspace: Left 60 FPS Arena | Right Live Learning Guide & Tool Belt */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_320px]">
        {/* Left: Main Playable Arena */}
        <div className={`panel-card overflow-hidden border-[#00E5FF]/40 bg-[#08101C] ${mobileTab === 'guide' ? 'hidden xl:block' : 'block'}`}>
          {/* Top Combat HUD */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] bg-[#0D1626] px-3 py-2">
            <div className="flex items-center gap-2.5">
              <ArchitectPortrait size={34} mood={hud.defeated ? 'alert' : hud.phase === 'cleared' ? 'happy' : 'focused'} />
              <div className="space-y-0.5 font-mono-tech text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#EAE4D7]">LVL {effectiveLevel}</span>
                  <span className="text-[#00E5FF]">{levelMeta.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5 text-[#3CC7B5]">
                    <Heart size={10} /> {hud.hp}/{hud.maxHp}
                  </span>
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#060B14] sm:w-20">
                    <div className="h-full bg-[#3CC7B5] transition-all" style={{ width: `${hpPct}%` }} />
                  </div>
                  <div className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-[#060B14] sm:block" title="Shield Energy">
                    <div className="h-full bg-[#00E5FF] transition-all" style={{ width: `${shPct}%` }} />
                  </div>
                  <div className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-[#060B14] md:block" title={`XP ${stats.xpIntoLevel}/${stats.xpForNextLevel}`}>
                    <div className="h-full bg-[#F2A65A]" style={{ width: `${xpPct}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="rpg-hack-btn"
                onClick={openHackModal}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 font-mono-tech text-[11px] font-bold transition ${
                  hud.bossShielded
                    ? 'animate-pulse bg-[#F2A65A] text-[#0A111D] shadow-lg shadow-[#F2A65A]/40'
                    : 'border border-[#00E5FF]/55 bg-[#00E5FF]/15 text-[#00E5FF] hover:bg-[#00E5FF]/25'
                }`}
              >
                <Terminal size={13} />
                {hud.bossShielded ? 'BREAK SHIELD [E]' : 'HACK [E]'}
              </button>
              <button
                type="button"
                onClick={() => initLevel(levelId)}
                aria-label="Restart level"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#2B3546] bg-[#111827] text-[#9AA3B2] hover:text-[#EAE4D7]"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          {/* Boss / Wave Objective Bar */}
          <div
            data-testid="rpg-boss-bar"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#0A111F] px-3 py-1.5 font-mono-tech text-[10.5px]"
          >
            {hud.phase === 'minions' ? (
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#F2A65A]">
                  <Swords size={12} /> {hud.minionsLeft} {levelMeta.minionLabel} Active · Items {collectedIds.length}/3
                </span>
                <span className="hidden text-[#9AA3B2] sm:inline">
                  Kills: {hud.kills} · +{hud.sessionXp} XP
                </span>
              </div>
            ) : hud.phase === 'boss' ? (
              <div className="flex w-full items-center gap-3">
                <span className="shrink-0 font-bold text-[#E85D4A]">{levelMeta.bossName}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-[#E85D4A]/40 bg-[#060B14]">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${bossPct}%`,
                      background: hud.bossShielded ? '#F2A65A' : 'linear-gradient(90deg,#E85D4A,#A855F7)',
                    }}
                  />
                </div>
                <span className="shrink-0 font-bold text-[#EAE4D7]">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
            ) : (
              <div className="flex w-full items-center justify-between gap-2 text-[#3CC7B5]">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Trophy size={13} /> LEVEL {levelId} CLEARED!
                </span>
                {levelId < 5 && (
                  <button
                    type="button"
                    onClick={() => setLevelId((levelId + 1) as ActionRpgLevelId)}
                    className="rounded bg-[#3CC7B5] px-2.5 py-0.5 font-bold text-[#07101C]"
                  >
                    Next Level →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Event Ticker Strip */}
          {bannerMsg && (
            <div className="border-b border-[#F2A65A]/35 bg-[#12192A] px-3 py-1 text-center font-mono-tech text-[10.5px] font-bold text-[#FEF3C7]">
              {bannerMsg}
            </div>
          )}

          {/* Live 60 FPS Playable Canvas */}
          <div ref={wrapRef} className="relative select-none">
            <canvas
              ref={canvasRef}
              data-testid="action-rpg-canvas"
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                mouseWorldRef.current = {
                  x: e.clientX - rect.left + simRef.current.cam.x,
                  y: e.clientY - rect.top + simRef.current.cam.y,
                };
              }}
              onPointerDown={(e) => {
                if (e.button === 2) {
                  mobileShieldRef.current = true;
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                mouseWorldRef.current = {
                  x: e.clientX - rect.left + simRef.current.cam.x,
                  y: e.clientY - rect.top + simRef.current.cam.y,
                };
                mouseDownRef.current = true;
                firePulse();
              }}
              onPointerUp={() => {
                mouseDownRef.current = false;
                mobileShieldRef.current = false;
              }}
              onPointerLeave={() => {
                mouseDownRef.current = false;
                mobileShieldRef.current = false;
              }}
              onContextMenu={(e) => e.preventDefault()}
              className="block w-full cursor-crosshair touch-none"
              aria-label={`Action-RPG Arena: ${levelMeta.name}`}
            />

            {hud.defeated && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#060B14]/82 backdrop-blur-sm">
                <div className="font-mono-tech text-lg font-bold text-[#E85D4A]">
                  SYSTEM INTEGRITY CRITICAL
                </div>
                <p className="max-w-xs text-center text-xs text-[#CBD5E1]">
                  No XP or unlocked levels lost. Tip: switch to Cozy Learn Mode if you want gentler enemy hits!
                </p>
                <button
                  type="button"
                  onClick={() => initLevel(levelId)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F2A65A] px-5 py-2.5 text-sm font-bold text-[#0A111D]"
                >
                  <RotateCcw size={15} /> Reboot Architect (Keep Progress)
                </button>
              </div>
            )}

            {/* Mobile Controls */}
            <div className="lg:hidden">
              <VirtualJoystick
                onMove={(v) => {
                  stickRef.current = v;
                }}
                onInteract={firePulse}
                interactLabel="ZAP"
                interactActive
              />
              <div className="pointer-events-none absolute bottom-20 right-3 z-20 flex flex-col gap-2">
                <button
                  type="button"
                  onPointerDown={() => {
                    mobileShieldRef.current = true;
                  }}
                  onPointerUp={() => {
                    mobileShieldRef.current = false;
                  }}
                  onPointerCancel={() => {
                    mobileShieldRef.current = false;
                  }}
                  className="pointer-events-auto flex h-12 w-16 items-center justify-center rounded-full border-2 border-[#00E5FF] bg-[#0A111D]/85 font-mono-tech text-[10px] font-bold text-[#00E5FF] shadow-lg"
                >
                  SHIELD
                </button>
                <button
                  type="button"
                  onClick={triggerDash}
                  className="pointer-events-auto flex h-11 w-16 items-center justify-center rounded-full border-2 border-[#A855F7] bg-[#0A111D]/85 font-mono-tech text-[10px] font-bold text-[#E9D5FF] shadow-lg"
                >
                  DASH
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Field Upgrades & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3546] bg-[#0D1626] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {RPG_UPGRADES.map((u) => {
                const lvl = upgrades[u.id] ?? 0;
                const maxed = lvl >= u.maxLevel;
                const canBuy = availableTokens >= u.cost && !maxed;
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={!canBuy}
                    title={`${u.shortDesc} (${u.cost} TKN)`}
                    onClick={() => handleBuyUpgrade(u.id)}
                    className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg border px-2 font-mono-tech text-[10px] font-bold transition ${
                      canBuy
                        ? 'border-[#F2A65A]/60 bg-[#F2A65A]/15 text-[#F2A65A] hover:bg-[#F2A65A]/25'
                        : 'cursor-not-allowed border-[#2B3546] bg-[#0A111D] text-[#64748B]'
                    }`}
                  >
                    <Zap size={10} />
                    {u.label}
                    {u.id !== 'medkit' && lvl > 0 ? ` (${lvl})` : ''} · {u.cost}
                  </button>
                );
              })}
            </div>
            <div className="hidden font-mono-tech text-[9.5px] text-[#9AA3B2] 2xl:block">
              WASD · Click/Space Zap · Shift Parry · Q Dash · E Interact
            </div>
          </div>
        </div>

        {/* Right: Live Instruction Guide, Tool Belt & Knowledge Cards */}
        <aside
          data-testid="rpg-learning-guide"
          className={`flex flex-col gap-2.5 ${mobileTab === 'arena' ? 'hidden xl:flex' : 'flex'}`}
        >
          {/* 1. What You're Learning */}
          <div className="panel-card border-[#00E5FF]/40 bg-[#0A1324] p-3">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
              <BookOpen size={12} /> What You&apos;re Learning
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#EAE4D7]">{levelMeta.lessonObjective}</p>
            <p className="mt-1 text-[10.5px] text-[#9AA3B2]">
              <strong className="text-[#F2A65A]">Real job skill:</strong> {levelMeta.whyItMatters}
            </p>
          </div>

          {/* 2. Step-by-Step Mission Guide */}
          <div className="panel-card space-y-1.5 border-[#2B3546] bg-[#0A1220] p-3">
            <div className="flex items-center justify-between font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#F2A65A]">
              <span>Mission Guide</span>
              <span>{missionProgress.completedSteps}/{missionProgress.totalSteps}</span>
            </div>
            <div className="space-y-1">
              {missionProgress.steps.map((st, idx) => {
                const isNext = !st.done && idx === missionProgress.nextStepIndex;
                return (
                  <div
                    key={st.id}
                    className={`flex items-start gap-2 rounded-lg border px-2 py-1.5 text-[11px] ${
                      st.done
                        ? 'border-[#3CC7B5]/40 bg-[#3CC7B5]/10 text-[#3CC7B5]'
                        : isNext
                          ? 'border-[#F2A65A]/60 bg-[#F2A65A]/12 text-[#EAE4D7]'
                          : 'border-[#1E293B] bg-[#070C15] text-[#9AA3B2]'
                    }`}
                  >
                    <CheckCircle2 size={13} className={`mt-0.5 shrink-0 ${st.done ? 'text-[#3CC7B5]' : isNext ? 'text-[#F2A65A]' : 'text-[#475569]'}`} />
                    <div className="min-w-0 leading-snug">
                      <div className="font-semibold">{st.label}</div>
                      {isNext && <div className="mt-0.5 text-[10px] text-[#CBD5E1]">{st.detail}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-col gap-1.5 pt-1">
              {!rackRepaired && (
                <button
                  type="button"
                  data-testid="rpg-rack-btn"
                  disabled={!hasRequiredRackItem}
                  onClick={handleRepairRack}
                  className={`inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg px-3 font-mono-tech text-[10.5px] font-bold transition ${
                    hasRequiredRackItem
                      ? 'bg-[#3CC7B5] text-[#07101C] hover:brightness-110'
                      : 'cursor-not-allowed border border-[#2B3546] bg-[#0F172A] text-[#64748B]'
                  }`}
                >
                  <Wrench size={13} />
                  {hasRequiredRackItem
                    ? `Install into ${levelMeta.interactiveRack.label} [E]`
                    : `Pick up ${levelMeta.collectibles.find((c) => c.id === levelMeta.interactiveRack.requiredItemId)?.shortTag} first`}
                </button>
              )}
              <button
                type="button"
                onClick={openHackModal}
                className="inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/12 px-3 font-mono-tech text-[10.5px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/20"
              >
                <Terminal size={12} /> Open Practical Terminal [E]
              </button>
            </div>
          </div>

          {/* 3. Collected Tool Belt */}
          <div data-testid="rpg-tool-belt" className="panel-card space-y-2 border-[#2B3546] bg-[#0A1220] p-3">
            <div className="flex items-center justify-between font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#3CC7B5]">
              <span className="inline-flex items-center gap-1"><Cpu size={12} /> Collected Tool Belt</span>
              <span>{collectedIds.length}/3</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {levelMeta.collectibles.map((item) => {
                const got = collectedIds.includes(item.id);
                const selected = activeKnowledgeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!got}
                    onClick={() => setSelectedKnowledgeId(item.id)}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-1 py-1 text-center font-mono-tech text-[9px] font-bold transition ${
                      got
                        ? selected
                          ? 'border-[#F2A65A] bg-[#F2A65A]/20 text-[#EAE4D7]'
                          : 'border-[#3CC7B5]/55 bg-[#3CC7B5]/12 text-[#3CC7B5]'
                        : 'cursor-default border-[#1E293B] bg-[#070C15] text-[#475569]'
                    }`}
                  >
                    {got ? <Sparkles size={11} className="mb-0.5" /> : <Lock size={11} className="mb-0.5" />}
                    <span className="leading-tight">{got ? item.shortTag : '???'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Latest Learned Knowledge Card */}
          <div data-testid="rpg-knowledge-card" className="panel-card border-[#F2A65A]/45 bg-[#121626] p-3">
            {activeKnowledgeItem ? (
              <>
                <div className="font-mono-tech text-[9.5px] font-bold uppercase tracking-wider text-[#F2A65A]">
                  ✓ Learned · {activeKnowledgeItem.label}
                </div>
                <div className="mt-0.5 text-xs font-bold text-[#EAE4D7]">{activeKnowledgeItem.conceptTitle}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">{activeKnowledgeItem.plainEnglish}</p>
                <div className="mt-2 rounded bg-[#070C15] px-2 py-1 font-mono-tech text-[10px] text-[#00E5FF]">
                  {activeKnowledgeItem.commandHint}
                </div>
              </>
            ) : (
              <>
                <div className="font-mono-tech text-[9.5px] font-bold uppercase tracking-wider text-[#9AA3B2]">
                  Field Note Locked
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#9AA3B2]">
                  Walk Faisal over the glowing <strong className="text-[#F2A65A]">{levelMeta.collectibles[0].shortTag}</strong> diamond on the floor to unlock your first plain-English lesson card &amp; +80 XP!
                </p>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Hands-On Practical Boss Shield-Break Modal (Combat Paused!) */}
      {hackOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="boss-hack-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060B14]/88 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="panel-card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto border-[#00E5FF] bg-[#0A1220] p-4 shadow-2xl sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase text-[#F2A65A]">
                  <Terminal size={12} /> Practical Boss Shield Override · Combat Paused
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#EAE4D7]">{levelMeta.practicalTitle}</h2>
                <p className="mt-0.5 text-xs text-[#9AA3B2]">{levelMeta.practicalWhy}</p>
              </div>
              <button
                type="button"
                onClick={() => setHackOpen(false)}
                className="rounded-lg border border-[#2B3546] px-2.5 py-1 font-mono-tech text-xs text-[#9AA3B2] hover:text-[#EAE4D7]"
              >
                Close
              </button>
            </div>

            {/* Collected Field Notes Strip */}
            {collectedIds.length > 0 && (
              <div className="rounded-lg border border-[#3CC7B5]/40 bg-[#07181E] p-2.5">
                <div className="mb-1 font-mono-tech text-[9.5px] font-bold uppercase text-[#3CC7B5]">
                  Your Collected Field Notes ({collectedIds.length}/3)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {levelMeta.collectibles
                    .filter((c) => collectedIds.includes(c.id))
                    .map((c) => (
                      <span key={c.id} className="rounded bg-[#0A111D] px-2 py-0.5 font-mono-tech text-[10px] text-[#00E5FF]">
                        {c.shortTag}: {c.commandHint}
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* Auto-Checked Verification Checklist */}
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {fixEval.checks.map((c, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono-tech text-[10.5px] ${
                    c.ok
                      ? 'border-[#3CC7B5]/60 bg-[#3CC7B5]/12 text-[#3CC7B5]'
                      : 'border-[#2B3546] bg-[#070C15] text-[#9AA3B2]'
                  }`}
                >
                  <CheckCircle2 size={13} className={c.ok ? 'text-[#3CC7B5]' : 'text-[#475569]'} />
                  <span>{c.label}</span>
                </div>
              ))}
            </div>

            {levelId === 1 && (
              <div className="space-y-3 rounded-xl border border-[#F2A65A]/40 bg-[#070C15] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="boss-l1-patch-btn"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l1CablePatched: true }));
                      setL1Log((l) => [...l, '[RACK] Patched RJ45 cable: SW-PORT-3 ↔ eth0 (LINK UP 1000Mb/s)']);
                      audioEngine.play('interact');
                    }}
                    className={`rounded-lg px-3 py-2 font-mono-tech text-xs font-bold ${
                      fixState.l1CablePatched ? 'bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'bg-[#F2A65A] text-[#0A111D]'
                    }`}
                  >
                    {fixState.l1CablePatched ? '✓ RJ45 Patched' : 'Patch RJ45 Cable'}
                  </button>
                  <button
                    type="button"
                    data-testid="boss-l1-autofill-btn"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l1Ip: '10.10.10.42/24', l1Gateway: '10.10.10.1' }));
                      audioEngine.play('click');
                    }}
                    className="rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/12 px-3 py-2 font-mono-tech text-xs font-bold text-[#00E5FF]"
                  >
                    Auto-Fill VLAN-10 Spec
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="text-[11px] text-[#9AA3B2]">
                    IPv4 / CIDR
                    <input
                      value={fixState.l1Ip}
                      onChange={(e) => setFixState((s) => ({ ...s, l1Ip: e.target.value }))}
                      className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#0B1220] px-2.5 py-1.5 text-xs text-[#EAE4D7]"
                    />
                  </label>
                  <label className="text-[11px] text-[#9AA3B2]">
                    Default Gateway
                    <input
                      value={fixState.l1Gateway}
                      onChange={(e) => setFixState((s) => ({ ...s, l1Gateway: e.target.value }))}
                      className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#0B1220] px-2.5 py-1.5 text-xs text-[#EAE4D7]"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="boss-l1-ipaddr-btn"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l1RanIpAddr: true }));
                      setL1Log((l) => [
                        ...l,
                        `$ ip addr -> eth0 ${fixState.l1CablePatched ? 'LOWER_UP' : 'NO-CARRIER'} inet ${fixState.l1Ip}`,
                      ]);
                    }}
                    className="rounded border border-[#2B3546] bg-[#111C2F] px-2.5 py-1 font-mono-tech text-xs text-[#00E5FF]"
                  >
                    ip addr
                  </button>
                  <button
                    type="button"
                    data-testid="boss-l1-ping-btn"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l1RanPing: true }));
                      const ok = fixState.l1CablePatched && fixState.l1Ip === '10.10.10.42/24' && fixState.l1Gateway === '10.10.10.1';
                      setL1Log((l) => [
                        ...l,
                        ok
                          ? '$ ping 10.10.10.1 -> 64 bytes icmp_seq=1 ttl=64 time=0.4ms [OK]'
                          : '$ ping 10.10.10.1 -> Network unreachable! Patch cable & set 10.10.10.42/24',
                      ]);
                    }}
                    className="rounded border border-[#2B3546] bg-[#111C2F] px-2.5 py-1 font-mono-tech text-xs text-[#00E5FF]"
                  >
                    ping 10.10.10.1
                  </button>
                </div>
                <div className="rounded bg-[#05080F] p-2 font-mono-tech text-[10.5px] text-[#3CC7B5]">
                  {l1Log.slice(-4).map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              </div>
            )}

            {levelId === 2 && (
              <div className="space-y-3 rounded-xl border border-[#00E5FF]/40 bg-[#070C15] p-3.5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l2RanAuthLog: true }));
                      setL2Log((l) => [...l, 'Failed password for root from 203.0.113.77 port 51204 (4,182 hits)']);
                    }}
                    className="rounded border border-[#2B3546] bg-[#111C2F] px-3 py-1.5 font-mono-tech text-xs text-[#00E5FF]"
                  >
                    tail /var/log/auth.log
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l2BlockedAttacker: true }));
                      setL2Log((l) => [...l, '[UFW] Rule added: DENY IN from 203.0.113.77']);
                    }}
                    className="rounded border border-[#2B3546] bg-[#111C2F] px-3 py-1.5 font-mono-tech text-xs text-[#F2A65A]"
                  >
                    ufw deny from 203.0.113.77
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFixState((s) => ({ ...s, l2ClosedPostgres: true }));
                      setL2Log((l) => [...l, '[UFW] Rule added: DENY IN 5432/tcp (Postgres hidden)']);
                    }}
                    className="rounded border border-[#2B3546] bg-[#111C2F] px-3 py-1.5 font-mono-tech text-xs text-[#3CC7B5]"
                  >
                    ufw deny 5432/tcp
                  </button>
                </div>
                <div className="rounded bg-[#05080F] p-2.5 font-mono-tech text-[10.5px] text-[#3CC7B5]">
                  {l2Log.slice(-4).map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              </div>
            )}

            {levelId === 3 && (
              <div className="space-y-2 rounded-xl border border-[#3CC7B5]/40 bg-[#070C15] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#3CC7B5]">
                    api/chat.py · p95: {fixEval.passed ? '145 ms [FAST]' : '1,850 ms [BLOCKED]'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFixState((s) => ({ ...s, l3Code: PATCHED_L3_ASYNC_CODE }))}
                    className="rounded bg-[#3CC7B5]/20 px-2.5 py-1 font-mono-tech text-[11px] font-bold text-[#3CC7B5]"
                  >
                    Load Async Patch
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={fixState.l3Code}
                  onChange={(e) => setFixState((s) => ({ ...s, l3Code: e.target.value }))}
                  className="font-mono-tech w-full rounded border border-[#2B3546] bg-[#05080F] p-2.5 text-xs text-[#EAE4D7]"
                />
              </div>
            )}

            {levelId === 4 && (
              <div className="space-y-3 rounded-xl border border-[#A855F7]/40 bg-[#070C15] p-3.5">
                <div className="text-xs text-[#EAE4D7]">
                  <div className="font-bold">URGENT: Invoice #88412 Suspended — Verify Billing NOW</div>
                  <div className="font-mono-tech text-[11px] text-[#FCA5A5]">
                    From: PayPal Billing &lt;support@paypa1-verify.example&gt;
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFixState((s) => ({ ...s, l4InspectedHeaders: true }))}
                    className="rounded border border-[#F2A65A]/60 bg-[#F2A65A]/15 px-3 py-1.5 font-mono-tech text-xs text-[#F2A65A]"
                  >
                    Inspect Raw Headers
                  </button>
                  <button
                    type="button"
                    onClick={() => setFixState((s) => ({ ...s, l4QuarantinedPhish: true }))}
                    className="rounded bg-[#E85D4A] px-3 py-1.5 font-mono-tech text-xs font-bold text-white"
                  >
                    Quarantine Phish
                  </button>
                </div>
                {fixState.l4InspectedHeaders && (
                  <div className="rounded bg-[#05080F] p-2 font-mono-tech text-[10.5px] text-[#FCA5A5]">
                    SPF: FAIL · DKIM: FAIL · DMARC: QUARANTINE · Link: https://paypa1-verify.example/login
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex items-center gap-2 rounded border border-[#2B3546] bg-[#0B1220] p-2 text-xs text-[#EAE4D7]">
                    <input
                      type="checkbox"
                      checked={fixState.l4CitationGuard}
                      onChange={(e) => setFixState((s) => ({ ...s, l4CitationGuard: e.target.checked }))}
                    />
                    Enable RAG Citation Guard
                  </label>
                  <label className="flex items-center gap-2 rounded border border-[#2B3546] bg-[#0B1220] p-2 text-xs text-[#EAE4D7]">
                    <input
                      type="checkbox"
                      checked={fixState.l4PromptGuard}
                      onChange={(e) => setFixState((s) => ({ ...s, l4PromptGuard: e.target.checked }))}
                    />
                    Enable Prompt-Injection Guard
                  </label>
                </div>
              </div>
            )}

            {levelId === 5 && (
              <div className="space-y-3 rounded-xl border border-[#E85D4A]/40 bg-[#070C15] p-3.5">
                <label className="flex items-center gap-2 rounded border border-[#2B3546] bg-[#0B1220] p-2.5 text-xs text-[#EAE4D7]">
                  <input
                    type="checkbox"
                    checked={fixState.l5ZeroGrad}
                    onChange={(e) => setFixState((s) => ({ ...s, l5ZeroGrad: e.target.checked }))}
                  />
                  <span>Lock 1: Add <code className="text-[#00E5FF]">optimizer.zero_grad()</code> before <code className="text-[#00E5FF]">loss.backward()</code></span>
                </label>
                <label className="flex items-center gap-2 rounded border border-[#2B3546] bg-[#0B1220] p-2.5 text-xs text-[#EAE4D7]">
                  <input
                    type="checkbox"
                    checked={fixState.l5SqlParameterized}
                    onChange={(e) => setFixState((s) => ({ ...s, l5SqlParameterized: e.target.checked }))}
                  />
                  <span>Lock 2: Parameterize SQL (<code className="text-[#3CC7B5]">WHERE tenant_id = ?</code>)</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={fixState.l5McpHash}
                    onChange={(e) => setFixState((s) => ({ ...s, l5McpHash: e.target.value }))}
                    placeholder={MCP_VERIFIED_HASH}
                    className="font-mono-tech flex-1 rounded border border-[#2B3546] bg-[#0B1220] px-2.5 py-1.5 text-xs text-[#EAE4D7]"
                  />
                  <button
                    type="button"
                    onClick={() => setFixState((s) => ({ ...s, l5McpHash: MCP_VERIFIED_HASH }))}
                    className="rounded border border-[#A855F7]/60 bg-[#A855F7]/15 px-3 py-1.5 font-mono-tech text-xs font-bold text-[#E9D5FF]"
                  >
                    Pin Verified Hash
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                data-testid="boss-shatter-btn"
                disabled={!fixEval.passed}
                onClick={handleShatterShield}
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold transition ${
                  fixEval.passed
                    ? 'bg-[#00E5FF] text-[#06101C] shadow-lg shadow-[#00E5FF]/35 hover:bg-[#33ECFF]'
                    : 'cursor-not-allowed bg-[#1E293B] text-[#64748B]'
                }`}
              >
                <ShieldCheck size={16} />
                {fixEval.passed ? 'Shatter Boss Shield & Fire Beam!' : 'Complete Checks Above to Shatter Shield'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Victory / Level-Up Celebration Modal */}
      {celebration && (
        <MissionLevelUpModal
          celebration={celebration}
          onContinue={() => setCelebration(null)}
          onNextFloor={
            levelId < 5
              ? () => {
                  setCelebration(null);
                  setLevelId((levelId + 1) as ActionRpgLevelId);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
