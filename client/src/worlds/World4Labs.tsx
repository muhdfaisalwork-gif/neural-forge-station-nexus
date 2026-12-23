import React, { useMemo, useState } from 'react';
import { Play, Scissors, Check, X } from 'lucide-react';
import {
  CITATION_CLAIMS,
  computeRrfRankings,
  verifyMission41,
  verifyMission42,
  verifyMission43,
} from '@shared/verifiers/world4';
import type { VerifierResult } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';
import { useGameStore } from '@client/store/gameStore';

interface LabProps {
  onVerify: (result: VerifierResult) => void;
}

export const Mission41Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [chunkSize, setChunkSize] = useState(110);
  const [overlap, setOverlap] = useState(0);
  const [boundarySnap, setBoundarySnap] = useState(false);
  const live = useMemo(() => verifyMission41({ chunkSize, overlap, boundarySnap }), [chunkSize, overlap, boundarySnap]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Fact Intactness</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.x >= 90 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.x}%</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Overlap %</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.y <= 25 && live.metrics.y >= 8 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{live.metrics.y}%</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Precision</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.z >= 78 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{live.metrics.z}%</div>
        </div>
      </div>

      <div className="panel-inset space-y-2 p-4">
        <div className="flex items-center gap-2 text-xs text-[#9AA3B2]">
          <Scissors size={14} className="text-[#E0C068]" /> Simulated Document Slice Preview
        </div>
        <div className="flex flex-wrap gap-1.5 font-mono-tech text-[11px]">
          {['Rate limit = 60 req/min', 'Retry backoff = exp(2s)', 'Token TTL = 15m', 'Auth = Ed25519'].map((fact, idx) => {
            const torn = !boundarySnap || chunkSize < 180;
            return (
              <span
                key={idx}
                className={`rounded border px-2 py-1 ${
                  torn && idx % 2 === 1
                    ? 'border-[#E85D4A] bg-[#E85D4A]/15 text-[#E85D4A]'
                    : 'border-[#3CC7B5]/60 bg-[#3CC7B5]/10 text-[#3CC7B5]'
                }`}
              >
                {torn && idx % 2 === 1 ? `${fact.slice(0, 10)} | ${fact.slice(10)}` : fact}
              </span>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Chunk Size (tokens)</span>
            <span className="font-mono-tech text-[#F2A65A]">{chunkSize}</span>
          </div>
          <input type="range" min={80} max={560} step={10} value={chunkSize} onChange={(e) => setChunkSize(Number(e.target.value))} className="nf-slider mt-1" />
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Overlap (tokens)</span>
            <span className="font-mono-tech text-[#F2A65A]">{overlap}</span>
          </div>
          <input type="range" min={0} max={180} step={5} value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} className="nf-slider mt-1" />
        </label>
      </div>

      <label className="panel-inset flex cursor-pointer items-center justify-between p-3">
        <span className="text-sm text-[#EAE4D7]">Snap to Heading / Paragraph Boundaries</span>
        <input type="checkbox" checked={boundarySnap} onChange={(e) => setBoundarySnap(e.target.checked)} className="h-5 w-5 accent-[#E0C068]" />
      </label>

      <button type="button" onClick={() => onVerify(live)} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E0C068] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Test Ingestion Pipeline
      </button>
    </div>
  );
};

