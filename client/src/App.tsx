import React, { useEffect, useMemo } from 'react';
import {
  Compass,
  BellRing,
  Layers,
  BookOpen,
  Smartphone,
  Settings,
  Volume2,
  VolumeX,
  ArrowLeft,
  CheckCircle2,
  Shield,
  HelpCircle,
  GraduationCap,
  Play,
  Clock,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MISSION_LIST, WORLDS, getWorldMeta, getWorldMissions } from '@shared/missions';
import { LEARNING_CONTENT } from '@shared/learningContent';
import { computeArchitectStats } from '@shared/rpgData';
import { useGameStore } from '@client/store/gameStore';
import { audioEngine } from '@client/audio/audioEngine';
import { WorldMapCanvas } from '@client/game/WorldMapCanvas';
import { ZoneExplorerCanvas } from '@client/game/ZoneExplorerCanvas';
import { ArchitectPortrait } from '@client/game/characterRig';
import { LoadoutScreen } from '@client/components/rpg/LoadoutScreen';
import { SkillTreeScreen } from '@client/components/rpg/SkillTreeScreen';
import { CommandHubModal } from '@client/components/rpg/CommandHubModal';
import { MissionView } from '@client/components/MissionView';
import { PagerDrillView } from '@client/components/PagerDrillView';
import { ResourceCodex } from '@client/components/ResourceCodex';
import { WelcomeGuideModal } from '@client/components/WelcomeGuideModal';
import {
  ConnectDeviceModal,
  HostOfflineOverlay,
  PinGateModal,
  SettingsDrawer,
} from '@client/components/Overlays';
import type { WorldId } from '@shared/types';

