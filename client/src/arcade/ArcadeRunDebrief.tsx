import React from 'react';
import { BookOpen, CheckCircle2, Eye, GraduationCap, RotateCcw } from 'lucide-react';
import type { LearnedConceptItem } from '@shared/arcadeData';
import type { MissionId } from '@shared/types';

interface ArcadeRunDebriefProps {
  cabinetTitle: string;
  linkedMissionId: MissionId;
  concepts: LearnedConceptItem[];
  onOpenMission: (missionId: MissionId) => void;
  onOpenGlossary?: () => void;
}

export const ArcadeRunDebrief: React.FC<ArcadeRunDebriefProps> = ({
  cabinetTitle,
  linkedMissionId,
  concepts,
  onOpenMission,
  onOpenGlossary,
}) => {
  const correctCount = concepts.filter((c) => c.status === 'correct').length;
  const reviewCount = concepts.filter((c) => c.status === 'review').length;

  return (
    <div
      data-testid="arcade-learning-debrief"
      className="panel-card space-y-3 border-[#3CC7B5]/45 bg-[#0A1322] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GraduationCap size={17} className="text-[#3CC7B5]" />
          <div>
            <div className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#3CC7B5]">
              Real Practical Skills Practiced This Run · {cabinetTitle}
            </div>
            <div className="text-xs text-[#9AA3B2]">
              {concepts.length} practical step{concepts.length === 1 ? '' : 's'} logged
              {correctCount > 0 ? ` · ${correctCount} completed` : ''}
              {reviewCount > 0 ? ` · ${reviewCount} to review` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenGlossary && (
            <button
              type="button"
              onClick={onOpenGlossary}
              className="touch-btn inline-flex items-center gap-1 rounded-lg border border-[#2B3546] bg-[#101827] px-3 py-1.5 text-[11px] font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
            >
              <BookOpen size={12} className="text-[#00E5FF]" /> Open Pocket Glossary
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenMission(linkedMissionId)}
            className="touch-btn inline-flex items-center gap-1 rounded-lg bg-[#00E5FF] px-3 py-1.5 text-[11px] font-bold text-[#0A111D]"
          >
            Practice in Deep Lab {linkedMissionId} →
          </button>
        </div>
      </div>

      {concepts.length === 0 ? (
        <div className="panel-inset p-3 text-xs text-[#9AA3B2]">
          Quick run! Next time hit a <strong className="text-[#F2A65A]">? Block</strong>, stomp a bug, trigger a quiz, or deploy a tower to unlock instant takeaways here.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {concepts.map((c) => {
            const isCorrect = c.status === 'correct';
            const isReview = c.status === 'review';
            return (
              <div
                key={c.id}
                className={`rounded-lg border p-2.5 text-xs ${
                  isCorrect
                    ? 'border-[#3CC7B5]/45 bg-[#3CC7B5]/8'
                    : isReview
                      ? 'border-[#F2A65A]/45 bg-[#F2A65A]/8'
                      : 'border-[#2B3546] bg-[#0D1626]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#EAE4D7]">{c.title}</span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono-tech text-[9.5px] font-bold uppercase ${
                      isCorrect
                        ? 'bg-[#3CC7B5]/20 text-[#3CC7B5]'
                        : isReview
                          ? 'bg-[#F2A65A]/20 text-[#F2A65A]'
                          : 'bg-[#1E293B] text-[#9AA3B2]'
                    }`}
                  >
                    {isCorrect ? <CheckCircle2 size={10} /> : isReview ? <RotateCcw size={10} /> : <Eye size={10} />}
                    {isCorrect ? 'Nailed' : isReview ? 'Review' : 'Seen'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#B8C1D1]">{c.note}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
