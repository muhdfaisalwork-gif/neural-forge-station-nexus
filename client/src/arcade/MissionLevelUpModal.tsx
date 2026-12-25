import React, { useEffect } from 'react';
import { ArrowRight, Award, CheckCircle2, Sparkles, Trophy } from 'lucide-react';
import { ArchitectPortrait } from '@client/game/characterRig';

export interface LevelUpCelebration {
  taskTitle: string;
  rewardBadge: string;
  takeaway: string;
  xpEarned: number;
  tokensEarned: number;
  leveledUp: boolean;
  prevLevel: number;
  newLevel: number;
  newlyCompleted: boolean;
  floorCleared?: boolean;
  nextFloorLabel?: string;
}

interface MissionLevelUpModalProps {
  celebration: LevelUpCelebration;
  onContinue: () => void;
  onNextFloor?: () => void;
}

export const MissionLevelUpModal: React.FC<MissionLevelUpModalProps> = ({
  celebration,
  onContinue,
  onNextFloor,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="mission-levelup-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060B14]/88 p-4 backdrop-blur-sm"
    >
      <div className="panel-card w-full max-w-lg space-y-4 border-[#F2A65A] bg-gradient-to-b from-[#132036] to-[#0A1220] p-5 shadow-2xl">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F2A65A]/60 bg-[#F2A65A]/15 px-3 py-1 font-mono-tech text-[10.5px] font-bold uppercase tracking-widest text-[#F2A65A]">
            <Trophy size={13} /> Mission Accomplished!
          </div>
          <h2 className="mt-2 text-xl font-bold text-[#EAE4D7]">{celebration.taskTitle}</h2>
        </div>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ArchitectPortrait size={72} mood="happy" />
            <div>
              <div className="inline-flex items-center gap-1 rounded bg-[#3CC7B5]/20 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[#3CC7B5]">
                <CheckCircle2 size={12} /> S-RANK PRACTICAL CLEAR
              </div>
              {celebration.leveledUp ? (
                <div className="mt-1 flex items-center gap-1.5 font-mono-tech text-base font-bold text-[#F2A65A]">
                  <Sparkles size={16} /> LEVEL UP! {celebration.prevLevel} → {celebration.newLevel}
                </div>
              ) : (
                <div className="mt-1 font-mono-tech text-sm font-bold text-[#EAE4D7]">
                  Level {celebration.newLevel} Systems Architect
                </div>
              )}
              <div className="mt-0.5 font-mono-tech text-xs text-[#3CC7B5]">
                {celebration.newlyCompleted
                  ? `+${celebration.xpEarned} XP · +${celebration.tokensEarned} TOKENS`
                  : 'Re-verified! (XP already claimed)'}
              </div>
            </div>
          </div>

          <div className="flex w-full items-center gap-2 rounded-xl border border-[#A855F7]/50 bg-[#A855F7]/12 px-3 py-2.5 sm:w-auto sm:max-w-[190px]">
            <Award size={20} className="shrink-0 text-[#C084FC]" />
            <div className="text-[11px] leading-tight">
              <div className="font-mono-tech text-[9.5px] font-bold uppercase text-[#C084FC]">Badge Unlocked</div>
              <div className="font-bold text-[#EAE4D7]">{celebration.rewardBadge}</div>
            </div>
          </div>
        </div>

        <div className="panel-inset border-l-2 border-[#3CC7B5] p-3 text-xs leading-relaxed text-[#D1FAF5]">
          <strong className="mr-1 font-mono-tech text-[10px] uppercase text-[#3CC7B5]">What You Mastered:</strong>
          {celebration.takeaway}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            data-testid="levelup-continue-btn"
            onClick={onContinue}
            className="touch-btn rounded-lg border border-[#2B3546] bg-[#172235] px-4 py-2 text-xs font-bold text-[#EAE4D7] hover:border-[#00E5FF]"
          >
            Continue on Floor
          </button>
          {celebration.floorCleared && onNextFloor && (
            <button
              type="button"
              onClick={onNextFloor}
              className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#3CC7B5] px-4 py-2 text-xs font-bold text-[#0A111D]"
            >
              {celebration.nextFloorLabel ?? 'Next Floor'} <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
