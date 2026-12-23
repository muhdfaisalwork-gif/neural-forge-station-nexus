import React, { useMemo, useState } from 'react';
import { Play, Database, Cpu, Activity, Layers } from 'lucide-react';
import {
  simulateGradientDescent,
  verifyMission11,
  verifyMission12,
  verifyMission13,
  verifyMission14,
  type ExecLane,
  type MemoryTier,
} from '@shared/verifiers/world1';
import { MISSIONS } from '@shared/missions';
import type { VerifierResult } from '@shared/types';
import { CodeEditorPanel } from '@client/components/CodeEditorPanel';
import { runSqlInWorker } from '@client/workers/sandboxManager';
import { audioEngine } from '@client/audio/audioEngine';
import { useGameStore } from '@client/store/gameStore';

interface LabProps {
  onVerify: (result: VerifierResult) => void;
}

const TIERS: { id: MemoryTier; label: string; latency: string; note: string }[] = [
  { id: 'sram', label: 'SRAM / L1-L2', latency: '2 ms', note: 'Tiny, ultra-fast' },
  { id: 'ram', label: 'RAM / VRAM', latency: '18 ms', note: 'Hot weights' },
  { id: 'nvme', label: 'NVMe SSD', latency: '85 ms', note: 'Warm logs' },
  { id: 'network', label: 'Object Store', latency: '210 ms', note: 'Cold archive' },
];

