import React, { Suspense, useMemo, useState } from 'react';
import { Play, Box, RotateCcw } from 'lucide-react';
import {
  applyBpeMerges,
  ATTENTION_TOKENS,
  BPE_CANDIDATES,
  BPE_CORPUS,
  computeAttentionMatrix,
  verifyMission31,
  verifyMission32,
  verifyMission33,
} from '@shared/verifiers/world3';
import type { VerifierResult } from '@shared/types';
import { useGameStore } from '@client/store/gameStore';
import { audioEngine } from '@client/audio/audioEngine';

const LazyTransformer3D = React.lazy(() => import('@client/components/TransformerExplorer3D'));

interface LabProps {
  onVerify: (result: VerifierResult) => void;
}

export const Mission31Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [merges, setMerges] = useState<string[]>([]);
  const preview = useMemo(() => applyBpeMerges(BPE_CORPUS, merges), [merges]);

  const togglePair = (pair: string) => {
    audioEngine.play('toggle');
    setMerges((prev) => {
      if (prev.includes(pair)) return prev.filter((p) => p !== pair);
      if (prev.length >= 4) return prev;
      return [...prev, pair];
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Tokens (≤ 79)</div>
          <div className={`font-mono-tech text-lg font-bold ${preview.count <= 79 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{preview.count}</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Compression</div>
          <div className="font-mono-tech text-lg font-bold text-[#EAE4D7]">{preview.ratio}x</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Merges Used</div>
          <div className="font-mono-tech text-lg font-bold text-[#3CC7B5]">{merges.length}/4</div>
        </div>
      </div>

      <div className="panel-inset p-3">
        <div className="font-mono-tech mb-2 text-[10px] uppercase text-[#9AA3B2]">Select up to 4 Byte-Pair Merges</div>
        <div className="flex flex-wrap gap-2">
          {BPE_CANDIDATES.map((pair) => {
            const active = merges.includes(pair);
            return (
              <button
                key={pair}
                type="button"
                onClick={() => togglePair(pair)}
                className={`touch-btn font-mono-tech rounded-lg border px-3.5 text-sm font-bold transition ${
                  active ? 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'border-[#2B3546] bg-[#10141B] text-[#EAE4D7]'
                }`}
              >
                &quot;{pair}&quot;
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMerges([])}
            className="touch-btn inline-flex items-center gap-1 rounded-lg border border-[#2B3546] px-3 text-xs text-[#9AA3B2]"
          >
            <RotateCcw size={13} /> Reset
          </button>
        </div>
      </div>

      <div className="panel-inset flex flex-wrap gap-1.5 p-3">
        {preview.tokens.slice(0, 80).map((t, i) => (
          <span
            key={i}
            className={`font-mono-tech rounded px-1.5 py-0.5 text-[11px] ${
              t.length === 2 ? 'bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'bg-[#171D27] text-[#9AA3B2]'
            }`}
          >
            {t}
          </span>
        ))}
      </div>

      <button type="button" onClick={() => onVerify(verifyMission31(merges))} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3CC7B5] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Verify Compression Ratio
      </button>
    </div>
  );
};

export const Mission32Lab: React.FC<LabProps> = ({ onVerify }) => {
  const reducedMotion = useGameStore((s) => s.settings.reducedMotion);
  const [masked, setMasked] = useState<boolean[][]>([
    [false, false, false, false],
    [false, false, false, false],
    [false, false, false, false],
    [false, false, false, false],
  ]);
  const [scaled, setScaled] = useState(false);
  const [temperature, setTemperature] = useState(1.0);
  const [show3D, setShow3D] = useState(false);

  const mat = useMemo(() => computeAttentionMatrix({ masked, scaled, temperature }), [masked, scaled, temperature]);

  const toggleCell = (i: number, j: number) => {
    audioEngine.play('toggle', 0.8 + i * 0.08 + j * 0.05);
    setMasked((prev) => prev.map((row, ri) => (ri === i ? row.map((v, ci) => (ci === j ? !v : v)) : row)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-3 font-mono-tech text-xs">
          <span className={mat.leakPct === 0 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}>Leak: {mat.leakPct}%</span>
          <span className="text-[#F2A65A]">Entropy: {mat.avgEntropy} bit</span>
          <span className="text-[#EAE4D7]">Stability: {mat.stability}%</span>
        </div>
        <button
          type="button"
          onClick={() => {
            audioEngine.play('click');
            setShow3D((s) => !s);
          }}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#3CC7B5]/50 bg-[#3CC7B5]/10 px-3 text-xs font-medium text-[#3CC7B5]"
        >
          <Box size={14} /> {show3D ? 'Hide 3D Explorer' : 'Open 3D Transformer Explorer'}
        </button>
      </div>

      <div className="panel-inset overflow-x-auto p-3">
        <div className="grid min-w-[290px] grid-cols-5 gap-1.5 text-center font-mono-tech text-xs">
          <div />
          {ATTENTION_TOKENS.map((tok) => (
            <div key={tok} className="py-1 text-[10px] text-[#9AA3B2]">
              {tok}
            </div>
          ))}
          {ATTENTION_TOKENS.map((rowTok, i) => (
            <React.Fragment key={rowTok}>
              <div className="flex items-center justify-end pr-2 text-[10px] text-[#9AA3B2]">{rowTok}</div>
              {ATTENTION_TOKENS.map((_, j) => {
                const isMasked = masked[i][j];
                const p = mat.probs[i][j];
                const isFuture = j > i;
                return (
                  <button
                    key={j}
                    type="button"
                    onClick={() => toggleCell(i, j)}
                    aria-label={`Row ${i} Col ${j} ${isMasked ? 'masked' : 'open'}`}
                    className={`touch-btn rounded-lg border text-xs font-bold transition ${
                      isMasked
                        ? 'border-[#2B3546] bg-[#10141B] text-[#6B7688]'
                        : isFuture
                          ? 'border-[#E85D4A] bg-[#E85D4A]/25 text-[#EAE4D7]'
                          : 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#EAE4D7]'
                    }`}
                  >
                    {isMasked ? '-∞' : p.toFixed(2)}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {show3D && (
        <Suspense fallback={<div className="panel-inset p-4 text-xs text-[#9AA3B2]">Loading 3D Explorer chunk…</div>}>
          <LazyTransformer3D probs={mat.probs} reducedMotion={reducedMotion} />
        </Suspense>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="panel-inset flex cursor-pointer items-center justify-between p-3">
          <span className="text-sm font-medium text-[#EAE4D7]">Enable 1/√d_k Scaling</span>
          <input type="checkbox" checked={scaled} onChange={(e) => setScaled(e.target.checked)} className="h-5 w-5 accent-[#3CC7B5]" />
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Temperature (T)</span>
            <span className="font-mono-tech text-[#F2A65A]">{temperature.toFixed(2)}</span>
          </div>
          <input type="range" min={0.2} max={2.2} step={0.1} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} className="nf-slider mt-1" />
        </label>
      </div>

      <button type="button" onClick={() => onVerify(verifyMission32({ masked, scaled, temperature }))} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3CC7B5] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Verify Causal Attention Mask
      </button>
    </div>
  );
};

export const Mission33Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [quant, setQuant] = useState<'fp16' | 'q8_0' | 'q4_k_m' | 'q2_k'>('fp16');
  const [gqa, setGqa] = useState(false);
  const [pagedAttention, setPagedAttention] = useState(false);
  const [flashTiling, setFlashTiling] = useState(false);
  const live = useMemo(() => verifyMission33({ quant, gqa, pagedAttention, flashTiling }), [quant, gqa, pagedAttention, flashTiling]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Decode Speed</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.x >= 52 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{live.metrics.x} t/s</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">VRAM (≤ 24 GB)</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.y <= 24 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.y} GB</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">JSON Pass Rate</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.z >= 92 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.z}%</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(['fp16', 'q8_0', 'q4_k_m', 'q2_k'] as const).map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              audioEngine.play('toggle');
              setQuant(q);
            }}
            className={`touch-btn rounded-lg border font-mono-tech text-xs font-bold uppercase ${
              quant === q ? 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#EAE4D7]' : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
            }`}
          >
            {q}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {[
          { label: 'Grouped-Query Attention (GQA)', state: gqa, set: setGqa },
          { label: 'PagedAttention Block Allocation', state: pagedAttention, set: setPagedAttention },
          { label: 'FlashAttention SRAM Tiling', state: flashTiling, set: setFlashTiling },
        ].map((item) => (
          <label key={item.label} className="panel-inset flex cursor-pointer items-center justify-between p-3">
            <span className="text-sm text-[#EAE4D7]">{item.label}</span>
            <input type="checkbox" checked={item.state} onChange={(e) => item.set(e.target.checked)} className="h-5 w-5 accent-[#3CC7B5]" />
          </label>
        ))}
      </div>

      <button type="button" onClick={() => onVerify(live)} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3CC7B5] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Benchmark Roofline Config
      </button>
    </div>
  );
};
