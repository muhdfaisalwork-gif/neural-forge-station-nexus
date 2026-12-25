import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  createInitialNetSimState,
  evaluateNetIncident1,
  evaluateNetIncident2,
  evaluateNetIncident3,
  runNetCliCommand,
  type CliCommandChip,
  type CliOutputLine,
  type NetSimState,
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

interface NetworkCyberSimProps {
  pacingMode: PacingMode;
  reducedMotion: boolean;
  stats: ArchitectStats;
  onOpenToolkit?: () => void;
  onCompletePractical: (payload: {
    taskId: string;
    modeId: 'network-cyber-sim';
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

const NET_CHIPS: Record<'n1' | 'n2' | 'n3', CliCommandChip[]> = {
  n1: [
    { cmd: 'nmap 10.20.0.0/24', help: 'Scan open ports to spot exposed services like Postgres 5432.' },
    { cmd: 'tail /var/log/auth.log', help: 'Read recent failed SSH logins to find the attacker IP.' },
    { cmd: 'ufw deny from 203.0.113.77', help: 'Block the brute-force botnet IP at the edge firewall.' },
    { cmd: 'ufw deny 5432/tcp', help: 'Close public access to PostgreSQL port 5432.' },
    { cmd: 'ufw allow 443/tcp', help: 'Ensure customer HTTPS web traffic stays open.' },
    { cmd: 'ufw status', help: 'Display active firewall rules.' },
  ],
  n2: [
    { cmd: 'tcpdump -i eth0', help: 'Capture live packets to verify if credentials leak in plaintext.' },
    { cmd: 'vlan set db 30', help: 'Move Postgres onto isolated VLAN 30 away from office Wi-Fi.' },
    { cmd: 'tls enable', help: 'Turn on TLS 1.3 + SRTP encryption so sniffers see ciphertext.' },
  ],
  n3: [
    { cmd: 'ss -tp', help: 'Show active outbound sockets from the AI Agent container.' },
    { cmd: 'egress deny 0.0.0.0/0', help: 'Block all default outbound traffic from the untrusted agent.' },
    { cmd: 'egress allow internal-rag:5432', help: 'Allow narrow least-privilege access to the RAG database.' },
  ],
};

export const NetworkCyberSim: React.FC<NetworkCyberSimProps> = ({
  reducedMotion,
  stats,
  onOpenToolkit,
  onCompletePractical,
  onNextFloor,
  onFinishRun,
}) => {
  const [incidentId, setIncidentId] = useState<'n1' | 'n2' | 'n3'>('n1');
  const [sim, setSim] = useState<NetSimState>(() => createInitialNetSimState());
  const [cliLines, setCliLines] = useState<CliOutputLine[]>([
    { kind: 'warn', text: '[ALERT] 4,182 failed SSH logins detected! Inspect logs with tail /var/log/auth.log.' },
  ]);
  const [celebration, setCelebration] = useState<LevelUpCelebration | null>(null);
  const [justSolvedId, setJustSolvedId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const celebratedRef = useRef<Set<string>>(new Set());
  const startRef = useRef(performance.now());

  const r1 = useMemo(() => evaluateNetIncident1(sim), [sim]);
  const r2 = useMemo(() => evaluateNetIncident2(sim), [sim]);
  const r3 = useMemo(() => evaluateNetIncident3(sim), [sim]);
  const solvedCount = (r1.passed ? 1 : 0) + (r2.passed ? 1 : 0) + (r3.passed ? 1 : 0);
  const score =
    (r1.passed ? 1000 : r1.attackBlockedPct * 5) +
    (r2.passed ? 1000 : (sim.tlsEnabled ? 300 : 0) + (sim.dbVlan === 30 ? 300 : 0)) +
    (r3.passed ? 1100 : (sim.egressDenyAll ? 300 : 0) + (sim.sandboxMode === 'quickjs-wasm' ? 300 : 0));

  useEffect(() => {
    const items = [
      { id: 'net-1', stId: 'n1', passed: r1.passed, title: 'Incident 1: UFW Brute-Force Defense', badge: 'Edge Firewall Guard', xp: 520, tkn: 180, takeaway: 'Inspect auth.log to catch attackers, block their IP, hide database ports (5432), and keep HTTPS 443 open.' },
      { id: 'net-2', stId: 'n2', passed: r2.passed, title: 'Incident 2: VLAN 30 & TLS 1.3', badge: 'Crypto Segmenter', xp: 560, tkn: 200, takeaway: 'Never share sensitive databases on flat Wi-Fi VLANs; encrypt wire traffic with TLS 1.3 + SRTP.' },
      { id: 'net-3', stId: 'n3', passed: r3.passed, title: 'Incident 3: AI Agent Egress Lock', badge: 'Zero-Trust Enforcer', xp: 620, tkn: 240, takeaway: 'Default-deny agent outbound egress and isolate untrusted expressions in QuickJS-WASM.' },
    ];
    for (const it of items) {
      if (it.passed && !celebratedRef.current.has(it.id)) {
        celebratedRef.current.add(it.id);
        setJustSolvedId(it.stId);
        void onCompletePractical({ taskId: it.id, modeId: 'network-cyber-sim', xpEarned: it.xp, tokensEarned: it.tkn, rewardBadge: it.badge }).then((res) => {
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
            nextFloorLabel: 'Floor 3: SysAdmin NOC',
          });
        });
        break;
      }
    }
  }, [onCompletePractical, r1.passed, r2.passed, r3.passed]);

  const runCmd = useCallback(
    (raw: string) => {
      const { nextState, lines } = runNetCliCommand(raw, sim);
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
      { id: 'n1', label: '1. Edge UFW', sublabel: 'Brute-Force Shield', gx: 3.1, gy: 1.9, icon: 'firewall', passed: r1.passed, threatId: 'prompt-injection-wyrm', alertText: `UFW ${r1.attackBlockedPct}%`, fixedText: 'BLOCK 100%', xpReward: 520 },
      { id: 'n2', label: '2. VLAN & TLS', sublabel: 'DB Segmentation', gx: 5.5, gy: 2.3, icon: 'vlan', passed: r2.passed, threatId: 'indirect-poisoning-parasite', alertText: `VLAN ${sim.dbVlan}`, fixedText: 'TLS + V30', xpReward: 560 },
      { id: 'n3', label: '3. Agent Node', sublabel: 'Egress & WASM', gx: 4.4, gy: 4.3, icon: 'agent', passed: r3.passed, threatId: 'rogue-agent-loop', alertText: 'EXFIL LIVE', fixedText: 'WASM LOCK', xpReward: 620 },
    ],
    [r1.attackBlockedPct, r1.passed, r2.passed, r3.passed, sim.dbVlan],
  );

  const handleReset = () => {
    setSim(createInitialNetSimState());
    celebratedRef.current.clear();
    setJustSolvedId(null);
    setCelebration(null);
    setCliLines([{ kind: 'warn', text: '[RESET] Firewall wiped. Run `tail /var/log/auth.log` to start Incident 1.' }]);
    startRef.current = performance.now();
  };

  const handleFinish = () => {
    const concepts: LearnedConceptItem[] = [
      { id: 'net-1', title: 'UFW Firewall & Brute-Force Mitigation', note: 'Block offending IPs (`ufw deny from ...`), close DB ports publicly, and keep HTTPS 443 open.', status: r1.passed ? 'correct' : sim.ufwRules.length > 0 ? 'review' : 'seen' },
      { id: 'net-2', title: 'VLAN 30 Segmentation & TLS 1.3', note: 'Separate sensitive databases onto private VLANs and encrypt wire traffic against MITM sniffers.', status: r2.passed ? 'correct' : sim.ranTcpdump ? 'review' : 'seen' },
      { id: 'net-3', title: 'Least-Privilege Egress & WASM Isolation', note: 'Default-deny agent outbound egress and execute dynamic expressions inside QuickJS-WASM.', status: r3.passed ? 'correct' : sim.egressDenyAll ? 'review' : 'seen' },
    ];
    audioEngine.play('victory');
    onFinishRun({ score: Math.max(100, score), comboMax: Math.max(1, solvedCount + 1), durationSec: Math.max(3, Math.round((performance.now() - startRef.current) / 1000)), learnedConcepts: concepts });
  };

  const meta =
    incidentId === 'n1'
      ? {
          title: 'Incident 1: SSH Brute-Force & Exposed Postgres',
          why: 'Red attack traffic is flooding the gateway and probing port 5432. Find the attacker IP in `auth.log`, then block it and close 5432 with UFW.',
          checks: r1.checks,
          hints: [
            'Logs: Run `tail /var/log/auth.log` in the terminal to reveal the attacking IP.',
            'Databases (5432) should never be exposed to the open internet.',
            'Run: `ufw deny from 203.0.113.77`, `ufw deny 5432/tcp`, and `ufw allow 443/tcp`.',
          ] as [string, string, string],
        }
      : incidentId === 'n2'
        ? {
            title: 'Incident 2: Plaintext MITM Sniffer & Flat Network',
            why: 'An attacker on Wi-Fi can sniff plaintext logins and reach Postgres on VLAN 10. Run `tcpdump`, isolate DB to VLAN 30, and enable TLS 1.3.',
            checks: r2.checks,
            hints: [
              'Sniff first: Tap `tcpdump -i eth0` to see plaintext credentials leaking.',
              'Segmenting DB to VLAN 30 stops lateral movement from compromised laptops.',
              'Run `vlan set db 30` and `tls enable`, then re-run `tcpdump -i eth0` to confirm encryption!',
            ] as [string, string, string],
          }
        : {
            title: 'Incident 3: Rogue AI Agent Egress Exfiltration',
            why: 'A prompt-injected AI Agent is posting `.env` secrets to `198.51.100.99:443`. Enforce default-deny egress and switch runtime to `quickjs-wasm`.',
            checks: r3.checks,
            hints: [
              'Inspect sockets: Run `ss -tp` to observe the suspicious outbound connection.',
              'Allow ONLY `internal-rag:5432` so legitimate work continues.',
              'Run `egress deny 0.0.0.0/0`, `egress allow internal-rag:5432`, and click Switch to quickjs-wasm.',
            ] as [string, string, string],
          };

  const gameWorldSlot = (
    <OfficeFloorGameCanvas
      floorLabel="FLOOR 2 · NETWORK & CYBER SOC"
      accentColor="#00E5FF"
      reducedMotion={reducedMotion}
      stations={stations}
      activeStationId={incidentId}
      npcGreeting="SOC Alert! Walk Faisal between the Edge Firewall, VLAN Switch, and AI Agent Node to stop the live intrusion and unlock Floor 3!"
      statusTelemetry={`UFW ${r1.attackBlockedPct}% · ${sim.tlsEnabled ? 'TLS 1.3' : 'HTTP'} · VLAN ${sim.dbVlan}`}
      nextFloorLabel="Floor 3: SysAdmin NOC"
      stats={stats}
      justSolvedStationId={justSolvedId}
      onSelectStation={(id, fromInteract) => {
        setIncidentId(id as 'n1' | 'n2' | 'n3');
        if (fromInteract) setFocusTick((n) => n + 1);
      }}
      onNextFloor={onNextFloor}
    />
  );

  const workbenchSlot = (
    <div className="space-y-3">
      <div className="panel-card flex flex-wrap items-center justify-between gap-2 border-[#00E5FF]/35 bg-[#0A111D] p-3">
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10.5px]">
          <span className="inline-flex items-center gap-1 rounded bg-[#121C2E] px-2 py-1 text-[#3CC7B5]"><ShieldCheck size={12} /> Blocked: {r1.attackBlockedPct}%</span>
          <span className="inline-flex items-center gap-1 rounded bg-[#121C2E] px-2 py-1 text-[#00E5FF]"><Lock size={12} /> {sim.tlsEnabled ? 'TLS 1.3 ON' : 'PLAINTEXT'}</span>
          <span className="inline-flex items-center gap-1 rounded bg-[#121C2E] px-2 py-1 text-[#F2A65A]"><ShieldAlert size={12} /> DB VLAN {sim.dbVlan}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {incidentId === 'n2' && (
            <>
              <button type="button" onClick={() => runCmd('vlan set db 30')} className="min-h-[30px] rounded border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-2.5 font-mono-tech text-[10px] font-bold text-[#00E5FF]">Move DB → VLAN 30</button>
              <button type="button" onClick={() => runCmd('tls enable')} className="min-h-[30px] rounded border border-[#3CC7B5]/50 bg-[#3CC7B5]/15 px-2.5 font-mono-tech text-[10px] font-bold text-[#3CC7B5]">Enable TLS 1.3</button>
            </>
          )}
          {incidentId === 'n3' && (
            <button type="button" onClick={() => { audioEngine.play('shield'); setSim((s) => ({ ...s, sandboxMode: 'quickjs-wasm' })); setCliLines((p) => [...p.slice(-26), { kind: 'ok', text: '[SANDBOX] Switched untrusted runner to capability-isolated quickjs-wasm.' }]); }} className={`min-h-[30px] rounded px-2.5 font-mono-tech text-[10px] font-bold ${sim.sandboxMode === 'quickjs-wasm' ? 'border border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#3CC7B5]' : 'bg-[#E85D4A] text-white'}`}>
              {sim.sandboxMode === 'quickjs-wasm' ? '✓ Runtime: quickjs-wasm' : 'Switch to quickjs-wasm'}
            </button>
          )}
        </div>
      </div>

      <VirtualTerminal title={`Edge Firewall & SOC Shell · Incident ${incidentId.toUpperCase()}`} promptLabel="secops@gateway:~$" lines={cliLines} chips={NET_CHIPS[incidentId]} onRunCommand={runCmd} testId="net-sim-terminal" />
    </div>
  );

  return (
    <PracticalSimShell
      testId="arcade-network-cyber-sim"
      accentColor="#00E5FF"
      score={score}
      tickets={[
        { id: 'n1', label: '1. UFW Attack', passed: r1.passed },
        { id: 'n2', label: '2. VLAN & TLS', passed: r2.passed },
        { id: 'n3', label: '3. Agent Egress', passed: r3.passed },
      ]}
      activeTicketId={incidentId}
      onSelectTicket={(id) => setIncidentId(id as 'n1' | 'n2' | 'n3')}
      problemTitle={meta.title}
      whyThisMatters={meta.why}
      checks={meta.checks}
      hints={meta.hints}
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
