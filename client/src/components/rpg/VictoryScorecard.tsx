import React from 'react';
import { Award, ShieldCheck, GitBranch } from 'lucide-react';
import { computeArchitectStats, rankForScore } from '@shared/rpgData';
import type { MissionMeta, MissionProgress, VerifierResult } from '@shared/types';
import { ArchitectPortrait } from '@client/game/characterRig';

interface VictoryScorecardProps {
  mission: MissionMeta;
  result: VerifierResult;
  progress: Record<string, MissionProgress | undefined>;
  unlockedCount: number;
  onOpenLoadout: () => void;
  onOpenSkillTree: () => void;
}

/**
 * Inline S/A/B-Rank Victory Scorecard displayed inside mission-result-card on pass
 * so it never blocks real-world-takeaway, pareto-chart, or advance-next-world-btn.
 */
export const VictoryScorecard: React.FC<VictoryScorecardProps> = ({
  mission,
  result,
  progress,
  unlockedCount,
  onOpenLoadout,
  onOpenSkillTree,
}) => {
  const rank = rankForScore(result.score, result.passed);
  const stats = computeArchitectStats(progress, unlockedCount);
  const xpEarned = 600 + (mission.isBoss ? 450 : 0) + Math.round(result.score * 6);
  const tokensEarned = (mission.isBoss ? 450 : 220) + (rank === 'S' ? 120 : 0);

  return (
    <div
      data-testid="victory-scorecard"
      className="rounded-xl border border-[#F2A65A]/60 bg-gradient-to-r from-[#122038] via-[#0D182B] to-[#132238] p-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Portrait + Level */}
        <div className="flex items-center gap-3">
          <ArchitectPortrait size={52} mood="happy" />
          <div>
            <div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[#F2A65A]">
              Mission Accomplished · Resolution: Secured
            </div>
            <div className="text-base font-bold text-[#EAE4D7]">
              Level {stats.level} · {stats.title}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
              <span className="text-[#3CC7B5]">+{xpEarned} XP</span>
              <span className="text-[#F2A65A]">+{tokensEarned} Tokens</span>
              <span className="text-[#00E5FF]">Unlocked: {mission.unlocksModule}</span>
            </div>
          </div>
        </div>

        {/* Center/Right: Hex Rank Badge + Quick RPG links */}
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl border-2 border-[#F2A65A] bg-[#F2A65A]/15 shadow-[0_0_16px_rgba(242,166,90,0.35)]">
            <span className="font-mono-tech text-2xl font-black leading-none text-[#F2A65A]">{rank}</span>
            <span className="font-mono-tech text-[8px] font-bold uppercase text-[#EAE4D7]">RANK</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onOpenLoadout}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#F2A65A]/50 bg-[#F2A65A]/10 px-2.5 font-mono-tech text-[10px] font-bold text-[#F2A65A] hover:bg-[#F2A65A]/20"
            >
              <ShieldCheck size={12} /> View Loadout
            </button>
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#A855F7]/50 bg-[#A855F7]/10 px-2.5 font-mono-tech text-[10px] font-bold text-[#C084FC] hover:bg-[#A855F7]/20"
            >
              <GitBranch size={12} /> Skill Tree
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3546] pt-2.5 font-mono-tech text-[10px] text-[#9AA3B2]">
        <span className="inline-flex items-center gap-1 text-[#3CC7B5]">
          <Award size={12} /> {result.checks.filter((c) => c.passed).length}/{result.checks.length} Engineering Checks Passed
        </span>
        <span>VRAM: {stats.vramUsedGb} / {stats.vramMaxGb} GB · Total XP: {stats.xp}</span>
      </div>
    </div>
  );
};