export const Mission11Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [alloc, setAlloc] = useState<{
    kvTiles: MemoryTier;
    modelWeights: MemoryTier;
    auditLogs: MemoryTier;
    coldBackups: MemoryTier;
  }>({
    kvTiles: 'nvme',
    modelWeights: 'nvme',
    auditLogs: 'sram',
    coldBackups: 'ram',
  });

  const live = useMemo(() => verifyMission11(alloc), [alloc]);

  const rows: { key: keyof typeof alloc; title: string; freq: string }[] = [
    { key: 'kvTiles', title: 'Active KV Attention Tiles', freq: '50% read share / token' },
    { key: 'modelWeights', title: 'Quantized Model Weights', freq: '35% read share / batch' },
    { key: 'auditLogs', title: 'Audit Telemetry Logs', freq: '10% append-only' },
    { key: 'coldBackups', title: 'Cold Checkpoint Backups', freq: '5% rare restore' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Effective Latency</div>
          <div className={`font-mono-tech text-xl font-bold ${live.metrics.x <= 85 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>
            {live.metrics.x} ms
          </div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Cache Hit Ratio</div>
          <div className={`font-mono-tech text-xl font-bold ${live.metrics.y >= 85 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>
            {live.metrics.y}%
          </div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Tier Cost Index</div>
          <div className="font-mono-tech text-xl font-bold text-[#EAE4D7]">{live.metrics.z} pts</div>
        </div>
      </div>

      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.key} className="panel-inset p-3">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1">
              <span className="flex items-center gap-2 text-sm font-bold text-[#EAE4D7]">
                <Layers size={14} className="text-[#F2A65A]" />
                {r.title}
              </span>
              <span className="font-mono-tech text-[11px] text-[#9AA3B2]">{r.freq}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIERS.map((t) => {
                const active = alloc[r.key] === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      audioEngine.play('toggle', 0.9 + Math.random() * 0.2);
                      setAlloc((prev) => ({ ...prev, [r.key]: t.id }));
                    }}
                    className={`touch-btn flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-[#F2A65A] bg-[#F2A65A]/15 text-[#EAE4D7]'
                        : 'border-[#2B3546] bg-[#10141B] text-[#9AA3B2] hover:border-[#3E4D66]'
                    }`}
                  >
                    <span className="font-mono-tech text-xs font-bold">{t.label}</span>
                    <span className="text-[10px] opacity-80">{t.latency} · {t.note}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onVerify(verifyMission11(alloc))}
        className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-4 py-3 text-sm font-bold text-[#10141B] transition hover:bg-[#f5b470] sm:w-auto"
      >
        <Play size={16} /> Run Memory Allocation Benchmark
      </button>
    </div>
  );
};

export const Mission12Lab: React.FC<LabProps> = ({ onVerify }) => {
  const guided = useGameStore((s) => s.settings.guidedMode);
  const [lr, setLr] = useState(0.56);
  const [momentum, setMomentum] = useState(0.92);
  const [l2, setL2] = useState(0.02);

  const sim = useMemo(
    () => simulateGradientDescent({ learningRate: lr, momentum, l2Damping: l2 }, 40),
    [lr, momentum, l2],
  );

  // Build SVG loss curve polyline
  const w = 560;
  const h = 180;
  const pts = sim.trajectory
    .map((p) => {
      const px = (p.step / 40) * (w - 30) + 15;
      const py = h - 18 - (Math.min(p.loss, 8) / 8) * (h - 32);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-4">
      <div className="panel-inset overflow-hidden p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs">
          <span className="flex items-center gap-1.5 text-[#9AA3B2]">
            <Activity size={14} className="text-[#F2A65A]" /> Loss Trajectory (Target &lt; 0.05)
          </span>
          <span className={sim.diverged ? 'text-[#E85D4A]' : sim.finalLoss < 0.05 ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}>
            {sim.diverged ? 'DIVERGED!' : `Final Loss: ${sim.finalLoss} · Step ${sim.stepsToConverge}`}
          </span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full">
          <line x1="15" y1={h - 18} x2={w - 15} y2={h - 18} stroke="#2B3546" strokeWidth="1" />
          <line
            x1="15"
            y1={h - 18 - (0.05 / 8) * (h - 32)}
            x2={w - 15}
            y2={h - 18 - (0.05 / 8) * (h - 32)}
            stroke="#3CC7B5"
            strokeDasharray="5 4"
            strokeWidth="1"
          />
          <polyline
            fill="none"
            stroke={sim.diverged ? '#E85D4A' : sim.finalLoss < 0.05 ? '#3CC7B5' : '#F2A65A'}
            strokeWidth="2.5"
            points={pts}
          />
        </svg>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Learning Rate (η)</span>
            <span className="font-mono-tech text-[#F2A65A]">{lr.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.02}
            max={0.65}
            step={0.01}
            value={lr}
            onChange={(e) => setLr(Number(e.target.value))}
            className="nf-slider mt-1"
          />
          {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Step size — too high bounces out, too low crawls.</p>}
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>Momentum (β)</span>
            <span className="font-mono-tech text-[#F2A65A]">{momentum.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.96}
            step={0.02}
            value={momentum}
            onChange={(e) => setMomentum(Number(e.target.value))}
            className="nf-slider mt-1"
          />
          {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Rolling speed carried forward between steps.</p>}
        </label>
        <label className="panel-inset block p-3">
          <div className="flex justify-between text-xs text-[#9AA3B2]">
            <span>L2 Damping</span>
            <span className="font-mono-tech text-[#F2A65A]">{l2.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.2}
            step={0.01}
            value={l2}
            onChange={(e) => setL2(Number(e.target.value))}
            className="nf-slider mt-1"
          />
          {guided && <p className="mt-1 text-[10px] text-[#6B7688]">Gentle brake preventing huge weight jumps.</p>}
        </label>
      </div>

      <button
        type="button"
        onClick={() => onVerify(verifyMission12({ learningRate: lr, momentum, l2Damping: l2 }))}
        className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-4 py-3 text-sm font-bold text-[#10141B] hover:bg-[#f5b470] sm:w-auto"
      >
        <Play size={16} /> Deploy Optimizer Calibration
      </button>
    </div>
  );
};

export const Mission13Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [lanes, setLanes] = useState<{
    dbReads: ExecLane;
    llmStreams: ExecLane;
    pdfHashing: ExecLane;
    regexBatch: ExecLane;
  }>({
    dbReads: 'process_pool',
    llmStreams: 'thread_pool',
    pdfHashing: 'event_loop',
    regexBatch: 'event_loop',
  });
  const [maxWorkers, setMaxWorkers] = useState(2);

  const live = useMemo(() => verifyMission13({ ...lanes, maxWorkers }), [lanes, maxWorkers]);

  const tasks: { key: keyof typeof lanes; label: string; kind: string }[] = [
    { key: 'dbReads', label: 'Async DB Queries', kind: 'I/O-bound' },
    { key: 'llmStreams', label: 'LLM SSE Streaming', kind: 'I/O-bound' },
    { key: 'pdfHashing', label: 'SHA-256 PDF Hashing', kind: 'CPU-bound' },
    { key: 'regexBatch', label: 'Bulk Regex Redaction', kind: 'CPU-bound' },
  ];

  const poolOpts: { id: ExecLane; label: string }[] = [
    { id: 'event_loop', label: 'Async Event Loop' },
    { id: 'thread_pool', label: 'Thread Pool' },
    { id: 'process_pool', label: 'Process Pool' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">p95 Latency</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.x < 180 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>
            {live.metrics.x} ms
          </div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Throughput</div>
          <div className="font-mono-tech text-lg font-bold text-[#EAE4D7]">{live.metrics.y} rps</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Loop Health</div>
          <div className="font-mono-tech text-lg font-bold text-[#F2A65A]">{live.metrics.z}%</div>
        </div>
      </div>

      <div className="space-y-2.5">
        {tasks.map((t) => (
          <div key={t.key} className="panel-inset p-3">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-bold text-[#EAE4D7]">
                <Cpu size={14} className="text-[#3CC7B5]" /> {t.label}
              </span>
              <span className="font-mono-tech rounded bg-[#171D27] px-2 py-0.5 text-[10px] text-[#9AA3B2]">{t.kind}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {poolOpts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    audioEngine.play('toggle');
                    setLanes((prev) => ({ ...prev, [t.key]: p.id }));
                  }}
                  className={`touch-btn rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    lanes[t.key] === p.id
                      ? 'border-[#3CC7B5] bg-[#3CC7B5]/15 text-[#EAE4D7]'
                      : 'border-[#2B3546] bg-[#10141B] text-[#9AA3B2] hover:border-[#3E4D66]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <label className="panel-inset block p-3">
        <div className="flex justify-between text-xs text-[#9AA3B2]">
          <span>Worker Pool Size</span>
          <span className="font-mono-tech text-[#F2A65A]">{maxWorkers} workers</span>
        </div>
        <input
          type="range"
          min={1}
          max={16}
          step={1}
          value={maxWorkers}
          onChange={(e) => setMaxWorkers(Number(e.target.value))}
          className="nf-slider mt-1"
        />
      </label>

      <button
        type="button"
        onClick={() => onVerify(verifyMission13({ ...lanes, maxWorkers }))}
        className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-4 py-3 text-sm font-bold text-[#10141B] hover:bg-[#f5b470] sm:w-auto"
      >
        <Play size={16} /> Simulate 100-Request Burst
      </button>
    </div>
  );
};

export const Mission14Lab: React.FC<LabProps> = ({ onVerify }) => {
  const guided = useGameStore((s) => s.settings.guidedMode);
  const brokenDefault = `-- BROKEN: full table scan + cross-tenant leak!\nSELECT id, tenant_id, title, amount\nFROM deals\nWHERE status = 'open'\nORDER BY amount DESC;\n`;
  const [sqlText, setSqlText] = useState(brokenDefault);
  const [running, setRunning] = useState(false);
  const [planOutput, setPlanOutput] = useState<string>('Run query inside SQLite WASM to inspect EXPLAIN QUERY PLAN.');
  const [rows, setRows] = useState<{ id: number; tenant_id: string; title: string; amount: number }[]>([]);

  const runCheck = async () => {
    setRunning(true);
    try {
      const res = await runSqlInWorker(sqlText);
      setPlanOutput(res.error ?? (res.planText || 'No plan'));
      setRows(res.returnedRows);
      onVerify(verifyMission14(sqlText, res));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA3B2]">
        <span className="flex items-center gap-1.5">
          <Database size={14} className="text-[#3CC7B5]" /> Real Client-Side SQLite WASM (<code className="font-mono-tech">sql.js</code>)
        </span>
        <button
          type="button"
          onClick={() => {
            audioEngine.play('toggle');
            setSqlText(MISSIONS['1.4'].starterCode ?? brokenDefault);
          }}
          className="font-mono-tech rounded border border-[#2B3546] bg-[#171D27] px-2.5 py-1.5 text-[11px] text-[#F2A65A] hover:border-[#F2A65A]"
        >
          Load Fix Template
        </button>
      </div>

      {guided && (
        <div className="rounded-lg border border-[#3CC7B5]/35 bg-[#3CC7B5]/8 p-3 text-xs leading-relaxed text-[#EAE4D7]">
          <strong className="text-[#3CC7B5]">2-Step Beginner Guide:</strong> (1) Add{' '}
          <code className="font-mono-tech rounded bg-[#0B0E14] px-1">CREATE INDEX idx_deals_tenant_status ON deals(tenant_id, status);</code>{' '}
          so SQLite stops scanning every row. (2) Add{' '}
          <code className="font-mono-tech rounded bg-[#0B0E14] px-1">tenant_id = &apos;tenant-alpha&apos; AND</code>{' '}
          in the <code className="font-mono-tech">WHERE</code> clause so Tenant B data never leaks.
        </div>
      )}

      <CodeEditorPanel
        value={sqlText}
        onChange={setSqlText}
        language="sql"
        snippets={['CREATE INDEX ', 'ON deals(tenant_id, status);', "tenant_id = 'tenant-alpha'", "AND status = 'open'"]}
        heightClass="h-48"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={running}
          onClick={() => void runCheck()}
          className="touch-btn inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-4 py-3 text-sm font-bold text-[#10141B] hover:bg-[#f5b470] disabled:opacity-60 sm:flex-none"
        >
          <Play size={16} /> {running ? 'Running SQLite WASM…' : 'Execute & Audit Tenant Isolation'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="panel-inset p-3">
          <div className="font-mono-tech mb-1 text-[10px] uppercase text-[#9AA3B2]">EXPLAIN QUERY PLAN</div>
          <pre className="font-mono-tech whitespace-pre-wrap text-xs text-[#EAE4D7]">{planOutput}</pre>
        </div>
        <div className="panel-inset overflow-x-auto p-3">
          <div className="font-mono-tech mb-1 text-[10px] uppercase text-[#9AA3B2]">Returned Rows ({rows.length})</div>
          {rows.length === 0 ? (
            <div className="text-xs text-[#6B7688]">No rows yet.</div>
          ) : (
            <table className="w-full text-left font-mono-tech text-xs">
              <thead>
                <tr className="border-b border-[#2B3546] text-[#9AA3B2]">
                  <th className="py-1 pr-2">tenant</th>
                  <th className="py-1 pr-2">title</th>
                  <th className="py-1">amt</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#2B3546]/50 ${r.tenant_id !== 'tenant-alpha' ? 'text-[#E85D4A]' : 'text-[#3CC7B5]'}`}
                  >
                    <td className="py-1 pr-2">{r.tenant_id}</td>
                    <td className="py-1 pr-2">{r.title}</td>
                    <td className="py-1">${r.amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