export const Mission42Lab: React.FC<LabProps> = ({ onVerify }) => {
  const guided = useGameStore((s) => s.settings.guidedMode);
  const [bm25Weight, setBm25Weight] = useState(0.0);
  const [denseWeight, setDenseWeight] = useState(1.0);
  const [rrfK, setRrfK] = useState(60);
  const rrf = useMemo(() => computeRrfRankings({ bm25Weight, denseWeight, rrfK }), [bm25Weight, denseWeight, rrfK]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="panel-inset p-3">
          <div className="mb-2 flex justify-between font-mono-tech text-xs">
            <span className="text-[#9AA3B2]">Query A: &quot;ERR_4091&quot; (exact)</span>
            <span className={rrf.exactPos <= 3 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}>Target #{rrf.exactPos}</span>
          </div>
          <ol className="space-y-1 text-xs">
            {rrf.exactList.slice(0, 4).map((d, i) => (
              <li key={d.id} className={`flex justify-between rounded px-2 py-1 ${d.isExactTarget ? 'bg-[#3CC7B5]/15 text-[#3CC7B5]' : 'bg-[#10141B] text-[#9AA3B2]'}`}>
                <span>#{i + 1} {d.label}</span>
                <span className="font-mono-tech">{d.score.toFixed(4)}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="panel-inset p-3">
          <div className="mb-2 flex justify-between font-mono-tech text-xs">
            <span className="text-[#9AA3B2]">Query B: &quot;retry storms&quot; (semantic)</span>
            <span className={rrf.semPos <= 3 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}>Target #{rrf.semPos}</span>
          </div>
          <ol className="space-y-1 text-xs">
            {rrf.semList.slice(0, 4).map((d, i) => (
              <li key={d.id} className={`flex justify-between rounded px-2 py-1 ${d.isSemanticTarget ? 'bg-[#3CC7B5]/15 text-[#3CC7B5]' : 'bg-[#10141B] text-[#9AA3B2]'}`}>
                <span>#{i + 1} {d.label}</span>
                <span className="font-mono-tech">{d.score.toFixed(4)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>BM25 Weight</span>
            <span className="font-mono-tech text-[#F2A65A]">{bm25Weight.toFixed(2)}</span>
          </div>
          <input type="range" min={0} max={1} step={0.05} value={bm25Weight} onChange={(e) => setBm25Weight(Number(e.target.value))} className="nf-slider mt-1" />
          {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Boosts exact ID &amp; error-code matches.</p>}
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Dense Weight</span>
            <span className="font-mono-tech text-[#F2A65A]">{denseWeight.toFixed(2)}</span>
          </div>
          <input type="range" min={0} max={1} step={0.05} value={denseWeight} onChange={(e) => setDenseWeight(Number(e.target.value))} className="nf-slider mt-1" />
          {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Boosts conceptual / paraphrased meaning.</p>}
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>RRF k</span>
            <span className="font-mono-tech text-[#F2A65A]">{rrfK}</span>
          </div>
          <input type="range" min={1} max={120} step={1} value={rrfK} onChange={(e) => setRrfK(Number(e.target.value))} className="nf-slider mt-1" />
          {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Smooths rank differences between both search lists.</p>}
        </label>
      </div>

      <button type="button" onClick={() => onVerify(verifyMission42({ bm25Weight, denseWeight, rrfK }))} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E0C068] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Evaluate Hybrid RRF Recall@3
      </button>
    </div>
  );
};

export const Mission43Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [decisions, setDecisions] = useState<Record<string, 'grounded' | 'hallucinated' | undefined>>({});

  return (
    <div className="space-y-3">
      {CITATION_CLAIMS.map((c, idx) => {
        const pick = decisions[c.id];
        return (
          <div key={c.id} className="panel-inset space-y-2 p-3.5">
            <div className="text-xs font-bold text-[#EAE4D7]">
              <span className="font-mono-tech mr-2 text-[#E0C068]">CLAIM {idx + 1}</span>
              {c.claim}
            </div>
            <div className="rounded border border-[#2B3546] bg-[#10141B] p-2 font-mono-tech text-[11px] text-[#9AA3B2]">
              Source snippet: &quot;{c.snippet}&quot;
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.play('toggle');
                  setDecisions((prev) => ({ ...prev, [c.id]: 'grounded' }));
                }}
                className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-bold ${
                  pick === 'grounded' ? 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'border-[#2B3546] bg-[#10141B] text-[#9AA3B2]'
                }`}
              >
                <Check size={14} /> Grounded
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.play('toggle');
                  setDecisions((prev) => ({ ...prev, [c.id]: 'hallucinated' }));
                }}
                className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-bold ${
                  pick === 'hallucinated' ? 'border-[#E85D4A] bg-[#E85D4A]/20 text-[#E85D4A]' : 'border-[#2B3546] bg-[#10141B] text-[#9AA3B2]'
                }`}
              >
                <X size={14} /> Hallucinated
              </button>
            </div>
          </div>
        );
      })}

      <button type="button" onClick={() => onVerify(verifyMission43(decisions))} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E0C068] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Run Zero-Hallucination Audit
      </button>
    </div>
  );
};
