import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cable, Cpu, Play, Power, Server } from 'lucide-react';
import {
  createInitialItSimState,
  evaluateItTicket1,
  evaluateItTicket2,
  evaluateItTicket3,
  runItCliCommand,
  type CliCommandChip,
  type CliOutputLine,
  type ItSimState,
} from '@shared/practicalSimEngine';
import type { ArchitectStats } from '@shared/rpgData';
import type { LearnedConceptItem } from '@shared/arcadeData';
import type { PacingMode } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';
import { PracticalSimShell } from './PracticalSimShell';
import { VirtualTerminal } from './VirtualTerminal';
import { OfficeFloorGameCanvas, type OfficeStation } from './OfficeFloorGameCanvas';
import type { LevelUpCelebration } from './MissionLevelUpModal';
import type { PracticalCompleteCallbackResult } from './ArcadeHubView';

interface ItSpecialistSimProps {
  pacingMode: PacingMode;
  reducedMotion: boolean;
  stats: ArchitectStats;
  onOpenToolkit?: () => void;
  onCompletePractical: (payload: {
    taskId: string;
    modeId: 'it-specialist-sim';
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }) => Promise<PracticalCompleteCallbackResult>;
  onNextFloor?: () => void;
  onFinishRun: (payload: {
    score: number;
    comboMax: number;
    durationSec: number;
    learnedConcepts: LearnedConceptItem[];
  }) => void;
}

const TICKET_CHIPS: Record<'t1' | 't2' | 't3', CliCommandChip[]> = {
  t1: [
    { cmd: 'ip addr', help: 'Check network interface eth0 link state & current IP address.' },
    { cmd: 'ip route', help: 'Show the default gateway route configured on eth0.' },
    { cmd: 'ping 10.10.10.1', help: 'Test packet reachability to the VLAN-10 office gateway.' },
  ],
  t2: [
    { cmd: 'nvidia-smi', help: 'Check whether the 16 GB GPU is seated, powered, and how much VRAM is used.' },
    { cmd: 'help', help: 'List all supported diagnostic commands.' },
  ],
  t3: [
    { cmd: 'ps aux', help: 'List running server processes to see if api.service is crash-looping.' },
    { cmd: 'journalctl -u api', help: 'Read the latest error logs explaining why the API crashed.' },
    { cmd: 'systemctl restart api', help: 'Restart the API service after patching your Python code.' },
    { cmd: 'curl localhost:8000/health', help: 'Send a live HTTP health check to verify 200 OK.' },
  ],
};

