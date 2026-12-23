import React, { useState } from 'react';
import { BellRing, CheckCircle2, AlertTriangle } from 'lucide-react';
import { createEmptyCard, fsrs, Rating, State, type Card } from 'ts-fsrs';
import { useGameStore } from '@client/store/gameStore';
import { api } from '@client/lib/api';
import { audioEngine } from '@client/audio/audioEngine';
import { getWorldMeta } from '@shared/missions';
import type { FsrsCardState } from '@shared/types';

const scheduler = fsrs();

export function computeNextFsrsState(cardState: FsrsCardState, rating: 'again' | 'hard' | 'good' | 'easy') {
  const base: Card =
    cardState.reps === 0
      ? createEmptyCard(new Date())
      : {
          due: new Date(cardState.due),
          stability: cardState.stability,
          difficulty: cardState.difficulty,
          elapsed_days: cardState.elapsedDays,
          scheduled_days: cardState.scheduledDays,
          reps: cardState.reps,
          lapses: cardState.lapses,
          state: cardState.state as State,
          last_review: cardState.lastReview ? new Date(cardState.lastReview) : undefined,
          learning_steps: 0,
        };

  const map = {
    again: Rating.Again,
    hard: Rating.Hard,
    good: Rating.Good,
    easy: Rating.Easy,
  } as const;

  const out = scheduler.next(base, new Date(), map[rating]);
  const c = out.card;
  return {
    due: c.due.toISOString(),
    stability: Number(c.stability.toFixed(3)),
    difficulty: Number(c.difficulty.toFixed(3)),
    elapsedDays: c.elapsed_days,
    scheduledDays: c.scheduled_days,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
  };
}

export const PagerDrillView: React.FC = () => {
  const cards = useGameStore((s) => s.fsrsCards);
  const refreshFsrs = useGameStore((s) => s.refreshFsrs);
  const pushToast = useGameStore((s) => s.pushToast);

  const [selectedCardId, setSelectedCardId] = useState<string | null>(cards[0]?.id ?? null);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeCard = cards.find((c) => c.id === selectedCardId) ?? cards[0] ?? null;

  const handleRate = async (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!activeCard) return;
    setSubmitting(true);
    const next = computeNextFsrsState(activeCard, rating);
    const correct = pickedOption === activeCard.correctIndex;
    try {
      await api.reviewFsrs({
        cardId: activeCard.id,
        rating,
        correct,
        ...next,
      });
      audioEngine.play(correct ? 'pass' : 'alert');
      await refreshFsrs();
      pushToast(`Scheduled "${activeCard.title}" (${rating.toUpperCase()}).`, correct ? 'pass' : 'warn');
      setPickedOption(null);
      const nextIdx = (cards.findIndex((c) => c.id === activeCard.id) + 1) % cards.length;
      setSelectedCardId(cards[nextIdx]?.id ?? null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="pager-drill-view">
      <div className="panel-card p-5">
        <div className="flex items-center gap-2 text-[#E85D4A]">
          <BellRing size={18} />
          <h1 className="text-lg font-bold text-[#EAE4D7]">Quick Memory Drills (3-Minute Refresh)</h1>
        </div>
        <p className="mt-1 text-sm text-[#9AA3B2]">
          Pick an answer, read why, and tell the app how easy it felt — smart spaced repetition (<code className="font-mono-tech text-[#EAE4D7]">ts-fsrs</code>) brings tricky concepts back right before you forget them.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-2">
          {cards.map((c) => {
            const isDue = new Date(c.due).getTime() <= Date.now();
            const isSelected = activeCard?.id === c.id;
            const world = getWorldMeta(c.worldId);
            return (
              <button
                key={c.id}
                onClick={() => {
                  audioEngine.play('click');
                  setSelectedCardId(c.id);
                  setPickedOption(null);
                }}
                className={`touch-btn panel-card flex w-full flex-col items-start gap-1 p-3 text-left transition ${
                  isSelected ? 'border-[#F2A65A]' : 'hover:border-[#3E4D66]'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[11px]">
                  <span className="font-mono-tech font-bold" style={{ color: world.color }}>
                    {world.code}
                  </span>
                  <span className={`font-mono-tech ${isDue ? 'text-[#E85D4A]' : 'text-[#3CC7B5]'}`}>
                    {isDue ? 'DUE NOW' : `reps: ${c.reps}`}
                  </span>
                </div>
                <span className="text-xs font-medium text-[#EAE4D7]">{c.title}</span>
              </button>
            );
          })}
        </div>

        {activeCard && (
          <div className="panel-card p-5 lg:col-span-2">
            <div className="font-mono-tech text-xs text-[#F2A65A]">
              INCIDENT #{activeCard.id.toUpperCase()} · REPS {activeCard.reps}
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#EAE4D7]">{activeCard.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#EAE4D7]/90">{activeCard.prompt}</p>

            <div className="mt-4 space-y-2">
              {activeCard.options.map((opt, idx) => {
                const chosen = pickedOption === idx;
                const isRight = idx === activeCard.correctIndex;
                let border = 'border-[#2B3546] hover:border-[#3E4D66]';
                if (pickedOption !== null) {
                  if (isRight) border = 'border-[#3CC7B5] bg-[#3CC7B5]/10';
                  else if (chosen) border = 'border-[#E85D4A] bg-[#E85D4A]/10';
                }
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (pickedOption !== null) return;
                      setPickedOption(idx);
                      audioEngine.play(idx === activeCard.correctIndex ? 'pass' : 'fail');
                    }}
                    className={`touch-btn flex w-full items-center justify-between gap-2 rounded-lg border bg-[#0B0E14] px-3.5 py-2.5 text-left text-sm text-[#EAE4D7] transition ${border}`}
                  >
                    <span>{opt}</span>
                    {pickedOption !== null && isRight && <CheckCircle2 size={16} className="shrink-0 text-[#3CC7B5]" />}
                    {pickedOption !== null && chosen && !isRight && <AlertTriangle size={16} className="shrink-0 text-[#E85D4A]" />}
                  </button>
                );
              })}
            </div>

            {pickedOption !== null && (
              <div className="panel-inset mt-4 p-4">
                <p className="text-xs leading-relaxed text-[#EAE4D7]/90">{activeCard.explanation}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([
                    { id: 'again', label: 'Review Soon' },
                    { id: 'hard', label: 'Tricky' },
                    { id: 'good', label: 'Got It' },
                    { id: 'easy', label: 'Easy!' },
                  ] as const).map((r) => (
                    <button
                      key={r.id}
                      disabled={submitting}
                      onClick={() => void handleRate(r.id)}
                      className={`touch-btn rounded-lg border px-3 py-2 font-mono-tech text-xs font-bold transition ${
                        r.id === 'again'
                          ? 'border-[#E85D4A]/50 bg-[#E85D4A]/10 text-[#E85D4A]'
                          : r.id === 'hard'
                            ? 'border-[#F2A65A]/50 bg-[#F2A65A]/10 text-[#F2A65A]'
                            : r.id === 'good'
                              ? 'border-[#3CC7B5]/50 bg-[#3CC7B5]/10 text-[#3CC7B5]'
                              : 'border-[#5CA4EA]/50 bg-[#5CA4EA]/10 text-[#5CA4EA]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
