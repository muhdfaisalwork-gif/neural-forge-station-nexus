import React, { memo, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Handle,
  Position,
  type NodeProps,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Play, ShieldCheck, Radio } from 'lucide-react';
import {
  kahnTopologicalCheck,
  SANDBOX_TEST_PAYLOADS,
  verifyMission51,
  verifyMission52,
  verifyMission53,
  type DagEdgeInput,
} from '@shared/verifiers/world5';
import type { VerifierResult } from '@shared/types';
import { runQuickJsInWorker } from '@client/workers/sandboxManager';
import { audioEngine } from '@client/audio/audioEngine';

interface LabProps {
  onVerify: (result: VerifierResult) => void;
}

// Module-level memoized custom node for React Flow 60 FPS compliance
const AgentNode = memo(({ data }: NodeProps) => {
  const label = String((data as { label?: string }).label ?? '');
  const role = String((data as { role?: string }).role ?? '');
  return (
    <div className="min-w-[118px] rounded-lg border border-[#76D39A]/60 bg-[#171D27] px-3 py-2 text-center shadow">
      <Handle type="target" position={Position.Left} style={{ background: '#76D39A' }} />
      <div className="font-mono-tech text-[10px] uppercase text-[#76D39A]">{role}</div>
      <div className="text-xs font-bold text-[#EAE4D7]">{label}</div>
      <Handle type="source" position={Position.Right} style={{ background: '#F2A65A' }} />
    </div>
  );
});

// Declared strictly at module scope (never inline inside component render!)
const NODE_TYPES = { agent: AgentNode };
const INITIAL_NODES: Node[] = [
  { id: 'supervisor', type: 'agent', position: { x: 10, y: 80 }, data: { label: 'Supervisor', role: 'WAVE 1' } },
  { id: 'researcher', type: 'agent', position: { x: 185, y: 18 }, data: { label: 'Researcher', role: 'WAVE 2' } },
  { id: 'coder', type: 'agent', position: { x: 185, y: 142 }, data: { label: 'Coder', role: 'WAVE 2' } },
  { id: 'reviewer', type: 'agent', position: { x: 365, y: 80 }, data: { label: 'Reviewer', role: 'WAVE 3' } },
];

const TOGGLEABLE_EDGES: { id: string; source: string; target: string; label: string; dangerous?: boolean }[] = [
  { id: 'e-sup-res', source: 'supervisor', target: 'researcher', label: 'Supervisor → Researcher' },
  { id: 'e-sup-cod', source: 'supervisor', target: 'coder', label: 'Supervisor → Coder' },
  { id: 'e-res-rev', source: 'researcher', target: 'reviewer', label: 'Researcher → Reviewer' },
  { id: 'e-cod-rev', source: 'coder', target: 'reviewer', label: 'Coder → Reviewer' },
  { id: 'e-rev-sup', source: 'reviewer', target: 'supervisor', label: 'Reviewer → Supervisor (CYCLE!)', dangerous: true },
];

