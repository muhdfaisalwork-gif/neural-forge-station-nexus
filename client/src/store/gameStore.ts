import { create } from 'zustand';
import { api } from '@client/lib/api';
import { audioEngine } from '@client/audio/audioEngine';
import { getWorldMeta } from '@shared/missions';
import { computeArchitectStats } from '@shared/rpgData';
import type {
  ArcadeModeId,
  ArcadeScoreRecord,
  FsrsCardState,
  GameSettings,
  HealthResponse,
  MissionId,
  MissionProgress,
  PracticalCompletionRecord,
  UnlockedModule,
  VerifierResult,
  WorldId,
} from '@shared/types';

export type ActiveView =
  | 'play'
  | 'hub'
  | 'arcade'
  | 'cyber'
  | 'plug-first'
  | 'world'
  | 'zone'
  | 'mission'
  | 'pager'
  | 'ladder'
  | 'codex'
  | 'loadout'
  | 'skilltree'
  | 'command-hub';

const DEFAULT_SETTINGS: GameSettings = {
  playerName: 'Architect',
  masterVolume: 0.75,
  sfxVolume: 0.8,
  ambienceVolume: 0.35,
  muted: false,
  reducedMotion: false,
  disableShake: false,
  liteVerifier: false,
  tutorEnabled: false,
  tutorEndpoint: '',
  tutorModel: '',
  guidedMode: true,
  onboardingDismissed: false,
  pacingMode: 'cozy',
  textScale: 100,
};

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'pass' | 'warn';
}

interface GameStore {
  initialized: boolean;
  hostOnline: boolean;
  health: HealthResponse | null;
  pinRequired: boolean;
  paired: boolean;
  activeView: ActiveView;
  activeWorldId: WorldId;
  activeMissionId: MissionId;
  progress: Record<string, MissionProgress>;
  unlockedModules: UnlockedModule[];
  fsrsCards: FsrsCardState[];
  settings: GameSettings;
  duePagerCount: number;
  stationMasteryPct: number;
  showConnectModal: boolean;
  showSettingsDrawer: boolean;
  showToolkitDrawer: boolean;
  showWelcomeGuide: boolean;
  activeArcadeMode: ArcadeModeId | null;
  leaderboard: ArcadeScoreRecord[];
  practicalCompletions: PracticalCompletionRecord[];
  libraryTab: 'glossary' | 'resources';
  failedAttempts: Record<string, number>;
  equippedArtifactIds: string[];
  lastResult: VerifierResult | null;
  toast: ToastMessage | null;
  shakePulse: number;

  bootstrap: () => Promise<void>;
  checkHealth: () => Promise<void>;
  pairWithPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  setView: (view: ActiveView) => void;
  openWorld: (worldId: WorldId) => void;
  openMission: (missionId: MissionId) => void;
  setConnectModal: (open: boolean) => void;
  setSettingsDrawer: (open: boolean) => void;
  setToolkitDrawer: (open: boolean) => void;
  openArcade: (mode?: ArcadeModeId | null) => void;
  refreshLeaderboard: (mode?: ArcadeModeId) => Promise<void>;
  submitArcadeScore: (payload: {
    modeId: ArcadeModeId;
    alias: string;
    score: number;
    comboMax: number;
    durationSec: number;
  }) => Promise<{ ok: boolean; rank?: number; error?: string }>;
  completePracticalMission: (payload: {
    taskId: string;
    modeId: ArcadeModeId;
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }) => Promise<{
    ok: boolean;
    newlyCompleted: boolean;
    leveledUp: boolean;
    prevLevel: number;
    newLevel: number;
  }>;
  setWelcomeGuide: (open: boolean) => void;
  dismissWelcomeGuide: (openFirstMission?: boolean) => Promise<void>;
  setLibraryTab: (tab: 'glossary' | 'resources') => void;
  toggleEquipArtifact: (artifactId: string) => void;
  updateSettings: (patch: Partial<GameSettings>) => Promise<void>;
  submitMissionResult: (missionId: MissionId, worldId: WorldId, result: VerifierResult, unlockModuleName?: string) => Promise<void>;
  refreshFsrs: () => Promise<void>;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  clearToast: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
  if (/Mac/i.test(ua)) return 'macOS PC';
  if (/Linux/i.test(ua)) return 'Linux PC';
  if (/Win/i.test(ua)) return 'Windows PC';
  return 'LAN Browser';
}

