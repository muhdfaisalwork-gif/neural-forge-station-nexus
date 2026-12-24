import React, { useEffect, useState } from 'react';
import { ArrowLeft, Gamepad2, GraduationCap, Play, Shield, Trophy, Wrench } from 'lucide-react';
import { ARCADE_CABINETS, type ArcadeGenre, type LearnedConceptItem } from '@shared/arcadeData';
import type { ArcadeModeId, ArcadeScoreRecord, MissionId, PacingMode } from '@shared/types';
import { SuperArchitectBros } from './SuperArchitectBros';
import { SandboxBros } from './SandboxBros';
import { LatencyRush } from './LatencyRush';
import { CutPromptTD } from './CutPromptTD';
import { ArcadeRunDebrief } from './ArcadeRunDebrief';

interface ArcadeHubViewProps {
  activeMode: ArcadeModeId | null;
  playerName: string;
  pacingMode: PacingMode;
  reducedMotion: boolean;
  leaderboard: ArcadeScoreRecord[];
  onSelectMode: (mode: ArcadeModeId | null) => void;
  onRefreshLeaderboard: (mode?: ArcadeModeId) => void;
  onSubmitScore: (payload: {
    modeId: ArcadeModeId;
    alias: string;
    score: number;
    comboMax: number;
    durationSec: number;
  }) => Promise<{ ok: boolean; rank?: number; error?: string }>;
  onOpenMission: (missionId: MissionId) => void;
  onOpenCyber: () => void;
  onOpenPlugFirst: () => void;
  onOpenToolkit?: () => void;
}

const GENRE_FILTERS: Array<{ id: 'all' | ArcadeGenre; label: string }> = [
  { id: 'all', label: 'All Games (4)' },
  { id: 'platformer', label: 'Platformer' },
  { id: 'arena', label: 'Arena' },
  { id: 'speedrunner', label: 'Speedrunner' },
  { id: 'cyber', label: 'Cyber & Defense' },
];

