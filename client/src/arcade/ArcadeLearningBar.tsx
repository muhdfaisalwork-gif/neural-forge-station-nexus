import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { ArcadeFieldNote, ArcadeLegendItem } from '@shared/arcadeData';

interface ArcadeLearningBarProps {
  legendItems: ArcadeLegendItem[];
  activeNote: ArcadeFieldNote | null;
  defaultOpen?: boolean;
  onOpenGlossary?: () => void;
}

export const ArcadeLearningBar: React.FC<ArcadeLearningBarProps> = ({
  legendItems,
  activeNote,
  defaultOpen = true,
  onOpenGlossary,
}) => {
  const [open, setOpen] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) return false;
    return defaultOpen;
  });

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 640) setOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div className="space-y-2">
      {/* Live NEXUS-01 Field Note Ticker (always visible) */}
      <div
        data-testid="arcade-concept-ticker"
        className="flex flex-col gap-2 rounded-xl border border-[#2B3546] bg-[#0B1220] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <span
            className="mt-0.5 inline-flex shrink-0 items-center rounded px-1.5 py-0.5 font-mono-tech text-[9.5px] font-bold uppercase"
            style={{
              backgroundColor: activeNote ? `${activeNote.color}22` : '#00E5FF22',
              color: activeNote ? activeNote.color : '#00E5FF',
            }}
          >
            {activeNote ? activeNote.tag : 'NEXUS-01'}
          </span>
          <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-[#EAE4D7]">
            {activeNote ? (
              <>
                <strong className="text-white">{activeNote.title}:</strong>{' '}
                <span className="text-[#B8C1D1]">{activeNote.note}</span>
              </>
            ) : (
              <span className="text-[#9AA3B2]">
                Live concepts appear here as you jump, freeze, dash, or cut wires. Tap <strong>Legend</strong> to preview every icon!
              </span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5">
          {onOpenGlossary && (
            <button
              type="button"
              onClick={onOpenGlossary}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#2B3546] bg-[#131C2B] px-2 font-mono-tech text-[10px] text-[#00E5FF] hover:border-[#00E5FF]"
            >
              <BookOpen size={11} /> Glossary
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#2B3546] bg-[#131C2B] px-2 font-mono-tech text-[10px] text-[#EAE4D7] hover:border-[#F2A65A]"
          >
            <Info size={11} className="text-[#F2A65A]" />
            <span>Legend</span>
            {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {/* Collapsible Visual Legend */}
      {open && (
        <div
          data-testid="arcade-learning-legend"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#2B3546]/80 bg-[#0A111D]/90 p-2 sm:grid-cols-4"
        >
          {legendItems.map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-2 rounded-lg border border-[#1E293B] bg-[#0D1626] px-2.5 py-2"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono-tech text-xs font-bold"
                style={{
                  backgroundColor: `${item.color}22`,
                  color: item.color,
                  border: `1px solid ${item.color}55`,
                }}
              >
                {item.badge}
              </span>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[11px] font-bold text-[#EAE4D7]">{item.label}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-[#9AA3B2]">{item.meaning}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
