import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Lightbulb,
  BookOpen,
  Wrench,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { MISSIONS, WORLDS, getWorldMeta, getWorldMissions } from '@shared/missions';
import { LEARNING_CONTENT } from '@shared/learningContent';
import { useGameStore } from '@client/store/gameStore';
import { ParetoChart } from '@client/components/ParetoChart';
import { HintTutorDrawer } from '@client/components/HintTutorDrawer';
import { TermPopover } from '@client/components/TermPopover';
import { DebugArenaBanner } from '@client/components/rpg/DebugArenaBanner';
import { VictoryScorecard } from '@client/components/rpg/VictoryScorecard';
import type { MissionId, VerifierResult, WorldId } from '@shared/types';
import { Mission11Lab, Mission12Lab, Mission13Lab, Mission14Lab } from '@client/worlds/World1Labs';
import { Mission21Lab, Mission22Lab, Mission23Lab } from '@client/worlds/World2Labs';
import { Mission31Lab, Mission32Lab, Mission33Lab } from '@client/worlds/World3Labs';
import { Mission41Lab, Mission42Lab, Mission43Lab } from '@client/worlds/World4Labs';
import { Mission51Lab, Mission52Lab, Mission53Lab } from '@client/worlds/World5Labs';
import { Mission61Lab, Mission62Lab, Mission63Lab } from '@client/worlds/World6Labs';

const LAB_MAP: Record<MissionId, React.FC<{ onVerify: (r: VerifierResult) => void }>> = {
  '1.1': Mission11Lab,
  '1.2': Mission12Lab,
  '1.3': Mission13Lab,
  '1.4': Mission14Lab,
  '2.1': Mission21Lab,
  '2.2': Mission22Lab,
  '2.3': Mission23Lab,
  '3.1': Mission31Lab,
  '3.2': Mission32Lab,
  '3.3': Mission33Lab,
  '4.1': Mission41Lab,
  '4.2': Mission42Lab,
  '4.3': Mission43Lab,
  '5.1': Mission51Lab,
  '5.2': Mission52Lab,
  '5.3': Mission53Lab,
  '6.1': Mission61Lab,
  '6.2': Mission62Lab,
  '6.3': Mission63Lab,
};

const FRIENDLY_CATEGORY: Record<string, string> = {
  F2P: 'CORE GOAL',
  P2P: 'NO BREAKAGE',
  PERF: 'SPEED / BUDGET',
  SECURITY: 'SECURITY',
};

