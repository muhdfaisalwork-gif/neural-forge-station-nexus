import React, { useMemo, useState } from 'react';
import { Play, ShieldAlert, GitBranch, Zap } from 'lucide-react';
import {
  simulateBackprop,
  verifyMission21,
  verifyMission22,
  verifyMission23,
} from '@shared/verifiers/world2';
import type { VerifierResult } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';
import { useGameStore } from '@client/store/gameStore';

interface LabProps {
  onVerify: (result: VerifierResult) => void;
}

export const Mission21Lab: React.FC<LabProps> = ({ onVerify }) => {
  const guided = useGameStore((s) => s.settings.guidedMode);
  const [splitBeforeScale, setSplitBeforeScale] = useState(false);
  const [metric, setMetric] = useState<'accuracy' | 'pr_auc' | 'f1'>('accuracy');
  const [threshold, setThreshold] = useState(0.85);
  const live = useMemo(() => verifyMission21({ splitBeforeScale, metric, threshold }), [splitBeforeScale, metric, threshold]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">PR-AUC</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.x >= 80 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.x}%</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">False Pos Rate</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.y <= 12 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{live.metrics.y}%</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Leakage Penalty</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.z === 0 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.z} pts</div>
        </div>
      </div>

      <label className="panel-inset flex cursor-pointer items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert size={18} className={splitBeforeScale ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'} />
          <div>
            <div className="text-sm font-bold text-[#EAE4D7]">Split train/test BEFORE fitting StandardScaler</div>
            <div className="text-xs text-[#9AA3B2]">Prevents future test-fold mean/variance leaking into training.</div>
          </div>
        </div>
        <input
          type="checkbox"
          checked={splitBeforeScale}
          onChange={(e) => {
            audioEngine.play('toggle');
            setSplitBeforeScale(e.target.checked);
          }}
          className="h-5 w-5 accent-[#3CC7B5]"
        />
      </label>

      <div className="panel-inset p-4">
        <div className="mb-2 text-xs font-medium uppercase tracking-wider text-[#9AA3B2]">Evaluation Metric (2% Fraud Rate)</div>
        <div className="grid grid-cols-3 gap-2">
          {([
            { id: 'accuracy', label: 'Accuracy' },
            { id: 'pr_auc', label: 'PR-AUC' },
            { id: 'f1', label: 'F1 Score' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                audioEngine.play('toggle');
                setMetric(m.id);
              }}
              className={`touch-btn rounded-lg border px-2 py-2 text-xs font-bold transition ${
                metric === m.id ? 'border-[#5CA4EA] bg-[#5CA4EA]/15 text-[#EAE4D7]' : 'border-[#2B3546] bg-[#10141B] text-[#9AA3B2]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <label className="panel-inset block p-4">
        <div className="flex justify-between text-xs text-[#9AA3B2]">
          <span>Decision Threshold</span>
          <span className="font-mono-tech text-[#F2A65A]">{threshold.toFixed(2)}</span>
        </div>
        <input type="range" min={0.05} max={0.95} step={0.01} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="nf-slider mt-1" />
        {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Lower catches more fraud; too low triggers extra false alarms.</p>}
      </label>

      <button type="button" onClick={() => onVerify(live)} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5CA4EA] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Audit Stratified CV Pipeline
      </button>
    </div>
  );
};

export const Mission22Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [activation, setActivation] = useState<'sigmoid' | 'relu' | 'gelu'>('sigmoid');
  const [initScale, setInitScale] = useState(0.18);
  const [gradClip, setGradClip] = useState(5.0);
  const sim = useMemo(() => simulateBackprop({ activation, initScale, gradClip }), [activation, initScale, gradClip]);

  return (
    <div className="space-y-4">
      <div className="panel-inset flex flex-wrap items-center justify-around gap-4 p-4">
        <div className="text-center">
          <div className="font-mono-tech text-[10px] uppercase text-[#9AA3B2]">Layer 1 ||∇W1||</div>
          <div className={`font-mono-tech mt-1 text-2xl font-bold ${sim.healthyL1 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{sim.l1Norm}</div>
        </div>
        <GitBranch size={22} className="text-[#6B7688]" />
        <div className="text-center">
          <div className="font-mono-tech text-[10px] uppercase text-[#9AA3B2]">Layer 2 ||∇W2||</div>
          <div className={`font-mono-tech mt-1 text-2xl font-bold ${sim.healthyL2 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{sim.l2Norm}</div>
        </div>
        <div className="text-center">
          <div className="font-mono-tech text-[10px] uppercase text-[#9AA3B2]">BCE Loss</div>
          <div className={`font-mono-tech mt-1 text-2xl font-bold ${sim.loss < 0.12 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{sim.loss}</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(['sigmoid', 'relu', 'gelu'] as const).map((act) => (
          <button
            key={act}
            type="button"
            onClick={() => {
              audioEngine.play('toggle');
              setActivation(act);
            }}
            className={`touch-btn rounded-lg border px-3 py-2 font-mono-tech text-xs font-bold uppercase ${
              activation === act ? 'border-[#5CA4EA] bg-[#5CA4EA]/15 text-[#EAE4D7]' : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
            }`}
          >
            {act}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Weight Init Scale</span>
            <span className="font-mono-tech text-[#F2A65A]">{initScale.toFixed(2)}</span>
          </div>
          <input type="range" min={0.05} max={3.5} step={0.05} value={initScale} onChange={(e) => setInitScale(Number(e.target.value))} className="nf-slider mt-1" />
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Grad Clip Norm</span>
            <span className="font-mono-tech text-[#F2A65A]">{gradClip.toFixed(1)}</span>
          </div>
          <input type="range" min={0.2} max={5.0} step={0.2} value={gradClip} onChange={(e) => setGradClip(Number(e.target.value))} className="nf-slider mt-1" />
        </label>
      </div>

      <button
        type="button"
        onClick={() => onVerify(verifyMission22({ activation, initScale, gradClip }))}
        className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5CA4EA] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto"
      >
        <Play size={16} /> Verify Backprop Flow
      </button>
    </div>
  );
};

export const Mission23Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [engine, setEngine] = useState<'python_loop' | 'python_compiled' | 'rust_pyo3'>('python_loop');
  const [batchSize, setBatchSize] = useState(500);
  const [zeroCopy, setZeroCopy] = useState(false);
  const live = useMemo(() => verifyMission23({ engine, batchSize, zeroCopy }), [engine, batchSize, zeroCopy]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Runtime (200K)</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.x <= 45 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.x} ms</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Peak RAM</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.y <= 64 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>{live.metrics.y} MB</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">PII Recall</div>
          <div className="font-mono-tech text-lg font-bold text-[#EAE4D7]">{live.metrics.z}%</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {([
          { id: 'python_loop', label: 'Python Regex Loop' },
          { id: 'python_compiled', label: 'Compiled Python' },
          { id: 'rust_pyo3', label: 'Rust PyO3 Batched' },
        ] as const).map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => {
              audioEngine.play('toggle');
              setEngine(e.id);
            }}
            className={`touch-btn flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold ${
              engine === e.id ? 'border-[#F2A65A] bg-[#F2A65A]/15 text-[#EAE4D7]' : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
            }`}
          >
            <Zap size={13} /> {e.label}
          </button>
        ))}
      </div>

      <label className="panel-inset block p-3">
        <div className="flex justify-between text-xs text-[#9AA3B2]">
          <span>FFI Batch Size (lines / crossing)</span>
          <span className="font-mono-tech text-[#F2A65A]">{batchSize.toLocaleString()}</span>
        </div>
        <input type="range" min={100} max={200000} step={500} value={batchSize} onChange={(e) => setBatchSize(Number(e.target.value))} className="nf-slider mt-1" />
      </label>

      <label className="panel-inset flex cursor-pointer items-center justify-between p-3">
        <div>
          <div className="text-sm font-bold text-[#EAE4D7]">Zero-Copy Slice Buffer Mode</div>
          <div className="text-xs text-[#9AA3B2]">Pass borrowed byte slices instead of duplicating strings.</div>
        </div>
        <input type="checkbox" checked={zeroCopy} onChange={(e) => setZeroCopy(e.target.checked)} className="h-5 w-5 accent-[#3CC7B5]" />
      </label>

      <button type="button" onClick={() => onVerify(live)} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5CA4EA] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Benchmark 200K Log Batch
      </button>
    </div>
  );
};