export const App: React.FC = () => {
  const initialized = useGameStore((s) => s.initialized);
  const bootstrap = useGameStore((s) => s.bootstrap);
  const activeView = useGameStore((s) => s.activeView);
  const activeWorldId = useGameStore((s) => s.activeWorldId);
  const progress = useGameStore((s) => s.progress);
  const unlockedModules = useGameStore((s) => s.unlockedModules);
  const equippedArtifactIds = useGameStore((s) => s.equippedArtifactIds);
  const settings = useGameStore((s) => s.settings);
  const duePagerCount = useGameStore((s) => s.duePagerCount);
  const stationMasteryPct = useGameStore((s) => s.stationMasteryPct);
  const toast = useGameStore((s) => s.toast);
  const shakePulse = useGameStore((s) => s.shakePulse);

  const setView = useGameStore((s) => s.setView);
  const openWorld = useGameStore((s) => s.openWorld);
  const openMission = useGameStore((s) => s.openMission);
  const toggleEquipArtifact = useGameStore((s) => s.toggleEquipArtifact);
  const setConnectModal = useGameStore((s) => s.setConnectModal);
  const setSettingsDrawer = useGameStore((s) => s.setSettingsDrawer);
  const setWelcomeGuide = useGameStore((s) => s.setWelcomeGuide);
  const updateSettings = useGameStore((s) => s.updateSettings);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Unlock iOS Safari / browser Web Audio on first user gesture
  useEffect(() => {
    const unlockOnce = () => audioEngine.unlock();
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('touchend', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchend', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Keyboard shortcuts 1-6 on Hub
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeView !== 'hub') return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 6) {
        openWorld(num as WorldId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeView, openWorld]);

  const activeWorld = getWorldMeta(activeWorldId);
  const activeWorldMissions = getWorldMissions(activeWorldId);

  // Recommend the first uncleared mission so new players never feel lost
  const nextRecommended = useMemo(() => {
    return (
      MISSION_LIST.find((m) => {
        const st = progress[m.id]?.status;
        return st !== 'cleared' && st !== 'mastered';
      }) ?? MISSION_LIST[0]
    );
  }, [progress]);
  const completedCount = useMemo(() => {
    return MISSION_LIST.filter((m) => {
      const st = progress[m.id]?.status;
      return st === 'cleared' || st === 'mastered';
    }).length;
  }, [progress]);
  const recGuide = LEARNING_CONTENT[nextRecommended.id];
  const recWorld = getWorldMeta(nextRecommended.worldId);
  const stats = useMemo(
    () => computeArchitectStats(progress, unlockedModules.length),
    [progress, unlockedModules.length],
  );

  const navItems = [
    { id: 'hub' as const, label: 'World Map', testId: 'nav-hub', icon: Compass },
    { id: 'loadout' as const, label: 'Loadout', testId: 'nav-loadout', icon: ShieldCheck },
    { id: 'ladder' as const, label: 'Skills', testId: 'nav-ladder', icon: Layers },
    { id: 'command-hub' as const, label: 'Hub', testId: 'nav-command-hub', icon: Radio },
    { id: 'pager' as const, label: 'Drills', testId: 'nav-pager', icon: BellRing, badge: duePagerCount },
    { id: 'codex' as const, label: 'Library', testId: 'nav-codex', icon: BookOpen },
  ];

  const mobileNavItems = [
    { id: 'hub' as const, label: 'Map', testId: 'nav-hub', icon: Compass },
    { id: 'loadout' as const, label: 'Gear', testId: 'nav-loadout', icon: ShieldCheck },
    { id: 'ladder' as const, label: 'Skills', testId: 'nav-ladder', icon: Layers },
    { id: 'pager' as const, label: 'Drills', testId: 'nav-pager', icon: BellRing, badge: duePagerCount },
    { id: 'codex' as const, label: 'Library', testId: 'nav-codex', icon: BookOpen },
  ];

  return (
    <div className="blueprint-grid flex min-h-screen flex-col bg-[#10141B] text-[#EAE4D7]">
      {/* Top telemetry bar */}
      <header className="safe-top sticky top-0 z-30 border-b border-[#2B3546] bg-[#10141B]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <button
            onClick={() => setView('hub')}
            className="flex min-h-[40px] items-center gap-2.5 text-left"
          >
            <ArchitectPortrait size={34} mood="focused" className="hidden sm:block" />
            <img src="/favicon.svg" alt="" className="h-8 w-8 shrink-0 sm:hidden" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-[#EAE4D7] sm:text-base">
                Neural Forge
              </div>
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#00E5FF] sm:whitespace-nowrap">
                LVL {stats.level} · {completedCount}/{MISSION_LIST.length}
                <span className="hidden sm:inline"> · {stats.tokens} TKN</span>
              </div>
            </div>
          </button>

          {/* Desktop/tablet navigation */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id || (item.id === 'hub' && (activeView === 'world' || activeView === 'mission'));
              return (
                <button
                  key={item.id}
                  data-testid={item.testId}
                  onClick={() => setView(item.id)}
                  className={`relative inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition ${
                    active ? 'bg-[#1F2734] text-[#F2A65A]' : 'text-[#9AA3B2] hover:bg-[#171D27] hover:text-[#EAE4D7]'
                  }`}
                >
                  <Icon size={15} />
                  {item.label}
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono-tech rounded-full bg-[#E85D4A] px-1.5 py-0.5 text-[10px] font-bold text-[#EAE4D7]">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Action utilities */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                audioEngine.play('toggle');
                void updateSettings({ guidedMode: !settings.guidedMode });
              }}
              data-testid="guided-mode-toggle"
              title="Toggle beginner-friendly Guided Mode vs compact Architect Mode"
              className={`touch-btn hidden items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition lg:inline-flex ${
                settings.guidedMode
                  ? 'border-[#F2A65A]/55 bg-[#F2A65A]/12 text-[#F2A65A]'
                  : 'border-[#2B3546] bg-[#171D27] text-[#9AA3B2]'
              }`}
            >
              <GraduationCap size={15} />
              <span>{settings.guidedMode ? 'Guided' : 'Pro'}</span>
            </button>
            <button
              onClick={() => setWelcomeGuide(true)}
              data-testid="guide-btn"
              aria-label="Open Quick Start Guide"
              className="touch-btn inline-flex items-center gap-1 rounded-lg border border-[#2B3546] bg-[#171D27] px-2.5 text-xs font-medium text-[#EAE4D7] hover:border-[#F2A65A]"
            >
              <HelpCircle size={15} className="text-[#F2A65A]" />
              <span className="hidden sm:inline">Guide</span>
            </button>
            <button
              onClick={() => setConnectModal(true)}
              data-testid="connect-mobile-btn"
              className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#3CC7B5]/45 bg-[#3CC7B5]/10 px-2.5 text-xs font-medium text-[#3CC7B5] hover:bg-[#3CC7B5]/20 sm:px-3"
              aria-label="Connect Phone or Tablet"
            >
              <Smartphone size={15} />
              <span className="hidden sm:inline">Phone/LAN</span>
            </button>
            <button
              onClick={() => {
                audioEngine.unlock();
                void updateSettings({ muted: !settings.muted });
              }}
              data-testid="audio-mute-btn"
              aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              className="touch-btn inline-flex items-center justify-center rounded-lg border border-[#2B3546] bg-[#171D27] text-[#EAE4D7] hover:border-[#F2A65A]"
            >
              {settings.muted ? <VolumeX size={16} className="text-[#E85D4A]" /> : <Volume2 size={16} className="text-[#3CC7B5]" />}
            </button>
            <button
              onClick={() => setSettingsDrawer(true)}
              data-testid="settings-btn"
              aria-label="Open Settings"
              className="touch-btn inline-flex items-center justify-center rounded-lg border border-[#2B3546] bg-[#171D27] text-[#EAE4D7] hover:border-[#F2A65A]"
            >
              <Settings size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main stage */}
      <motion.main
        key={shakePulse}
        animate={!settings.disableShake && !settings.reducedMotion && shakePulse > 0 ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
        transition={{ duration: 0.22 }}
        className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-24 sm:px-5 md:pb-8"
      >
        {!initialized ? (
          <div className="panel-card p-8 text-center font-mono-tech text-sm text-[#9AA3B2]">
            Connecting to local host server…
          </div>
        ) : activeView === 'hub' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="font-mono-tech text-xs uppercase tracking-wider text-[#3CC7B5]">
                  MIT Open-Source · Learn AI Engineering Hands-On
                </div>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#EAE4D7] sm:text-3xl">
                  Welcome back, {settings.playerName}.
                </h1>
                <p className="mt-1 text-sm text-[#9AA3B2]">
                  {settings.guidedMode
                    ? 'Guided Mode is ON — every mission starts with a 60-second plain-English explainer.'
                    : 'Pro Mode is ON — jump straight into labs with compact controls.'}
                </p>
              </div>
              <div className="panel-inset flex items-center gap-4 px-4 py-2.5 font-mono-tech text-xs">
                <div>
                  <span className="text-[#9AA3B2]">Progress </span>
                  <span className="font-bold text-[#F2A65A]">{stationMasteryPct}%</span>
                </div>
                <div>
                  <span className="text-[#9AA3B2]">Drills Due </span>
                  <span className={`font-bold ${duePagerCount > 0 ? 'text-[#E85D4A]' : 'text-[#3CC7B5]'}`}>
                    {duePagerCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Prominent Start Here / Continue card */}
            <div
              data-testid="start-here-card"
              className="panel-card flex flex-col justify-between gap-4 border-[#F2A65A]/45 bg-gradient-to-r from-[#171D27] to-[#1A222E] p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
                  <span className="rounded bg-[#F2A65A]/20 px-2 py-0.5 font-bold uppercase text-[#F2A65A]">
                    {completedCount === 0 ? 'Start Here' : 'Continue Next'}
                  </span>
                  <span style={{ color: recWorld.color }}>
                    {recWorld.code} · Mission {nextRecommended.id}
                  </span>
                  <span className="rounded border border-[#2B3546] bg-[#0B0E14] px-2 py-0.5 text-[#9AA3B2]">
                    {recGuide.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#9AA3B2]">
                    <Clock size={12} /> {recGuide.estimatedMinutes}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#EAE4D7]">{nextRecommended.title}</h2>
                <p className="max-w-2xl text-xs leading-relaxed text-[#9AA3B2]">
                  {nextRecommended.subtitle}
                </p>
              </div>
              <button
                type="button"
                data-testid="start-next-mission-btn"
                onClick={() => openMission(nextRecommended.id)}
                className="touch-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-5 py-3 text-sm font-bold text-[#10141B] transition hover:bg-[#f5b470]"
              >
                <Play size={16} />
                {completedCount === 0 ? 'Start Mission 1.1' : `Play Mission ${nextRecommended.id}`}
              </button>
            </div>

            <WorldMapCanvas
              progress={progress}
              recommendedWorldId={nextRecommended.worldId}
              reducedMotion={settings.reducedMotion}
              onEnterWorld={openWorld}
              onOpenCommandHub={() => setView('command-hub')}
              onOpenLoadout={() => setView('loadout')}
              onOpenSkillTree={() => setView('ladder')}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {WORLDS.map((w) => {
                const cleared = w.missionIds.filter((id) => {
                  const st = progress[id]?.status;
                  return st === 'cleared' || st === 'mastered';
                }).length;
                const pct = Math.round((cleared / w.missionIds.length) * 100);
                const isRecommended = w.id === nextRecommended.worldId;
                return (
                  <button
                    key={w.id}
                    onClick={() => openWorld(w.id)}
                    data-testid={`world-card-${w.id}`}
                    className={`panel-card flex flex-col items-start gap-2 p-4 text-left transition hover:border-[#F2A65A] ${
                      isRecommended ? 'border-[#F2A65A]/55' : ''
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono-tech text-xs font-bold" style={{ color: w.color }}>
                        Step {w.id} of 6 · {w.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isRecommended && (
                          <span className="font-mono-tech rounded bg-[#F2A65A]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F2A65A]">
                            Next
                          </span>
                        )}
                        <span className="font-mono-tech text-xs text-[#EAE4D7]">{cleared}/{w.missionIds.length}</span>
                      </div>
                    </div>
                    <h2 className="text-base font-bold text-[#EAE4D7]">{w.title}</h2>
                    <p className="text-xs leading-relaxed text-[#9AA3B2]">{w.tagline}</p>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0E14]">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: pct >= 85 ? '#3CC7B5' : w.color }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : activeView === 'world' ? (
          <div className="space-y-4" data-testid={`world-view-${activeWorld.id}`}>
            <button
              onClick={() => setView('hub')}
              className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#F2A65A]"
            >
              <ArrowLeft size={14} /> Back to Campaign Map
            </button>
            <div className="panel-card p-5">
              <div className="font-mono-tech text-xs font-bold" style={{ color: activeWorld.color }}>
                STEP {activeWorld.id} OF 6 · BAY {activeWorld.code} · {activeWorld.courseParts}
              </div>
              <h1 className="mt-1 text-2xl font-bold text-[#EAE4D7]">{activeWorld.title}</h1>
              <p className="mt-1 text-sm text-[#9AA3B2]">{activeWorld.tagline}</p>
            </div>

            <ZoneExplorerCanvas
              worldId={activeWorld.id}
              missions={activeWorldMissions}
              progress={progress}
              reducedMotion={settings.reducedMotion}
              onEnterMission={openMission}
              onOpenCommandHub={() => setView('command-hub')}
            />

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {activeWorldMissions.map((m, idx) => {
                const p = progress[m.id];
                const done = p?.status === 'cleared' || p?.status === 'mastered';
                const guide = LEARNING_CONTENT[m.id];
                return (
                  <button
                    key={m.id}
                    onClick={() => openMission(m.id)}
                    data-testid={`mission-card-${m.id}`}
                    className={`panel-card flex flex-col items-start gap-2 p-4 text-left transition hover:border-[#F2A65A] ${
                      done ? 'border-[#3CC7B5]/50' : ''
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-xs font-bold">
                        <span style={{ color: activeWorld.color }}>
                          #{idx + 1} · {m.id}
                        </span>
                        <span className="rounded border border-[#2B3546] bg-[#0B0E14] px-1.5 py-0.5 text-[10px] font-medium text-[#9AA3B2]">
                          {guide.difficulty}
                        </span>
                        <span className="text-[10px] font-normal text-[#6B7688]">{guide.estimatedMinutes}</span>
                      </div>
                      {done ? (
                        <span className="font-mono-tech inline-flex items-center gap-1 text-xs text-[#3CC7B5]">
                          <CheckCircle2 size={14} /> {p.bestScore}/100
                        </span>
                      ) : m.isBoss ? (
                        <Shield size={14} className="text-[#E85D4A]" />
                      ) : null}
                    </div>
                    <h2 className="text-base font-bold text-[#EAE4D7]">{m.title}</h2>
                    <p className="text-xs text-[#9AA3B2]">{m.subtitle}</p>
                    <div className="font-mono-tech text-[10px] uppercase text-[#6B7688]">
                      Unlocks skill: {m.unlocksModule}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : activeView === 'mission' ? (
          <MissionView />
        ) : activeView === 'pager' ? (
          <PagerDrillView />
        ) : activeView === 'loadout' ? (
          <LoadoutScreen
            playerName={settings.playerName}
            progress={progress}
            unlockedCount={unlockedModules.length}
            equippedIds={equippedArtifactIds}
            reducedMotion={settings.reducedMotion}
            onToggleEquip={toggleEquipArtifact}
            onBack={() => setView('hub')}
            onOpenMission={openMission}
          />
        ) : activeView === 'command-hub' ? (
          <CommandHubModal
            initialWorldId={activeWorldId}
            onBack={() => setView('hub')}
            onLaunchMission={openMission}
          />
        ) : activeView === 'ladder' || activeView === 'skilltree' ? (
          <SkillTreeScreen
            playerName={settings.playerName}
            progress={progress}
            unlockedCount={unlockedModules.length}
            onBack={() => setView('hub')}
            onLaunchMission={openMission}
          />
        ) : (
          <ResourceCodex />
        )}
      </motion.main>

      {/* Mobile bottom thumb bar (<768px) */}
      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[#2B3546] bg-[#10141B]/95 backdrop-blur-sm md:hidden"
      >
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1.5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id || (item.id === 'hub' && (activeView === 'world' || activeView === 'mission'));
            return (
              <button
                key={item.id}
                data-testid={`mobile-${item.testId}`}
                onClick={() => setView(item.id)}
                className={`touch-btn relative flex flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium ${
                  active ? 'bg-[#1F2734] text-[#F2A65A]' : 'text-[#9AA3B2]'
                }`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="font-mono-tech absolute right-3 top-1 rounded-full bg-[#E85D4A] px-1 text-[9px] font-bold text-[#EAE4D7]">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast notifications */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            className={`fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl md:bottom-6 ${
              toast.tone === 'pass'
                ? 'border-[#3CC7B5]/60 bg-[#171D27] text-[#3CC7B5]'
                : toast.tone === 'warn'
                  ? 'border-[#F2A65A]/60 bg-[#171D27] text-[#F2A65A]'
                  : 'border-[#3E4D66] bg-[#171D27] text-[#EAE4D7]'
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <WelcomeGuideModal />
      <ConnectDeviceModal />
      <SettingsDrawer />
      <PinGateModal />
      <HostOfflineOverlay />
    </div>
  );
};