export const ItSpecialistSim: React.FC<ItSpecialistSimProps> = ({
  reducedMotion,
  stats,
  onOpenToolkit,
  onCompletePractical,
  onNextFloor,
  onFinishRun,
}) => {
  const [ticketId, setTicketId] = useState<'t1' | 't2' | 't3'>('t1');
  const [sim, setSim] = useState<ItSimState>(() => createInitialItSimState());
  const [cliLines, setCliLines] = useState<CliOutputLine[]>([
    { kind: 'info', text: 'IT HelpDesk Terminal ready. Walk to a station or run ip addr / patch RJ45 cable.' },
  ]);
  const [celebration, setCelebration] = useState<LevelUpCelebration | null>(null);
  const [justSolvedId, setJustSolvedId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const celebratedRef = useRef<Set<string>>(new Set());
  const startRef = useRef(performance.now());

  const r1 = useMemo(() => evaluateItTicket1(sim.t1), [sim.t1]);
  const r2 = useMemo(() => evaluateItTicket2(sim.t2), [sim.t2]);
  const r3 = useMemo(() => evaluateItTicket3(sim.t3), [sim.t3]);

  const solvedCount = (r1.passed ? 1 : 0) + (r2.passed ? 1 : 0) + (r3.passed ? 1 : 0);
  const score =
    (sim.t1.rackCablePatched ? 150 : 0) +
    (sim.t1.ranIpAddr ? 100 : 0) +
    (r1.passed ? 800 : 0) +
    (sim.t2.gpuSeated ? 150 : 0) +
    (sim.t2.powerLatched ? 100 : 0) +
    (r2.passed ? 900 : 0) +
    (r3.passed ? 1000 : 0);

  // Trigger persisted XP + Level Up celebration when a ticket turns green!
  useEffect(() => {
    const items = [
      { id: 'it-t1', passed: r1.passed, title: 'Ticket 1: VLAN-10 & Static IP', badge: 'Patch Panel Pro', xp: 450, tkn: 160, takeaway: 'Debug Layer 1 upward: physical cable → ip addr → subnet/gateway/DNS → ping.' },
      { id: 'it-t2', passed: r2.passed, title: 'Ticket 2: 16 GB GPU & Quantization', badge: 'VRAM Tuner', xp: 520, tkn: 190, takeaway: '14B FP16 exceeds 16 GB VRAM — 4-bit quantization (q4_k_m) fits cleanly with safe KV cache headroom.' },
      { id: 'it-t3', passed: r3.passed, title: 'Ticket 3: API Crash & zero_grad()', badge: 'Autograd Medic', xp: 600, tkn: 220, takeaway: 'PyTorch accumulates gradients by default; always call optimizer.zero_grad() before loss.backward(), restart & curl /health.' },
    ];
    for (const it of items) {
      if (it.passed && !celebratedRef.current.has(it.id)) {
        celebratedRef.current.add(it.id);
        setJustSolvedId(it.id.replace('it-', ''));
        void onCompletePractical({
          taskId: it.id,
          modeId: 'it-specialist-sim',
          xpEarned: it.xp,
          tokensEarned: it.tkn,
          rewardBadge: it.badge,
        }).then((res) => {
          setCelebration({
            taskTitle: it.title,
            rewardBadge: it.badge,
            takeaway: it.takeaway,
            xpEarned: it.xp,
            tokensEarned: it.tkn,
            leveledUp: res.leveledUp,
            prevLevel: res.prevLevel,
            newLevel: res.newLevel,
            newlyCompleted: res.newlyCompleted,
            floorCleared: r1.passed && r2.passed && r3.passed,
            nextFloorLabel: 'Floor 2: Network & Cyber SOC',
          });
        });
        break;
      }
    }
  }, [onCompletePractical, r1.passed, r2.passed, r3.passed]);

  const handleRunCommand = useCallback(
    (raw: string) => {
      const { nextState, lines } = runItCliCommand(raw, sim);
      setSim(nextState);
      setCliLines((prev) => [...prev.slice(-26), ...lines]);
      const hasErr = lines.some((l) => l.kind === 'err');
      const hasOk = lines.some((l) => l.kind === 'ok');
      audioEngine.play(hasErr ? 'fail' : hasOk ? 'pass' : 'click');
    },
    [sim],
  );

  const stations: OfficeStation[] = useMemo(
    () => [
      {
        id: 't1',
        label: '1. Rack & IP',
        sublabel: 'VLAN-10 Patch',
        gx: 3.0,
        gy: 2.0,
        icon: 'rack',
        passed: r1.passed,
        threatId: 'memory-leak-glitch',
        alertText: sim.t1.rackCablePatched ? 'BAD IP' : 'NO LINK',
        fixedText: 'LINK UP ✓',
        xpReward: 450,
      },
      {
        id: 't2',
        label: '2. GPU Node',
        sublabel: '16 GB VRAM',
        gx: 5.5,
        gy: 2.2,
        icon: 'gpu',
        passed: r2.passed,
        threatId: 'rogue-agent-loop',
        alertText: `OOM ${r2.vram.vramGb}G`,
        fixedText: '16G OK ✓',
        xpReward: 520,
      },
      {
        id: 't3',
        label: '3. API Server',
        sublabel: 'zero_grad()',
        gx: 4.5,
        gy: 4.3,
        icon: 'server',
        passed: r3.passed,
        threatId: 'backprop-leviathan',
        alertText: 'NaN CRASH',
        fixedText: '200 OK ✓',
        xpReward: 600,
      },
    ],
    [r1.passed, r2.passed, r2.vram.vramGb, r3.passed, sim.t1.rackCablePatched],
  );

  const handleReset = () => {
    setSim(createInitialItSimState());
    celebratedRef.current.clear();
    setJustSolvedId(null);
    setCelebration(null);
    setCliLines([{ kind: 'info', text: 'Rack & terminal reset. Walk to Station 1 or run `ip addr`.' }]);
    startRef.current = performance.now();
  };

  const handleFinish = () => {
    const concepts: LearnedConceptItem[] = [
      { id: 'it-t1', title: 'VLAN-10 Patch & Static IP/DNS', note: 'Verify physical link (LOWER_UP) with `ip addr` before debugging IP, Gateway, or DNS routing.', status: r1.passed ? 'correct' : sim.t1.rackCablePatched || sim.t1.ranIpAddr ? 'review' : 'seen' },
      { id: 'it-t2', title: '16 GB VRAM & 4-Bit Quantization', note: `14B FP16 needs ~29+ GB VRAM; q4_k_m + capped context fits safely (${r2.vram.vramGb} GB / 16 GB).`, status: r2.passed ? 'correct' : sim.t2.gpuSeated ? 'review' : 'seen' },
      { id: 'it-t3', title: 'journalctl Logs & PyTorch zero_grad()', note: 'Always clear accumulated gradients with `optimizer.zero_grad()` before `loss.backward()`, then restart & health-check.', status: r3.passed ? 'correct' : sim.t3.ranJournalctl ? 'review' : 'seen' },
    ];
    const durationSec = Math.max(3, Math.round((performance.now() - startRef.current) / 1000));
    audioEngine.play('victory');
    onFinishRun({ score: Math.max(100, score), comboMax: Math.max(1, solvedCount + 1), durationSec, learnedConcepts: concepts });
  };

  const activeMeta =
    ticketId === 't1'
      ? {
          title: 'Ticket 1: Workstation Offline (No Link / Wrong Subnet)',
          why: 'A new engineer workstation cannot reach the local AI server. Debug from Layer 1 upward: physical cable → `ip addr` → IP/Gateway/DNS → `ping`.',
          checks: r1.checks,
          hints: [
            'Layer 1/3: Click the RJ45 Patch Cable button first, then look at the NIC subnet settings.',
            'Office VLAN-10 uses 10.10.10.0/24 — the workstation currently holds 192.168.1.99/24.',
            'Set IP: `10.10.10.42/24`, Gateway: `10.10.10.1`, DNS: `10.10.10.53`, then run `ping 10.10.10.1`.',
          ] as [string, string, string],
        }
      : ticketId === 't2'
        ? {
            title: 'Ticket 2: Local 14B LLM Out-of-Memory (OOM)',
            why: 'Loading a 14B model in FP16 (~28+ GB) on a 16 GB GPU crashes instantly. Seat the GPU, check `nvidia-smi`, and quantize to 4-bit.',
            checks: r2.checks,
            hints: [
              'Hardware + Config: Check the GPU Slot latch and the `quantization:` line in vllm_config.yaml.',
              '4-bit quantization (`q4_k_m`) cuts weight memory roughly 3.5× vs FP16.',
              'Change `quantization: fp16` to `quantization: q4_k_m` and `max_model_len: 8192`.',
            ] as [string, string, string],
          }
        : {
            title: 'Ticket 3: API Service Crash-Loop (Exploding Gradients)',
            why: 'PyTorch adds new gradients onto old buffers unless you reset them. Read `journalctl -u api`, patch the bug, restart, and curl `/health`.',
            checks: r3.checks,
            hints: [
              'Check Logs: Run `journalctl -u api` in the terminal below to find the NaN warning.',
              'Without `optimizer.zero_grad()`, gradients pile up every step until loss explodes.',
              'Add `optimizer.zero_grad()` inside `train_step`, run `systemctl restart api`, then `curl localhost:8000/health`.',
            ] as [string, string, string],
          };

  const gameWorldSlot = (
    <OfficeFloorGameCanvas
      floorLabel="FLOOR 1 · IT HARDWARE & RACK ROOM"
      accentColor="#F2A65A"
      reducedMotion={reducedMotion}
      stations={stations}
      activeStationId={ticketId}
      npcGreeting="Welcome to Floor 1! Walk Faisal to the sparking rack stations (gold arrow shows what's next), press E or click a station, and fix all 3 tickets to unlock Floor 2!"
      statusTelemetry={`${solvedCount}/3 FIXED · ${r2.vram.vramGb}G VRAM`}
      nextFloorLabel="Floor 2: Cyber SOC"
      stats={stats}
      justSolvedStationId={justSolvedId}
      onSelectStation={(id, fromInteract) => {
        setTicketId(id as 't1' | 't2' | 't3');
        if (fromInteract) setFocusTick((n) => n + 1);
      }}
      onNextFloor={onNextFloor}
    />
  );

  const workbenchSlot = (
    <div className="space-y-3">
      {ticketId === 't1' && (
        <div className="panel-card space-y-3 border-[#F2A65A]/40 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-bold uppercase text-[#F2A65A]">
              <Cable size={14} /> Rack Patch &amp; Static NIC Config
            </span>
            <button
              type="button"
              data-testid="it-patch-cable-btn"
              onClick={() => {
                audioEngine.play('interact');
                setSim((s) => ({ ...s, t1: { ...s.t1, rackCablePatched: true } }));
                setCliLines((prev) => [...prev.slice(-26), { kind: 'ok', text: '[RACK] Patched RJ45 cable: SW-PORT-3 ↔ NIC eth0 (1000Mb/s FULL)' }]);
              }}
              className={`min-h-[34px] rounded-lg px-3 font-mono-tech text-[11px] font-bold ${
                sim.t1.rackCablePatched ? 'border border-[#3CC7B5]/60 bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'bg-[#F2A65A] text-[#0A111D]'
              }`}
            >
              {sim.t1.rackCablePatched ? '✓ RJ45 Patched (LED Green)' : 'Patch RJ45 Cable'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="text-[11px] text-[#9AA3B2]">
              IPv4 / CIDR
              <input type="text" data-testid="it-ip-input" value={sim.t1.ip} onChange={(e) => setSim((s) => ({ ...s, t1: { ...s.t1, ip: e.target.value } }))} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#070C15] px-2.5 py-2 text-xs text-[#EAE4D7] outline-none focus:border-[#F2A65A]" />
            </label>
            <label className="text-[11px] text-[#9AA3B2]">
              Default Gateway
              <input type="text" data-testid="it-gw-input" value={sim.t1.gateway} onChange={(e) => setSim((s) => ({ ...s, t1: { ...s.t1, gateway: e.target.value } }))} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#070C15] px-2.5 py-2 text-xs text-[#EAE4D7] outline-none focus:border-[#F2A65A]" />
            </label>
            <label className="text-[11px] text-[#9AA3B2]">
              DNS Server
              <input type="text" data-testid="it-dns-input" value={sim.t1.dns} onChange={(e) => setSim((s) => ({ ...s, t1: { ...s.t1, dns: e.target.value } }))} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#070C15] px-2.5 py-2 text-xs text-[#EAE4D7] outline-none focus:border-[#F2A65A]" />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#9AA3B2]">
            <span>Office VLAN-10 spec: <code className="text-[#00E5FF]">10.10.10.42/24</code> · GW <code className="text-[#00E5FF]">10.10.10.1</code> · DNS <code className="text-[#00E5FF]">10.10.10.53</code></span>
            <button
              type="button"
              data-testid="it-autofill-nic-btn"
              onClick={() => {
                setSim((s) => ({ ...s, t1: { ...s.t1, ip: '10.10.10.42/24', gateway: '10.10.10.1', dns: '10.10.10.53' } }));
                audioEngine.play('click');
              }}
              className="rounded border border-[#2B3546] bg-[#121C2E] px-2 py-1 font-mono-tech text-[10px] text-[#00E5FF]"
            >
              Auto-Fill Spec
            </button>
          </div>
        </div>
      )}

      {ticketId === 't2' && (
        <div className="panel-card space-y-3 border-[#3CC7B5]/40 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-bold uppercase text-[#3CC7B5]">
              <Cpu size={14} /> GPU Rack &amp; vllm_config.yaml
            </span>
            <span className={`font-mono-tech text-[11px] font-bold ${r2.vram.fits16Gb ? 'text-[#3CC7B5]' : 'text-[#FCA5A5]'}`}>
              VRAM: {r2.vram.vramGb} / 16.0 GB
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { audioEngine.play('interact'); setSim((s) => ({ ...s, t2: { ...s.t2, gpuSeated: true } })); }} className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 font-mono-tech text-[11px] font-bold ${sim.t2.gpuSeated ? 'border-[#3CC7B5] bg-[#3CC7B5]/15 text-[#3CC7B5]' : 'border-[#2B3546] bg-[#121C2E] text-[#EAE4D7]'}`}>
              <Server size={13} /> {sim.t2.gpuSeated ? '✓ GPU Seated' : 'Seat 16 GB GPU'}
            </button>
            <button type="button" onClick={() => { audioEngine.play('interact'); setSim((s) => ({ ...s, t2: { ...s.t2, powerLatched: true } })); }} className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 font-mono-tech text-[11px] font-bold ${sim.t2.powerLatched ? 'border-[#3CC7B5] bg-[#3CC7B5]/15 text-[#3CC7B5]' : 'border-[#2B3546] bg-[#121C2E] text-[#EAE4D7]'}`}>
              <Power size={13} /> {sim.t2.powerLatched ? '✓ 12VHPWR Latched' : 'Latch PCIe Power'}
            </button>
            <button type="button" onClick={() => { setSim((s) => ({ ...s, t2: { ...s.t2, yaml: `model: qwen2.5-14b-instruct\nquantization: q4_k_m\nmax_model_len: 8192\ngpu_memory_utilization: 0.90\n` } })); audioEngine.play('click'); }} className="min-h-[34px] rounded-lg border border-[#2B3546] bg-[#121C2E] px-2.5 font-mono-tech text-[10px] text-[#00E5FF]">
              Insert 4-bit Template
            </button>
          </div>
          <textarea value={sim.t2.yaml} onChange={(e) => setSim((s) => ({ ...s, t2: { ...s.t2, yaml: e.target.value } }))} rows={5} spellCheck={false} className="font-mono-tech w-full rounded-lg border border-[#2B3546] bg-[#070C15] p-2.5 text-xs text-[#EAE4D7] outline-none focus:border-[#3CC7B5]" />
        </div>
      )}

      {ticketId === 't3' && (
        <div className="panel-card space-y-3 border-[#A855F7]/40 bg-[#0A111D] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-bold uppercase text-[#C084FC]">
              <Play size={13} /> train_api.py — Patch Exploding Gradients
            </span>
            <button type="button" onClick={() => { setSim((s) => ({ ...s, t3: { ...s.t3, pythonCode: `def train_step(model, optimizer, batch_x, batch_y, criterion):\n    optimizer.zero_grad()  # Reset gradients every step!\n    preds = model(batch_x)\n    loss = criterion(preds, batch_y)\n    loss.backward()\n    optimizer.step()\n    return float(loss.item())\n` } })); audioEngine.play('click'); }} className="min-h-[30px] rounded border border-[#2B3546] bg-[#121C2E] px-2.5 font-mono-tech text-[10px] text-[#00E5FF]">
              Insert Fix Line
            </button>
          </div>
          <textarea value={sim.t3.pythonCode} onChange={(e) => setSim((s) => ({ ...s, t3: { ...s.t3, pythonCode: e.target.value } }))} rows={7} spellCheck={false} className="font-mono-tech w-full rounded-lg border border-[#2B3546] bg-[#070C15] p-2.5 text-xs text-[#EAE4D7] outline-none focus:border-[#A855F7]" />
        </div>
      )}

      <VirtualTerminal title={`IT Workstation Shell · Ticket ${ticketId.toUpperCase()}`} promptLabel="faisal@workstation:~$" lines={cliLines} chips={TICKET_CHIPS[ticketId]} onRunCommand={handleRunCommand} testId="it-sim-terminal" />
    </div>
  );

  return (
    <PracticalSimShell
      testId="arcade-it-specialist-sim"
      accentColor="#F2A65A"
      score={score}
      tickets={[
        { id: 't1', label: '1. Cable & IP', passed: r1.passed },
        { id: 't2', label: '2. GPU & VRAM', passed: r2.passed },
        { id: 't3', label: '3. Logs & Fix', passed: r3.passed },
      ]}
      activeTicketId={ticketId}
      onSelectTicket={(id) => setTicketId(id as 't1' | 't2' | 't3')}
      problemTitle={activeMeta.title}
      whyThisMatters={activeMeta.why}
      checks={activeMeta.checks}
      hints={activeMeta.hints}
      gameWorldSlot={gameWorldSlot}
      workbenchSlot={workbenchSlot}
      onReset={handleReset}
      onFinish={handleFinish}
      onOpenToolkit={onOpenToolkit}
      celebration={celebration}
      onDismissCelebration={() => setCelebration(null)}
      onNextFloor={onNextFloor}
      focusWorkbenchTick={focusTick}
    />
  );
};