export const Mission51Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [activeEdgeIds, setActiveEdgeIds] = useState<string[]>(['e-sup-res', 'e-res-rev', 'e-rev-sup']);
  const [strictSchema, setStrictSchema] = useState(false);
  const [circuitBreaker, setCircuitBreaker] = useState(false);

  const edgesInput: DagEdgeInput[] = useMemo(
    () => TOGGLEABLE_EDGES.filter((e) => activeEdgeIds.includes(e.id)).map((e) => ({ source: e.source, target: e.target })),
    [activeEdgeIds],
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      TOGGLEABLE_EDGES.filter((e) => activeEdgeIds.includes(e.id)).map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        animated: !e.dangerous,
        style: { stroke: e.dangerous ? '#E85D4A' : '#3CC7B5', strokeWidth: 2 },
      })),
    [activeEdgeIds],
  );

  const kahn = useMemo(
    () => kahnTopologicalCheck(['supervisor', 'researcher', 'coder', 'reviewer'], edgesInput),
    [edgesInput],
  );

  const toggleEdge = (id: string) => {
    audioEngine.play('toggle');
    setActiveEdgeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-[#2B3546] bg-[#0B0E14]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] px-3 py-1.5 font-mono-tech text-[11px]">
          <span className="text-[#9AA3B2]">Shadow Flow DAG (React Flow)</span>
          <span className={kahn.hasCycle ? 'text-[#E85D4A]' : 'text-[#3CC7B5]'}>
            {kahn.hasCycle ? 'CYCLE DETECTED' : `ORDER: ${kahn.order.join(' → ')}`}
          </span>
        </div>
        <div className="h-[245px] w-full">
          <ReactFlow
            nodes={INITIAL_NODES}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            fitView
            onlyRenderVisibleElements
            nodesDraggable={false}
            nodesConnectable={false}
            panOnDrag={false}
            zoomOnScroll={false}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#2B3546" gap={20} />
          </ReactFlow>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {TOGGLEABLE_EDGES.map((e) => {
          const on = activeEdgeIds.includes(e.id);
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => toggleEdge(e.id)}
              className={`touch-btn flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                on
                  ? e.dangerous
                    ? 'border-[#E85D4A] bg-[#E85D4A]/15 text-[#E85D4A]'
                    : 'border-[#3CC7B5] bg-[#3CC7B5]/15 text-[#3CC7B5]'
                  : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
              }`}
            >
              <span>{e.label}</span>
              <span className="font-mono-tech text-[10px]">{on ? 'ON' : 'OFF'}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="panel-inset flex cursor-pointer items-center justify-between p-3">
          <span className="text-xs font-medium text-[#EAE4D7]">MCP Strict Schema (additionalProperties: false)</span>
          <input type="checkbox" checked={strictSchema} onChange={(e) => setStrictSchema(e.target.checked)} className="h-5 w-5 accent-[#76D39A]" />
        </label>
        <label className="panel-inset flex cursor-pointer items-center justify-between p-3">
          <span className="text-xs font-medium text-[#EAE4D7]">Circuit Breaker Fallback ON</span>
          <input type="checkbox" checked={circuitBreaker} onChange={(e) => setCircuitBreaker(e.target.checked)} className="h-5 w-5 accent-[#76D39A]" />
        </label>
      </div>

      <button
        type="button"
        onClick={() => onVerify(verifyMission51({ edges: edgesInput, strictSchema, circuitBreaker }))}
        className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#76D39A] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto"
      >
        <Play size={16} /> Run Kahn Sort & Chaos Check
      </button>
    </div>
  );
};

export const Mission52Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [jitterBufferMs, setJitterBufferMs] = useState(190);
  const [sampleRate, setSampleRate] = useState<8000 | 16000>(8000);
  const [bargeInEnabled, setBargeInEnabled] = useState(false);
  const live = useMemo(
    () => verifyMission52({ jitterBufferMs, sampleRate, bargeInEnabled }),
    [jitterBufferMs, sampleRate, bargeInEnabled],
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Turn Latency</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.x < 460 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.x} ms</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">Underrun Rate</div>
          <div className={`font-mono-tech text-lg font-bold ${live.metrics.y <= 1.0 ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>{live.metrics.y}%</div>
        </div>
        <div className="panel-inset p-3">
          <div className="text-[11px] text-[#9AA3B2]">MOS Quality</div>
          <div className="font-mono-tech text-lg font-bold text-[#F2A65A]">{live.metrics.z} / 5</div>
        </div>
      </div>

      <label className="panel-inset block p-4">
        <div className="flex justify-between text-xs text-[#9AA3B2]">
          <span>20 ms Playout Jitter Buffer</span>
          <span className="font-mono-tech text-[#F2A65A]">{jitterBufferMs} ms</span>
        </div>
        <input type="range" min={0} max={240} step={10} value={jitterBufferMs} onChange={(e) => setJitterBufferMs(Number(e.target.value))} className="nf-slider mt-1" />
      </label>

      <div className="grid grid-cols-2 gap-2">
        {([8000, 16000] as const).map((sr) => (
          <button
            key={sr}
            type="button"
            onClick={() => {
              audioEngine.play('toggle');
              setSampleRate(sr);
            }}
            className={`touch-btn flex items-center justify-center gap-1.5 rounded-lg border font-mono-tech text-xs font-bold ${
              sampleRate === sr ? 'border-[#76D39A] bg-[#76D39A]/15 text-[#EAE4D7]' : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
            }`}
          >
            <Radio size={14} /> {sr / 1000} kHz {sr === 16000 ? '(Wideband)' : '(Narrow)'}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="panel-inset flex flex-1 cursor-pointer items-center justify-between p-3">
          <span className="text-sm text-[#EAE4D7]">VAD Barge-In Cancellation</span>
          <input type="checkbox" checked={bargeInEnabled} onChange={(e) => setBargeInEnabled(e.target.checked)} className="h-5 w-5 accent-[#76D39A]" />
        </label>
        <button
          type="button"
          onClick={() => {
            audioEngine.unlock();
            audioEngine.play('barge_in');
          }}
          className="touch-btn rounded-lg border border-[#3CC7B5]/50 bg-[#3CC7B5]/10 px-4 text-xs font-medium text-[#3CC7B5]"
        >
          Test Cue Audio
        </button>
      </div>

      <button type="button" onClick={() => onVerify(live)} className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#76D39A] px-4 py-3 text-sm font-bold text-[#10141B] sm:w-auto">
        <Play size={16} /> Benchmark Voice Loop
      </button>
    </div>
  );
};

export const Mission53Lab: React.FC<LabProps> = ({ onVerify }) => {
  const [sandboxMode, setSandboxMode] = useState<'host_eval' | 'quickjs_wasm'>('host_eval');
  const [astAllowlist, setAstAllowlist] = useState(false);
  const [running, setRunning] = useState(false);

  const runSandbox = async () => {
    setRunning(true);
    try {
      const res = await runQuickJsInWorker(sandboxMode, astAllowlist);
      onVerify(verifyMission53(res));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="panel-inset space-y-1.5 p-3">
        <div className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase text-[#9AA3B2]">
          <ShieldCheck size={14} className="text-[#76D39A]" /> Real QuickJS-WASM Security Test Suite
        </div>
        {SANDBOX_TEST_PAYLOADS.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-2 rounded bg-[#10141B] px-2.5 py-1.5 font-mono-tech text-[11px]">
            <code className="truncate text-[#EAE4D7]">{p.expr}</code>
            <span className={p.expected === 'allow' ? 'shrink-0 text-[#3CC7B5]' : 'shrink-0 text-[#E85D4A]'}>
              {p.expected === 'allow' ? 'ALLOW' : 'BLOCK'}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSandboxMode('host_eval')}
          className={`touch-btn rounded-lg border px-3 text-xs font-bold ${
            sandboxMode === 'host_eval' ? 'border-[#E85D4A] bg-[#E85D4A]/15 text-[#E85D4A]' : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
          }`}
        >
          Unsafe Host eval()
        </button>
        <button
          type="button"
          onClick={() => setSandboxMode('quickjs_wasm')}
          className={`touch-btn rounded-lg border px-3 text-xs font-bold ${
            sandboxMode === 'quickjs_wasm' ? 'border-[#3CC7B5] bg-[#3CC7B5]/15 text-[#3CC7B5]' : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
          }`}
        >
          QuickJS-WASM VM
        </button>
      </div>

      <label className="panel-inset flex cursor-pointer items-center justify-between p-3">
        <div>
          <div className="text-sm font-bold text-[#EAE4D7]">Enable Strict AST Allowlist</div>
          <div className="text-xs text-[#9AA3B2]">Blocks constructor, __proto__, process, require, globalThis.</div>
        </div>
        <input type="checkbox" checked={astAllowlist} onChange={(e) => setAstAllowlist(e.target.checked)} className="h-5 w-5 accent-[#76D39A]" />
      </label>

      <button
        type="button"
        disabled={running}
        onClick={() => void runSandbox()}
        className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#76D39A] px-4 py-3 text-sm font-bold text-[#10141B] disabled:opacity-60 sm:w-auto"
      >
        <Play size={16} /> {running ? 'Executing QuickJS-WASM…' : 'Run Escape & Benign Suite'}
      </button>
    </div>
  );
};