export const MissionView: React.FC = () => {
  const missionId = useGameStore((s) => s.activeMissionId);
  const guidedMode = useGameStore((s) => s.settings.guidedMode);
  const reducedMotion = useGameStore((s) => s.settings.reducedMotion);
  const progress = useGameStore((s) => s.progress);
  const unlockedModules = useGameStore((s) => s.unlockedModules);
  const failedAttempts = useGameStore((s) => s.failedAttempts[missionId] ?? 0);
  const openWorld = useGameStore((s) => s.openWorld);
  const openMission = useGameStore((s) => s.openMission);
  const setView = useGameStore((s) => s.setView);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const lastResult = useGameStore((s) => s.lastResult);
  const submitMissionResult = useGameStore((s) => s.submitMissionResult);

  const [primerOpen, setPrimerOpen] = useState(guidedMode);
  const [mobileStage, setMobileStage] = useState<'learn' | 'practice'>(guidedMode ? 'learn' : 'practice');

  useEffect(() => {
    setPrimerOpen(guidedMode);
    setMobileStage(guidedMode ? 'learn' : 'practice');
  }, [missionId, guidedMode]);

  const mission = MISSIONS[missionId];
  const guide = LEARNING_CONTENT[mission.id];
  const world = getWorldMeta(mission.worldId);
  const worldMissions = getWorldMissions(mission.worldId);
  const missionIndex = worldMissions.findIndex((m) => m.id === mission.id);
  const nextMission = worldMissions[missionIndex + 1];
  const nextWorld = WORLDS.find((w) => w.id === (mission.worldId + 1));
  const Lab = LAB_MAP[mission.id];

  const handleVerify = (result: VerifierResult) => {
    void submitMissionResult(mission.id, mission.worldId, result, mission.unlocksModule);
  };

  const scrollToHints = () => {
    const el = document.getElementById('nf-hint-drawer');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const primerContent = (
    <div className="space-y-3 text-sm">
      <div
        className="panel-inset border-l-2 p-3.5 text-xs leading-relaxed text-[#EAE4D7]"
        style={{ borderLeftColor: '#F2A65A' }}
      >
        <div className="font-mono-tech mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F2A65A]">
          <Lightbulb size={13} /> Everyday Analogy
        </div>
        {guide.analogy}
      </div>

      <div className="space-y-1.5">
        <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#9AA3B2]">
          How It Works (3 Quick Points)
        </div>
        <ol className="space-y-1.5">
          {guide.conceptSteps.map((step, i) => (
            <li key={i} className="panel-inset flex items-start gap-2.5 p-2.5 text-xs leading-relaxed text-[#EAE4D7]/95">
              <span
                className="font-mono-tech flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-[#10141B]"
                style={{ backgroundColor: world.color }}
              >
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <TermPopover termIds={guide.glossaryTerms} />

      <div className="rounded-lg border border-[#2B3546] bg-[#10141B] p-3 text-xs text-[#9AA3B2]">
        <strong className="mr-1.5 text-[#3CC7B5]">What to adjust:</strong>
        {guide.controlGuide}
      </div>
    </div>
  );

  return (
    <div className="space-y-4" data-testid={`mission-view-${mission.id}`}>
      {/* Breadcrumb & metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => openWorld(mission.worldId)}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#F2A65A]"
        >
          <ArrowLeft size={14} /> {world.code}: {world.title}
        </button>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[11px] text-[#9AA3B2]">
          <span className="rounded border border-[#2B3546] bg-[#171D27] px-2 py-1">
            {missionIndex + 1}/{worldMissions.length} in {world.code}
          </span>
          <span className="rounded border border-[#2B3546] bg-[#171D27] px-2 py-1 text-[#EAE4D7]">
            {guide.difficulty}
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-[#2B3546] bg-[#171D27] px-2 py-1">
            <Clock size={11} /> {guide.estimatedMinutes}
          </span>
          {mission.isBoss && (
            <span className="inline-flex items-center gap-1 rounded border border-[#E85D4A]/50 bg-[#E85D4A]/15 px-2 py-1 text-[#E85D4A]">
              <Shield size={11} /> BOSS
            </span>
          )}
          <button
            type="button"
            onClick={() => void updateSettings({ guidedMode: !guidedMode })}
            className={`inline-flex min-h-[30px] items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
              guidedMode
                ? 'border-[#F2A65A]/55 bg-[#F2A65A]/15 text-[#F2A65A]'
                : 'border-[#2B3546] bg-[#171D27] text-[#9AA3B2]'
            }`}
          >
            <GraduationCap size={12} /> {guidedMode ? 'Guided' : 'Pro'}
          </button>
        </div>
      </div>

      {/* Mission Brief */}
      <div className="panel-card p-4 sm:p-5">
        <div className="font-mono-tech text-xs font-bold" style={{ color: world.color }}>
          MISSION {mission.id} · {mission.courseParts.join(' · ')}
        </div>
        <h1 className="mt-1 text-xl font-bold text-[#EAE4D7]">{mission.title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#9AA3B2]">{mission.brief}</p>
        <div className="panel-inset mt-3 border-l-2 p-3 text-xs text-[#EAE4D7]" style={{ borderLeftColor: world.color }}>
          <strong className="mr-1.5 uppercase text-[#F2A65A]">Your Goal:</strong>
          {mission.objective}
        </div>
      </div>

      {/* Mobile <640px crisp 2-tab pill switcher (keeps lab controls reachable without endless scrolling) */}
      <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#2B3546] bg-[#0B0E14] p-1 sm:hidden">
        <button
          type="button"
          data-testid="mobile-stage-learn"
          onClick={() => setMobileStage('learn')}
          className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-bold transition ${
            mobileStage === 'learn' ? 'bg-[#F2A65A] text-[#10141B]' : 'text-[#9AA3B2]'
          }`}
        >
          <BookOpen size={14} /> 1. Learn Concept
        </button>
        <button
          type="button"
          data-testid="mobile-stage-practice"
          onClick={() => setMobileStage('practice')}
          className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-bold transition ${
            mobileStage === 'practice' ? 'bg-[#3CC7B5] text-[#10141B]' : 'text-[#9AA3B2]'
          }`}
        >
          <Wrench size={14} /> 2. Practice Lab
        </button>
      </div>

      {/* Desktop/Tablet collapsible Concept Primer + Mobile Learn Tab */}
      <div
        data-testid="concept-primer"
        className={`panel-card overflow-hidden ${mobileStage === 'learn' ? 'block' : 'hidden sm:block'}`}
      >
        <button
          type="button"
          onClick={() => setPrimerOpen((o) => !o)}
          className="touch-btn flex w-full items-center justify-between px-4 py-3 text-left text-sm font-bold text-[#EAE4D7] hover:bg-[#1F2734]"
        >
          <span className="flex items-center gap-2">
            <BookOpen size={16} className="text-[#F2A65A]" />
            60-Second Concept Primer — Understand Before You Solve
          </span>
          <span className="hidden sm:inline">
            {primerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>
        {(primerOpen || mobileStage === 'learn') && (
          <div className="space-y-4 border-t border-[#2B3546] p-4">
            {primerContent}
            <button
              type="button"
              data-testid="mobile-start-practice-btn"
              onClick={() => setMobileStage('practice')}
              className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3CC7B5] px-4 py-3 text-sm font-bold text-[#10141B] sm:hidden"
            >
              Got It — Open Practice Lab →
            </button>
          </div>
        )}
      </div>

      {/* Interactive Practice Lab (visible on Desktop always, or on Mobile Practice tab) */}
      <div className={mobileStage === 'practice' ? 'block space-y-4' : 'hidden space-y-4 sm:block'}>
        {/* Gentle coaching nudge after 2 failed tries */}
        {failedAttempts >= 2 && !lastResult?.passed && (
          <div className="panel-card flex flex-wrap items-center justify-between gap-2 border-[#F2A65A]/55 bg-[#F2A65A]/10 p-3.5 text-xs text-[#EAE4D7]">
            <span>
              <strong className="text-[#F2A65A]">Stuck? No problem!</strong> You&apos;ve tried {failedAttempts} times — open a gentle step-by-step hint below.
            </span>
            <button
              type="button"
              onClick={scrollToHints}
              className="touch-btn rounded-lg bg-[#F2A65A] px-3 py-1.5 font-bold text-[#10141B]"
            >
              Show Hint 1
            </button>
          </div>
        )}

        <DebugArenaBanner
          missionId={mission.id}
          lastResult={lastResult}
          reducedMotion={reducedMotion}
        />

        <div data-testid="practice-lab-card" className="panel-card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] pb-2.5">
            <span className="font-mono-tech flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#3CC7B5]">
              <Wrench size={13} /> Interactive Practice Lab
            </span>
            <button
              type="button"
              onClick={scrollToHints}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#2B3546] bg-[#10141B] px-2.5 text-xs text-[#F2A65A] hover:border-[#F2A65A]"
            >
              <Lightbulb size={13} /> Need a Hint?
            </button>
          </div>
          <Lab onVerify={handleVerify} />
        </div>

        {lastResult && (
          <div
            data-testid="mission-result-card"
            className={`panel-card space-y-4 p-4 sm:p-5 ${lastResult.passed ? 'border-[#3CC7B5]/60' : 'border-[#E85D4A]/60'}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {lastResult.passed ? (
                  <CheckCircle2 size={24} className="shrink-0 text-[#3CC7B5]" />
                ) : (
                  <AlertTriangle size={24} className="shrink-0 text-[#E85D4A]" />
                )}
                <div>
                  <div className="text-base font-bold text-[#EAE4D7]">
                    {lastResult.passed ? 'Contract Cleared!' : 'Almost There — Check Items Below'} — {lastResult.score}/100
                  </div>
                  <div className="text-xs text-[#9AA3B2]">{lastResult.summary}</div>
                </div>
              </div>
              {lastResult.passed && nextMission ? (
                <button
                  onClick={() => openMission(nextMission.id)}
                  className="touch-btn rounded-lg bg-[#3CC7B5] px-4 text-xs font-bold text-[#10141B] hover:bg-[#50d4c3]"
                >
                  Next Mission ({nextMission.id}) →
                </button>
              ) : lastResult.passed && nextWorld ? (
                <button
                  data-testid="advance-next-world-btn"
                  onClick={() => openWorld(nextWorld.id as WorldId)}
                  className="touch-btn rounded-lg bg-[#F2A65A] px-4 text-xs font-bold text-[#10141B] hover:bg-[#f5b470]"
                >
                  Advance to World {nextWorld.id} →
                </button>
              ) : lastResult.passed ? (
                <button
                  onClick={() => setView('hub')}
                  className="touch-btn rounded-lg bg-[#3CC7B5] px-4 text-xs font-bold text-[#10141B]"
                >
                  Back to Campaign Map →
                </button>
              ) : null}
            </div>

            {lastResult.passed && (
              <VictoryScorecard
                mission={mission}
                result={lastResult}
                progress={progress}
                unlockedCount={unlockedModules.length}
                onOpenLoadout={() => setView('loadout')}
                onOpenSkillTree={() => setView('ladder')}
              />
            )}

            {lastResult.passed && (
              <div
                data-testid="real-world-takeaway"
                className="panel-inset border-[#3CC7B5]/45 bg-[#3CC7B5]/8 p-3.5 text-xs leading-relaxed text-[#EAE4D7]"
              >
                <div className="font-mono-tech mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#3CC7B5]">
                  <Sparkles size={13} /> Why This Works in Real AI Systems
                </div>
                {guide.takeaway}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {lastResult.checks.map((c) => (
                <div key={c.id} className="panel-inset flex items-start gap-2.5 p-2.5 text-xs">
                  <span
                    className={`font-mono-tech mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      c.passed ? 'bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'bg-[#E85D4A]/20 text-[#E85D4A]'
                    }`}
                  >
                    {FRIENDLY_CATEGORY[c.category] ?? c.category}
                  </span>
                  <div>
                    <div className={c.passed ? 'text-[#EAE4D7]' : 'text-[#E85D4A]'}>{c.label}</div>
                    <div className="font-mono-tech text-[11px] text-[#9AA3B2]">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <ParetoChart axes={mission.paretoAxes} metrics={lastResult.metrics} />
          </div>
        )}

        <div id="nf-hint-drawer">
          <HintTutorDrawer mission={mission} />
        </div>
      </div>
    </div>
  );
};