export const ArcadeHubView: React.FC<ArcadeHubViewProps> = ({
  activeMode,
  playerName,
  pacingMode,
  reducedMotion,
  leaderboard,
  onSelectMode,
  onRefreshLeaderboard,
  onSubmitScore,
  onOpenMission,
  onOpenCyber,
  onOpenPlugFirst,
  onOpenToolkit,
}) => {
  const [genre, setGenre] = useState<'all' | ArcadeGenre>('all');
  const [alias, setAlias] = useState(playerName || 'Architect');
  const [pendingScore, setPendingScore] = useState<{
    modeId: ArcadeModeId;
    score: number;
    comboMax: number;
    durationSec: number;
  } | null>(null);
  const [lastDebrief, setLastDebrief] = useState<{
    modeId: ArcadeModeId;
    concepts: LearnedConceptItem[];
  } | null>(null);
  const [submitStatus, setSubmitStatus] = useState<string | null>(null);

  useEffect(() => {
    onRefreshLeaderboard(activeMode ?? undefined);
    // Fetch only when active cabinet mode changes (prevents refetch loops on parent re-render)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMode]);

  const filtered = genre === 'all' ? ARCADE_CABINETS : ARCADE_CABINETS.filter((c) => c.genre === genre);
  const activeCabinet = activeMode ? ARCADE_CABINETS.find((c) => c.id === activeMode) : null;

  const handleFinish = (modeId: ArcadeModeId) => (payload: {
    score: number;
    comboMax: number;
    durationSec: number;
    learnedConcepts: LearnedConceptItem[];
  }) => {
    setSubmitStatus(null);
    setPendingScore({
      modeId,
      score: payload.score,
      comboMax: payload.comboMax,
      durationSec: payload.durationSec,
    });
    setLastDebrief({
      modeId,
      concepts: payload.learnedConcepts,
    });
  };

  const handleSubmitScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingScore) return;
    const res = await onSubmitScore({
      ...pendingScore,
      alias: alias.trim() || 'Architect',
    });
    if (res.ok) {
      setSubmitStatus(`Saved! You ranked #${res.rank} on the local Hall of Fame.`);
      setPendingScore(null);
      onRefreshLeaderboard(pendingScore.modeId);
    } else {
      setSubmitStatus(res.error ?? 'Could not save score.');
    }
  };

  if (activeMode && activeCabinet) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setPendingScore(null);
              setLastDebrief(null);
              setSubmitStatus(null);
              onSelectMode(null);
            }}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
          >
            <ArrowLeft size={14} /> Back to Arcade Hub
          </button>
          <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
            <span style={{ color: activeCabinet.accentColor }} className="font-bold uppercase">
              {activeCabinet.title}
            </span>
            <span className="hidden text-[#9AA3B2] sm:inline">· {activeCabinet.controlsHint}</span>
            <button
              type="button"
              onClick={() => onOpenMission(activeCabinet.linkedMissionId)}
              className="rounded border border-[#2B3546] bg-[#10141B] px-2.5 py-1 text-[#00E5FF] hover:border-[#00E5FF]"
            >
              Deep Lab {activeCabinet.linkedMissionId} →
            </button>
          </div>
        </div>

        {activeMode === 'super-architect-bros' && (
          <SuperArchitectBros
            pacingMode={pacingMode}
            reducedMotion={reducedMotion}
            onOpenGlossary={onOpenToolkit}
            onFinishRun={handleFinish(activeMode)}
          />
        )}
        {activeMode === 'sandbox-bros' && (
          <SandboxBros
            pacingMode={pacingMode}
            reducedMotion={reducedMotion}
            onOpenGlossary={onOpenToolkit}
            onFinishRun={handleFinish(activeMode)}
          />
        )}
        {activeMode === 'latency-rush' && (
          <LatencyRush
            pacingMode={pacingMode}
            reducedMotion={reducedMotion}
            onOpenGlossary={onOpenToolkit}
            onFinishRun={handleFinish(activeMode)}
          />
        )}
        {activeMode === 'cut-prompt-td' && (
          <CutPromptTD
            pacingMode={pacingMode}
            onOpenGlossary={onOpenToolkit}
            onFinishRun={handleFinish(activeMode)}
          />
        )}

        {pendingScore && (
          <form onSubmit={handleSubmitScore} className="panel-card flex flex-col gap-3 border-[#F2A65A] bg-[#0D1626] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[#F2A65A]">Submit to Top-50 Hall of Fame</div>
              <div className="text-sm font-bold text-[#EAE4D7]">
                Score: {pendingScore.score} · Combo ×{pendingScore.comboMax} · {pendingScore.durationSec}s
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                data-testid="arcade-alias-input"
                maxLength={24}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Gamer Alias"
                className="rounded-lg border border-[#2B3546] bg-[#08101C] px-3 py-2 text-xs text-[#EAE4D7] outline-none focus:border-[#F2A65A]"
              />
              <button
                type="submit"
                data-testid="arcade-submit-score-btn"
                className="touch-btn rounded-lg bg-[#F2A65A] px-4 py-2 text-xs font-bold text-[#0A111D]"
              >
                Save to Hall of Fame
              </button>
            </div>
          </form>
        )}
        {submitStatus && (
          <div className="panel-inset border-[#3CC7B5]/45 p-3 text-xs text-[#3CC7B5]">{submitStatus}</div>
        )}
        {lastDebrief && lastDebrief.modeId === activeMode && (
          <ArcadeRunDebrief
            cabinetTitle={activeCabinet.title}
            linkedMissionId={activeCabinet.linkedMissionId}
            concepts={lastDebrief.concepts}
            onOpenMission={onOpenMission}
            onOpenGlossary={onOpenToolkit}
          />
        )}
      </div>
    );
  }

  return (
    <div data-testid="arcade-hub-view" className="space-y-4">
      {/* Banner */}
      <div className="panel-card border-[#00E5FF]/40 bg-gradient-to-r from-[#0E192D] via-[#0A111D] to-[#132136] p-5">
        <div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[#3CC7B5]">
          100% Free Offline LAN Arcade · Zero Downloads · Local Top-50 Hall of Fame
        </div>
        <h1 className="mt-1 text-2xl font-bold text-[#EAE4D7]">
          AI Engineering &amp; Cyber Odyssey Arcade
        </h1>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#9AA3B2]">
          Jump into fast 5–12 minute classic arcade runs (Mario, Snow Bros, Sonic &amp; Tower Defense). Every cabinet includes a <strong>Visual Legend</strong>, <strong>Live NEXUS-01 Field Notes</strong>, <strong>pause-to-explain Quizzes</strong>, and a post-run <strong>Learning Debrief</strong>.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenCyber}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#E85D4A]/60 bg-[#E85D4A]/15 px-3 text-xs font-bold text-[#FCA5A5]"
          >
            <Shield size={14} /> Open 4-Act Cyber Citadel
          </button>
          <button
            type="button"
            onClick={onOpenPlugFirst}
            className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/12 px-3 text-xs font-bold text-[#00E5FF]"
          >
            <Wrench size={14} /> Plug-First Hardware Lab
          </button>
        </div>
      </div>

      {/* Genre Filters */}
      <div className="flex flex-wrap gap-1.5">
        {GENRE_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setGenre(f.id)}
            className={`min-h-[34px] rounded-full border px-3 text-xs font-medium transition ${
              genre === f.id
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2] hover:text-[#EAE4D7]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Main grid: Cabinets (8 cols) + Hall of Fame (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
          {filtered.map((cab) => (
            <div
              key={cab.id}
              className="panel-card flex flex-col justify-between gap-3 border-[#2B3546] bg-[#0D1626] p-4 transition hover:border-[#00E5FF]/60"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px]">
                  <span className="rounded px-2 py-0.5 font-bold uppercase" style={{ backgroundColor: `${cab.accentColor}22`, color: cab.accentColor }}>
                    {cab.genreLabel}
                  </span>
                  <span className="text-[#9AA3B2]">{cab.durationLabel}</span>
                </div>
                <h2 className="flex items-center gap-2 text-base font-bold text-[#EAE4D7]">
                  <Gamepad2 size={17} style={{ color: cab.accentColor }} />
                  {cab.title}
                </h2>
                <div className="font-mono-tech text-[10px] text-[#3CC7B5]">{cab.inspiration}</div>
                <p className="text-xs leading-relaxed text-[#9AA3B2]">{cab.tagline}</p>
                <div className="space-y-1 pt-1">
                  <div className="inline-flex items-center gap-1 font-mono-tech text-[9.5px] font-bold uppercase tracking-wider text-[#F2A65A]">
                    <GraduationCap size={11} /> You&apos;ll Learn:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {cab.learningObjectives.map((obj) => (
                      <span
                        key={obj}
                        className="rounded border border-[#2B3546] bg-[#091220] px-1.5 py-0.5 text-[10px] text-[#C8D1DF]"
                      >
                        {obj}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="truncate font-mono-tech text-[10px] text-[#6B7688]">Lab: {cab.linkedMissionId}</span>
                <button
                  type="button"
                  data-testid={`play-arcade-${cab.id}`}
                  onClick={() => onSelectMode(cab.id)}
                  className="touch-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-[#0A111D]"
                  style={{ backgroundColor: cab.accentColor }}
                >
                  <Play size={13} /> Play Game
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Live Top-50 Hall of Fame */}
        <div
          data-testid="hall-of-fame-panel"
          className="panel-card flex flex-col gap-3 border-[#F2A65A]/45 bg-[#0A111D] p-4 lg:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-[#2B3546] pb-2">
            <span className="flex items-center gap-1.5 font-mono-tech text-xs font-bold uppercase text-[#F2A65A]">
              <Trophy size={15} /> Top-50 Hall of Fame
            </span>
            <span className="font-mono-tech text-[10px] text-[#9AA3B2]">SQLite WAL</span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="panel-inset p-4 text-xs text-[#9AA3B2]">
              No high scores recorded yet! Play any cabinet and save your alias to claim <strong>#1</strong>.
            </div>
          ) : (
            <div className="max-h-[320px] space-y-1.5 overflow-y-auto pr-1">
              {leaderboard.map((row, idx) => (
                <div
                  key={row.id}
                  className="panel-inset flex items-center justify-between gap-2 px-3 py-2 font-mono-tech text-[11px]"
                >
                  <div className="min-w-0 truncate">
                    <span className={idx === 0 ? 'font-bold text-[#F2A65A]' : 'text-[#9AA3B2]'}>#{idx + 1}</span>{' '}
                    <span className="font-semibold text-[#EAE4D7]">{row.alias}</span>
                    <div className="truncate text-[9px] text-[#6B7688]">{row.modeId} · {row.deviceLabel}</div>
                  </div>
                  <span className="shrink-0 font-bold text-[#3CC7B5]">{row.score.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
