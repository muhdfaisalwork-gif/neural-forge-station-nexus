import React, { useState } from 'react';
import { ArrowLeft, Cable, CheckCircle2, Cpu, Gamepad2, Play, Power } from 'lucide-react';
import { audioEngine } from '@client/audio/audioEngine';
import type { MissionId } from '@shared/types';

interface PlugFirstHardwareLabProps {
  onBack: () => void;
  onStartArcade: () => void;
  onOpenMission: (missionId: MissionId) => void;
}

/**
 * Plug-First, Code-Second Onboarding Lab:
 * Beginners physically patch an RJ45 cable, seat a 16 GB GPU card,
 * and flip the Hardware Kill Switch before opening any terminal.
 */
export const PlugFirstHardwareLab: React.FC<PlugFirstHardwareLabProps> = ({
  onBack,
  onStartArcade,
  onOpenMission,
}) => {
  const [rj45Patched, setRj45Patched] = useState(false);
  const [gpuSeated, setGpuSeated] = useState(false);
  const [killSafe, setKillSafe] = useState(false);

  const allReady = rj45Patched && gpuSeated && killSafe;

  return (
    <div data-testid="plug-first-lab" className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
      >
        <ArrowLeft size={14} /> Back to World Map
      </button>

      <div className="panel-card border-[#00E5FF]/40 bg-[#0A111D] p-5">
        <div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[#3CC7B5]">
          Tier 1 Onboarding · Plug-First, Code-Second
        </div>
        <h1 className="mt-1 text-2xl font-bold text-[#EAE4D7]">Station Nexus Hardware Rack Patching</h1>
        <p className="mt-1 text-xs leading-relaxed text-[#9AA3B2]">
          No terminals yet! Click each hardware module below to physically bring your AI workstation online safely.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Step 1: RJ45 Cable */}
          <button
            type="button"
            data-testid="plug-rj45-btn"
            onClick={() => {
              audioEngine.play('interact');
              setRj45Patched(true);
            }}
            className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${
              rj45Patched ? 'border-[#3CC7B5] bg-[#3CC7B5]/12' : 'border-[#2B3546] bg-[#0D1626] hover:border-[#F2A65A]'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <Cable size={22} className={rj45Patched ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'} />
              <span className={`font-mono-tech text-[10px] font-bold ${rj45Patched ? 'text-[#3CC7B5]' : 'text-[#9AA3B2]'}`}>
                {rj45Patched ? 'LED GREEN' : 'UNPATCHED'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#EAE4D7]">1. Patch RJ45 Ethernet</div>
            <p className="text-xs text-[#9AA3B2]">
              Connect Switch Port <code>VLAN-10</code> to Server NIC <code>eth0</code> so local LAN packets route safely.
            </p>
          </button>

          {/* Step 2: Seat GPU */}
          <button
            type="button"
            data-testid="plug-gpu-btn"
            onClick={() => {
              audioEngine.play('interact');
              setGpuSeated(true);
            }}
            className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${
              gpuSeated ? 'border-[#3CC7B5] bg-[#3CC7B5]/12' : 'border-[#2B3546] bg-[#0D1626] hover:border-[#00E5FF]'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <Cpu size={22} className={gpuSeated ? 'text-[#3CC7B5]' : 'text-[#00E5FF]'} />
              <span className={`font-mono-tech text-[10px] font-bold ${gpuSeated ? 'text-[#3CC7B5]' : 'text-[#9AA3B2]'}`}>
                {gpuSeated ? '16 GB READY' : 'EMPTY SLOT'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#EAE4D7]">2. Seat 16 GB GPU Card</div>
            <p className="text-xs text-[#9AA3B2]">
              Click to latch the accelerator into <code>PCIe x16 Slot 0</code> so local model weights fit in VRAM.
            </p>
          </button>

          {/* Step 3: Kill Switch */}
          <button
            type="button"
            data-testid="plug-killswitch-btn"
            onClick={() => {
              audioEngine.play('shield');
              setKillSafe(true);
            }}
            className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${
              killSafe ? 'border-[#3CC7B5] bg-[#3CC7B5]/12' : 'border-[#2B3546] bg-[#0D1626] hover:border-[#E85D4A]'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <Power size={22} className={killSafe ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'} />
              <span className={`font-mono-tech text-[10px] font-bold ${killSafe ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}`}>
                {killSafe ? 'ISOLATED' : 'LIVE BUS'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#EAE4D7]">3. Flip Hardware Kill Switch</div>
            <p className="text-xs text-[#9AA3B2]">
              Isolate the <code>Untrusted Agent Bus</code> out-of-band before running untrusted prompts or tools.
            </p>
          </button>
        </div>

        {allReady && (
          <div
            data-testid="plug-first-complete"
            className="panel-inset mt-5 flex flex-col justify-between gap-3 border-[#3CC7B5] bg-[#3CC7B5]/10 p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#3CC7B5]">
              <CheckCircle2 size={20} /> Rack Online! All hardware safety checks green.
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onStartArcade} className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#F2A65A] px-4 py-2 text-xs font-bold text-[#0A111D]">
                <Gamepad2 size={14} /> Play Super Architect Bros
              </button>
              <button type="button" onClick={() => onOpenMission('1.1')} className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#3CC7B5] px-4 py-2 text-xs font-bold text-[#0A111D]">
                <Play size={14} /> Start Mission 1.1
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
