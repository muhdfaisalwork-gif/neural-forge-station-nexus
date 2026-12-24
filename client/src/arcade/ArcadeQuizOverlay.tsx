import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import type { PowerupQuestion } from '@shared/arcadeData';
import { audioEngine } from '@client/audio/audioEngine';

interface ArcadeQuizOverlayProps {
  question: PowerupQuestion;
  headerTitle?: string;
  accentColor?: string;
  onComplete: (correct: boolean, question: PowerupQuestion) => void;
}

export const ArcadeQuizOverlay: React.FC<ArcadeQuizOverlayProps> = ({
  question,
  headerTitle,
  accentColor = '#F2A65A',
  onComplete,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const isAnswered = selectedIdx !== null;
  const isCorrect = selectedIdx === question.correctIndex;

  useEffect(() => {
    setSelectedIdx(null);
  }, [question.id]);

  useEffect(() => {
    if (!isAnswered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        onComplete(isCorrect, question);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [isAnswered, isCorrect, onComplete, question]);

  const handleChoose = (idx: number) => {
    if (isAnswered) return;
    setSelectedIdx(idx);
    audioEngine.play(idx === question.correctIndex ? 'pass' : 'fail');
  };

  return (
    <div
      data-testid="arcade-quiz-overlay"
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#060B14]/90 p-3 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle ?? question.topic}
    >
      <div
        className="panel-card w-full max-w-md space-y-3 bg-[#0D1626] p-4 shadow-2xl"
        style={{ borderColor: accentColor }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase"
            style={{ backgroundColor: `${accentColor}22`, color: accentColor }}
          >
            <Sparkles size={12} /> {headerTitle ?? question.topic}
          </span>
          <span className="font-mono-tech text-[10px] text-[#3CC7B5]">
            Reward: {question.rewardLabel}
          </span>
        </div>

        <p className="text-xs font-semibold leading-relaxed text-[#EAE4D7] sm:text-[13px]">
          {question.prompt}
        </p>

        {!isAnswered ? (
          <div className="grid gap-1.5">
            {question.options.map((opt, idx) => (
              <button
                key={opt}
                type="button"
                data-testid={`arcade-quiz-opt-${idx}`}
                onClick={() => handleChoose(idx)}
                className="touch-btn rounded-lg border border-[#2B3546] bg-[#08101C] px-3 py-2.5 text-left text-xs text-[#EAE4D7] transition hover:border-[#F2A65A] hover:bg-[#131E30]"
              >
                <span className="mr-2 font-mono-tech text-[10px] text-[#9AA3B2]">{idx + 1}.</span>
                {opt}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div
              data-testid="arcade-quiz-explanation"
              className={`rounded-xl border p-3 text-xs leading-relaxed ${
                isCorrect
                  ? 'border-[#3CC7B5]/60 bg-[#3CC7B5]/12 text-[#D1FAF5]'
                  : 'border-[#E85D4A]/60 bg-[#E85D4A]/12 text-[#FEE2E2]'
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                {isCorrect ? (
                  <>
                    <CheckCircle2 size={15} className="text-[#3CC7B5]" />
                    <span>Correct! Unlocked: {question.rewardLabel}</span>
                  </>
                ) : (
                  <>
                    <XCircle size={15} className="text-[#E85D4A]" />
                    <span>Not quite — Right answer: {question.options[question.correctIndex]}</span>
                  </>
                )}
              </div>
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F2A65A]">
                Why This Matters
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#EAE4D7]">{question.explanation}</p>
            </div>

            <button
              type="button"
              data-testid="arcade-quiz-continue-btn"
              onClick={() => onComplete(isCorrect, question)}
              className="touch-btn inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#3CC7B5] px-4 py-2.5 text-xs font-bold text-[#0A111D] hover:bg-[#52d6c5]"
            >
              <span>Continue Playing</span>
              <ArrowRight size={14} />
            </button>
            <div className="text-center font-mono-tech text-[9.5px] text-[#9AA3B2]">
              Game stays paused until you click Continue (or press Enter / Space).
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