export const useGameStore = create<GameStore>((set, get) => ({
  initialized: false,
  hostOnline: true,
  health: null,
  pinRequired: false,
  paired: true,
  activeView: 'hub',
  activeWorldId: 1,
  activeMissionId: '1.1',
  progress: {},
  unlockedModules: [],
  fsrsCards: [],
  settings: DEFAULT_SETTINGS,
  duePagerCount: 0,
  stationMasteryPct: 0,
  showConnectModal: false,
  showSettingsDrawer: false,
  showToolkitDrawer: false,
  showWelcomeGuide: false,
  activeArcadeMode: null,
  leaderboard: [],
  practicalCompletions: [],
  libraryTab: 'glossary',
  failedAttempts: {},
  equippedArtifactIds: [],
  lastResult: null,
  toast: null,
  shakePulse: 0,

  bootstrap: async () => {
    await get().checkHealth();
    const { hostOnline, pinRequired, paired } = get();
    if (hostOnline && (!pinRequired || paired)) {
      try {
        const [st, fsrs] = await Promise.all([api.getState(), api.getFsrs()]);
        audioEngine.updateSettings({
          master: st.settings.masterVolume,
          sfx: st.settings.sfxVolume,
          ambience: st.settings.ambienceVolume,
          muted: st.settings.muted,
        });
        set({
          progress: st.progress,
          unlockedModules: st.unlockedModules,
          settings: st.settings,
          duePagerCount: st.duePagerCount,
          stationMasteryPct: st.stationMasteryPct,
          practicalCompletions: st.practicalCompletions ?? [],
          fsrsCards: fsrs.cards,
          showWelcomeGuide: !st.settings.onboardingDismissed,
          initialized: true,
        });
      } catch {
        set({ initialized: true });
      }
    } else {
      set({ initialized: true });
    }

    if (!heartbeatTimer) {
      heartbeatTimer = setInterval(() => {
        void get().checkHealth();
      }, 3000);
    }
  },

  checkHealth: async () => {
    try {
      const h = await api.health();
      const wasOffline = !get().hostOnline;
      set({
        hostOnline: true,
        health: h,
        pinRequired: h.pinRequired,
        paired: h.paired,
      });
      if (wasOffline && h.paired) {
        const st = await api.getState();
        set({
          progress: st.progress,
          unlockedModules: st.unlockedModules,
          settings: st.settings,
          duePagerCount: st.duePagerCount,
          stationMasteryPct: st.stationMasteryPct,
        });
        get().pushToast('Reconnected to host PC server.', 'pass');
      }
    } catch {
      set({ hostOnline: false });
    }
  },

  pairWithPin: async (pin) => {
    try {
      await api.pair(pin, detectDeviceLabel());
      set({ paired: true });
      const [st, fsrs] = await Promise.all([api.getState(), api.getFsrs()]);
      set({
        progress: st.progress,
        unlockedModules: st.unlockedModules,
        settings: st.settings,
        duePagerCount: st.duePagerCount,
        stationMasteryPct: st.stationMasteryPct,
        fsrsCards: fsrs.cards,
      });
      audioEngine.play('pass');
      return { ok: true };
    } catch (e) {
      audioEngine.play('fail');
      return { ok: false, error: (e as Error).message };
    }
  },

  setView: (view) => {
    audioEngine.play('click');
    set({ activeView: view });
    if (view === 'hub') audioEngine.startAmbience(55);
  },

  openWorld: (worldId) => {
    audioEngine.play('toggle');
    const wm = getWorldMeta(worldId);
    audioEngine.startAmbience(wm.ambientFreq);
    set({ activeWorldId: worldId, activeView: 'world', lastResult: null });
    void api.logEvent({ eventType: 'WORLD_ENTER', worldId, competency: `world:${worldId}`, payload: {} }).catch(() => {});
  },

  openMission: (missionId) => {
    audioEngine.play('click');
    const worldId = Number(missionId.split('.')[0]) as WorldId;
    const wm = getWorldMeta(worldId);
    audioEngine.startAmbience(wm.ambientFreq);
    set({ activeWorldId: worldId, activeMissionId: missionId, activeView: 'mission', lastResult: null });
    void api
      .logEvent({ eventType: 'MISSION_START', missionId, worldId, competency: `mission:${missionId}`, payload: {} })
      .catch(() => {});
  },

  setConnectModal: (open) => {
    audioEngine.play('click');
    set({ showConnectModal: open });
  },

  setSettingsDrawer: (open) => {
    audioEngine.play('click');
    set({ showSettingsDrawer: open });
  },

  setToolkitDrawer: (open) => {
    audioEngine.play('click');
    set({ showToolkitDrawer: open });
  },

  openArcade: (mode = null) => {
    audioEngine.play('click');
    set({ activeView: 'arcade', activeArcadeMode: mode });
  },

  refreshLeaderboard: async (mode) => {
    try {
      const res = await api.getLeaderboard(mode, 50);
      set({ leaderboard: res.entries });
    } catch {
      // ignore while offline
    }
  },

  submitArcadeScore: async (payload) => {
    try {
      const res = await api.submitArcadeScore({
        ...payload,
        pacingMode: get().settings.pacingMode ?? 'arcade',
        deviceLabel: detectDeviceLabel(),
      });
      await get().refreshLeaderboard(payload.modeId);
      get().pushToast(`Hall of Fame #${res.rank}: ${res.record.score.toLocaleString()} pts`, 'pass');
      return { ok: true, rank: res.rank };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  },

  completePracticalMission: async (payload) => {
    const before = computeArchitectStats(get().progress, get().unlockedModules.length, get().practicalCompletions);
    try {
      const res = await api.completePracticalMission(payload);
      set({ practicalCompletions: res.completions });
      const after = computeArchitectStats(get().progress, get().unlockedModules.length, res.completions);
      const leveledUp = after.level > before.level;
      audioEngine.play(leveledUp ? 'boss_clear' : 'victory');
      if (res.newlyCompleted) {
        get().pushToast(
          leveledUp
            ? `LEVEL UP! LVL ${before.level} → LVL ${after.level} (+${payload.xpEarned} XP)`
            : `Mission Complete! +${payload.xpEarned} XP · +${payload.tokensEarned} TKN`,
          'pass',
        );
      }
      return {
        ok: true,
        newlyCompleted: res.newlyCompleted,
        leveledUp,
        prevLevel: before.level,
        newLevel: after.level,
      };
    } catch {
      return {
        ok: false,
        newlyCompleted: false,
        leveledUp: false,
        prevLevel: before.level,
        newLevel: before.level,
      };
    }
  },

  setWelcomeGuide: (open) => {
    audioEngine.play('click');
    set({ showWelcomeGuide: open });
  },

  dismissWelcomeGuide: async (startPlay = false) => {
    set({ showWelcomeGuide: false });
    await get().updateSettings({ onboardingDismissed: true });
    if (startPlay) {
      set({ activeView: 'play' });
    }
  },

  setLibraryTab: (tab) => {
    audioEngine.play('click');
    set({ libraryTab: tab });
  },

  toggleEquipArtifact: (artifactId) => {
    audioEngine.play('toggle');
    set((s) => {
      const exists = s.equippedArtifactIds.includes(artifactId);
      const next = exists
        ? s.equippedArtifactIds.filter((id) => id !== artifactId)
        : [...s.equippedArtifactIds.slice(-5), artifactId];
      return { equippedArtifactIds: next };
    });
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    audioEngine.updateSettings({
      master: next.masterVolume,
      sfx: next.sfxVolume,
      ambience: next.ambienceVolume,
      muted: next.muted,
    });
    try {
      const res = await api.updateSettings(patch);
      set({ settings: res.settings });
    } catch {
      // keep local state until reconnected
    }
  },

  submitMissionResult: async (missionId, worldId, result, unlockModuleName) => {
    set({ lastResult: result });
    if (result.passed) {
      const isBoss = missionId === '1.4' || missionId === '2.3' || missionId === '3.3' || missionId === '4.3' || missionId === '5.1' || missionId === '5.3' || missionId === '6.3';
      audioEngine.play(isBoss ? 'boss_clear' : 'pass');
      set((s) => ({
        failedAttempts: { ...s.failedAttempts, [missionId]: 0 },
      }));
    } else {
      audioEngine.play('fail');
      set((s) => ({
        shakePulse: s.shakePulse + 1,
        failedAttempts: { ...s.failedAttempts, [missionId]: (s.failedAttempts[missionId] ?? 0) + 1 },
      }));
    }

    try {
      const saved = await api.recordRun({
        missionId,
        worldId,
        score: result.score,
        x: result.metrics.x,
        y: result.metrics.y,
        z: result.metrics.z,
        passed: result.passed,
        deviceLabel: detectDeviceLabel(),
        unlockModule:
          result.passed && unlockModuleName
            ? {
                id: `mod-${missionId}`,
                name: unlockModuleName,
                summary: `Unlocked by clearing Mission ${missionId} (${result.score}/100).`,
              }
            : undefined,
      });
      const st = await api.getState();
      set({
        progress: st.progress,
        unlockedModules: st.unlockedModules,
        stationMasteryPct: st.stationMasteryPct,
        duePagerCount: st.duePagerCount,
      });
      if (saved.moduleUnlocked && unlockModuleName) {
        get().pushToast(`Module unlocked: ${unlockModuleName}`, 'pass');
      }
    } catch {
      // offline state overlay handles disconnect
    }
  },

  refreshFsrs: async () => {
    try {
      const res = await api.getFsrs();
      const now = Date.now();
      const due = res.cards.filter((c) => new Date(c.due).getTime() <= now).length;
      set({ fsrsCards: res.cards, duePagerCount: due });
    } catch {
      // ignore while offline
    }
  },

  pushToast: (text, tone = 'info') => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { id: Date.now(), text, tone } });
    toastTimer = setTimeout(() => set({ toast: null }), 3800);
  },

  clearToast: () => set({ toast: null }),
}));
