import React, { useMemo, useState } from 'react';
import { Search, ArrowRight, BookMarked } from 'lucide-react';
import { GLOSSARY } from '@shared/glossary';
import { useGameStore } from '@client/store/gameStore';

export const GlossaryView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const openMission = useGameStore((s) => s.openMission);

  const categories = useMemo(() => {
    return ['All', ...Array.from(new Set(GLOSSARY.map((g) => g.category)))];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.shortName.toLowerCase().includes(q) ||
        entry.plainDefinition.toLowerCase().includes(q) ||
        entry.example.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="space-y-4" data-testid="glossary-view">
      <div className="panel-card p-5">
        <div className="flex items-center gap-2 text-[#3CC7B5]">
          <BookMarked size={18} />
          <h2 className="text-lg font-bold text-[#EAE4D7]">Plain-English AI Glossary ({GLOSSARY.length} Terms)</h2>
        </div>
        <p className="mt-1 text-sm text-[#9AA3B2]">
          No textbook jargon — every term includes a simple explanation, everyday analogy, and a link straight to its interactive lab.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7688]" />
            <input
              type="search"
              data-testid="glossary-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search KV Cache, RRF, RAG, Backprop, Prompt Injection..."
              className="w-full rounded-lg border border-[#2B3546] bg-[#0B0E14] py-2.5 pl-9 pr-3 text-sm text-[#EAE4D7] outline-none focus:border-[#3CC7B5]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="touch-btn rounded-lg border border-[#2B3546] bg-[#0B0E14] px-3 text-sm text-[#EAE4D7] outline-none focus:border-[#3CC7B5]"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel-card p-6 text-center text-sm text-[#9AA3B2]">
          No terms matched &quot;{query}&quot;. Try searching a simpler keyword like <strong className="text-[#EAE4D7]">cache</strong>, <strong className="text-[#EAE4D7]">SQL</strong>, or <strong className="text-[#EAE4D7]">search</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div key={item.id} className="panel-card flex flex-col justify-between gap-3 p-4">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F2A65A]">
                  {item.category}
                </div>
                <h3 className="mt-0.5 text-sm font-bold text-[#EAE4D7]">{item.term}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#EAE4D7]/90">{item.plainDefinition}</p>
                <p className="mt-2 rounded bg-[#0B0E14] p-2 text-[11px] leading-relaxed text-[#9AA3B2]">
                  <strong className="text-[#3CC7B5]">Example:</strong> {item.example}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openMission(item.relatedMissionId)}
                className="touch-btn inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#10141B] px-3 text-xs font-medium text-[#3CC7B5] transition hover:border-[#3CC7B5]"
              >
                Try in Lab {item.relatedMissionId} <ArrowRight size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
