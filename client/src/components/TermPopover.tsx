import React, { useState } from 'react';
import { BookMarked, X } from 'lucide-react';
import { GLOSSARY_BY_ID } from '@shared/glossary';
import { audioEngine } from '@client/audio/audioEngine';

interface TermPopoverProps {
  termIds: string[];
}

/**
 * Touch-friendly glossary chips (tap to toggle plain-English explanation inline;
 * works cleanly on iOS/Android touchscreens without hover-only tooltips).
 */
export const TermPopover: React.FC<TermPopoverProps> = ({ termIds }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const terms = termIds.map((id) => GLOSSARY_BY_ID[id]).filter(Boolean);
  if (terms.length === 0) return null;

  const active = activeId ? GLOSSARY_BY_ID[activeId] : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono-tech mr-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#9AA3B2]">
          <BookMarked size={12} className="text-[#3CC7B5]" /> Tap a term to explain:
        </span>
        {terms.map((t) => {
          const isOpen = activeId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`glossary-chip-${t.id}`}
              onClick={() => {
                audioEngine.play('click');
                setActiveId((prev) => (prev === t.id ? null : t.id));
              }}
              className={`min-h-[38px] rounded-full border px-3 text-xs font-medium transition ${
                isOpen
                  ? 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#3CC7B5]'
                  : 'border-[#2B3546] bg-[#10141B] text-[#EAE4D7] hover:border-[#3CC7B5]/60'
              }`}
            >
              {t.shortName}
            </button>
          );
        })}
      </div>

      {active && (
        <div
          data-testid="glossary-chip-card"
          className="panel-inset relative border-[#3CC7B5]/45 p-3.5 pr-10 text-xs leading-relaxed"
        >
          <button
            type="button"
            onClick={() => setActiveId(null)}
            aria-label="Close definition"
            className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9AA3B2] hover:bg-[#1F2734]"
          >
            <X size={15} />
          </button>
          <div className="font-bold text-[#3CC7B5]">{active.term}</div>
          <p className="mt-1 text-[#EAE4D7]">{active.plainDefinition}</p>
          <p className="mt-1.5 text-[#9AA3B2]">
            <strong className="text-[#F2A65A]">Everyday example:</strong> {active.example}
          </p>
        </div>
      )}
    </div>
  );
};
