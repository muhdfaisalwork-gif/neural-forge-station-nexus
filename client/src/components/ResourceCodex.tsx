import React, { useMemo, useState } from 'react';
import { BookOpen, BookMarked, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import rawResources from '@shared/data/resources.json';
import type { ResourceEntry } from '@shared/types';
import { useGameStore } from '@client/store/gameStore';
import { GlossaryView } from '@client/components/GlossaryView';

const RESOURCES = rawResources as {
  items: ResourceEntry[];
  stats: { totalCurated: number; tokensStripped: number; rowsExcluded: number };
};

export const ResourceCodex: React.FC = () => {
  const libraryTab = useGameStore((s) => s.libraryTab);
  const setLibraryTab = useGameStore((s) => s.setLibraryTab);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const categories = useMemo(() => {
    const set = new Set(RESOURCES.items.map((r) => r.category));
    return ['All', ...Array.from(set).sort()];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RESOURCES.items.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="space-y-4" data-testid="resource-codex">
      <div className="panel-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h1 className="text-xl font-bold text-[#EAE4D7]">Learning Library</h1>
          <p className="text-xs text-[#9AA3B2]">Look up terms in plain English or browse curated open-source tools.</p>
        </div>
        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#2B3546] bg-[#0B0E14] p-1">
          <button
            type="button"
            data-testid="library-tab-glossary"
            onClick={() => setLibraryTab('glossary')}
            className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold transition ${
              libraryTab === 'glossary' ? 'bg-[#3CC7B5] text-[#10141B]' : 'text-[#9AA3B2] hover:text-[#EAE4D7]'
            }`}
          >
            <BookMarked size={14} /> Glossary
          </button>
          <button
            type="button"
            data-testid="library-tab-resources"
            onClick={() => setLibraryTab('resources')}
            className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold transition ${
              libraryTab === 'resources' ? 'bg-[#5CA4EA] text-[#10141B]' : 'text-[#9AA3B2] hover:text-[#EAE4D7]'
            }`}
          >
            <BookOpen size={14} /> Tools ({RESOURCES.stats.totalCurated})
          </button>
        </div>
      </div>

      {libraryTab === 'glossary' ? (
        <GlossaryView />
      ) : (
        <div className="space-y-4">
          <div className="panel-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#5CA4EA]">
                <BookOpen size={18} />
                <h2 className="text-lg font-bold text-[#EAE4D7]">Curated Open-Source Resources</h2>
              </div>
              <span className="font-mono-tech inline-flex items-center gap-1 rounded border border-[#3CC7B5]/40 bg-[#3CC7B5]/10 px-2 py-1 text-[11px] text-[#3CC7B5]">
                <ShieldCheck size={12} /> {RESOURCES.stats.tokensStripped} tokens stripped · {RESOURCES.stats.rowsExcluded} risky rows excluded
              </span>
            </div>
            <p className="mt-1 text-sm text-[#9AA3B2]">
              Sanitized catalog of {RESOURCES.stats.totalCurated} verified AI engineering, graphics, audio, and security resources from your directory.
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7688]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search PixiJS, Three.js, Pyodide, Promptfoo, MIT..."
                  className="w-full rounded-lg border border-[#2B3546] bg-[#0B0E14] py-2.5 pl-9 pr-3 text-sm text-[#EAE4D7] outline-none focus:border-[#F2A65A]"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="touch-btn rounded-lg border border-[#2B3546] bg-[#0B0E14] px-3 text-sm text-[#EAE4D7] outline-none focus:border-[#F2A65A]"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, 60).map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="panel-card flex flex-col gap-1.5 p-4 transition hover:border-[#5CA4EA]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-bold text-[#EAE4D7]">{item.title}</span>
                  <ExternalLink size={14} className="mt-0.5 shrink-0 text-[#6B7688]" />
                </div>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#5CA4EA]">
                  {item.category} · {item.license}
                </div>
                <p className="line-clamp-2 text-xs text-[#9AA3B2]">{item.description}</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
