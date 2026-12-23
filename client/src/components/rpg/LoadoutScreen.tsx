import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cpu,
  Database,
  Shield,
  Zap,
  Brain,
  Network,
  KeyRound,
  Radar,
  Mic,
  Coins,
  Lock,
  CheckCircle2,
  Play,
} from 'lucide-react';
import {
  ARCHITECT_GEAR,
  ARTIFACT_INVENTORY,
  computeArchitectStats,
  type ArtifactItem,
  type ArtifactRarity,
} from '@shared/rpgData';
import type { MissionId, MissionProgress } from '@shared/types';
import { drawArchitect } from '@client/game/characterRig';
import { audioEngine } from '@client/audio/audioEngine';

interface LoadoutScreenProps {
  playerName: string;
  progress: Record<string, MissionProgress | undefined>;
  unlockedCount: number;
  equippedIds: string[];
  reducedMotion: boolean;
  onToggleEquip: (artifactId: string) => void;
  onBack: () => void;
  onOpenMission: (missionId: MissionId) => void;
}

const RARITY_STYLES: Record<ArtifactRarity, { border: string; badge: string; label: string }> = {
  rare: { border: 'border-[#3CC7B5]/60', badge: 'bg-[#3CC7B5]/18 text-[#3CC7B5]', label: 'RARE' },
  epic: { border: 'border-[#A855F7]/70', badge: 'bg-[#A855F7]/20 text-[#C084FC]', label: 'EPIC' },
  legendary: { border: 'border-[#F2A65A]/80', badge: 'bg-[#F2A65A]/20 text-[#F2A65A]', label: 'LEGENDARY' },
};

function renderArtifactIcon(iconKey: ArtifactItem['iconKey'], size = 20) {
  switch (iconKey) {
    case 'cpu':
      return <Cpu size={size} />;
    case 'database':
      return <Database size={size} />;
    case 'shield':
      return <Shield size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'brain':
      return <Brain size={size} />;
    case 'network':
      return <Network size={size} />;
    case 'key':
      return <KeyRound size={size} />;
    case 'radar':
      return <Radar size={size} />;
    case 'mic':
      return <Mic size={size} />;
    case 'coins':
      return <Coins size={size} />;
  }
}

export const LoadoutScreen: React.FC<LoadoutScreenProps> = ({
  playerName,
  progress,
  unlockedCount,
  equippedIds,
  reducedMotion,
  onToggleEquip,
  onBack,
  onOpenMission,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedId, setSelectedId] = useState<string>(ARTIFACT_INVENTORY[0].id);
  const stats = useMemo(() => computeArchitectStats(progress, unlockedCount), [progress, unlockedCount]);

  const unlockedSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of ARTIFACT_INVENTORY) {
      const st = progress[item.missionId]?.status;
      if (st === 'cleared' || st === 'mastered') s.add(item.id);
    }
    return s;
  }, [progress]);

  const selected = ARTIFACT_INVENTORY.find((a) => a.id === selectedId) ?? ARTIFACT_INVENTORY[0];
  const isSelectedUnlocked = unlockedSet.has(selected.id);
  const isSelectedEquipped = equippedIds.includes(selected.id);

  // Live animated character preview on left panel
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let start = performance.now();
    const render = (ts: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const t = reducedMotion ? 0 : (ts - start) / 1000;
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.52, 16, w * 0.5, h * 0.52, w * 0.6);
        bg.addColorStop(0, 'rgba(0,229,255,0.16)');
        bg.addColorStop(1, 'rgba(10,17,29,0)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Floor ring
        ctx.strokeStyle = 'rgba(0,229,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.87, 68, 16, 0, 0, Math.PI * 2);
        ctx.stroke();

        drawArchitect(ctx, {
          x: w * 0.5,
          y: h * 0.86,
          scale: 2.05,
          pose: 'hack',
          facing: 1,
          time: t,
          showDrone: true,
        });
      }
      if (!reducedMotion) rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  const equippedItems = ARTIFACT_INVENTORY.filter((a) => equippedIds.includes(a.id) || unlockedSet.has(a.id)).slice(0, 6);

  return (
    <div data-testid="loadout-view" className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-tech text-[10px] uppercase tracking-widest text-[#00E5FF]">
            Level {stats.level} {stats.title} · Credits: {stats.tokens} TOKENS · Active VRAM: {stats.vramMaxGb} GB
          </div>
          <h1 className="mt-0.5 text-xl font-bold text-[#EAE4D7] sm:text-2xl">
            System Loadout: {playerName}
          </h1>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
        >
          <ArrowLeft size={14} /> World Map
        </button>
      </div>

      {/* 3-Column Loadout Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Character Rig + Gear Callouts */}
        <div className="panel-card flex flex-col justify-between border-[#00E5FF]/35 bg-[#0A111D] p-4 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between font-mono-tech text-[11px]">
            <span className="font-bold uppercase text-[#00E5FF]">Active Rig</span>
            <span className="text-[#3CC7B5]">NEXUS-01 Online</span>
          </div>

          <div className="flex justify-center">
            <canvas ref={canvasRef} width={260} height={245} className="max-w-full rounded-lg border border-[#2B3546] bg-[#0B1424]" />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {ARCHITECT_GEAR.slice(0, 6).map((g) => (
              <div key={g.id} className={`panel-inset border p-2 ${RARITY_STYLES[g.rarity].border}`}>
                <div className="font-mono-tech text-[9px] font-bold uppercase text-[#9AA3B2]">{g.slotLabel}</div>
                <div className="text-[11px] font-bold leading-snug text-[#EAE4D7]">{g.name}</div>
                <div className="text-[10px] leading-snug text-[#3CC7B5]">{g.effect}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Center: Equipped System Artifacts */}
        <div className="panel-card space-y-2.5 border-[#2B3546] bg-[#0D1626] p-4 lg:col-span-4">
          <div className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#F2A65A]">
            Equipped System Artifacts ({equippedItems.length}/6)
          </div>
          {equippedItems.length === 0 ? (
            <div className="panel-inset p-4 text-xs text-[#9AA3B2]">
              Clear Mission 1.1 to unlock your first artifact module!
            </div>
          ) : (
            <div className="space-y-2">
              {equippedItems.map((item) => {
                const st = RARITY_STYLES[item.rarity];
                const unlocked = unlockedSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      audioEngine.play('click');
                      setSelectedId(item.id);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${st.border} ${
                      selectedId === item.id ? 'bg-[#17263D]' : 'bg-[#0A111D] hover:bg-[#131F33]'
                    }`}
                  >
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${st.badge}`}>
                      {renderArtifactIcon(item.iconKey, 18)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-[#EAE4D7]">{item.name}</span>
                        {unlocked && <CheckCircle2 size={12} className="shrink-0 text-[#3CC7B5]" />}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[#9AA3B2]">
                        {item.category} · {item.statBonus}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Inventory Storage Grid + Selected Inspector */}
        <div className="panel-card flex flex-col justify-between gap-4 border-[#2B3546] bg-[#0D1626] p-4 lg:col-span-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between font-mono-tech text-[11px]">
              <span className="font-bold uppercase tracking-wider text-[#00E5FF]">Inventory Storage</span>
              <span className="text-[#9AA3B2]">
                {unlockedSet.size}/{ARTIFACT_INVENTORY.length} Unlocked
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {ARTIFACT_INVENTORY.map((item) => {
                const unlocked = unlockedSet.has(item.id);
                const st = RARITY_STYLES[item.rarity];
                const isSel = item.id === selected.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`artifact-slot-${item.missionId}`}
                    onClick={() => {
                      audioEngine.play('click');
                      setSelectedId(item.id);
                    }}
                    title={`${item.name} (Mission ${item.missionId})`}
                    className={`relative flex aspect-square flex-col items-center justify-center rounded-lg border p-1 transition ${
                      isSel ? 'border-[#00E5FF] bg-[#00E5FF]/15 ring-1 ring-[#00E5FF]' : unlocked ? `${st.border} bg-[#0A111D]` : 'border-[#2B3546] bg-[#080D16] opacity-65'
                    }`}
                  >
                    <span className={unlocked ? st.badge.split(' ')[1] : 'text-[#6B7688]'}>
                      {unlocked ? renderArtifactIcon(item.iconKey, 18) : <Lock size={15} />}
                    </span>
                    <span className="mt-1 font-mono-tech text-[9px] text-[#9AA3B2]">{item.missionId}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Artifact Inspector */}
          <div data-testid="artifact-inspector" className={`panel-inset space-y-2.5 border p-3.5 ${RARITY_STYLES[selected.rarity].border}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold uppercase text-[#EAE4D7]">{selected.name}</span>
                  <span className={`font-mono-tech rounded px-1.5 py-0.5 text-[9px] font-bold ${RARITY_STYLES[selected.rarity].badge}`}>
                    {RARITY_STYLES[selected.rarity].label}
                  </span>
                </div>
                <div className="font-mono-tech text-[10px] text-[#9AA3B2]">
                  {selected.category} · Mission {selected.missionId} · {selected.vramGb} GB VRAM
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#EAE4D7]/90">{selected.plainEnglishEffect}</p>
            <div className="flex flex-wrap gap-2">
              {isSelectedUnlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.play('toggle');
                    onToggleEquip(selected.id);
                  }}
                  className="touch-btn rounded-lg bg-[#3CC7B5] px-3 py-1.5 text-xs font-bold text-[#0A111D]"
                >
                  {isSelectedEquipped ? 'Unequip Module' : 'Equip Module'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenMission(selected.missionId)}
                  className="touch-btn inline-flex items-center gap-1.5 rounded-lg bg-[#F2A65A] px-3 py-1.5 text-xs font-bold text-[#0A111D]"
                >
                  <Play size={13} /> Unlock via Mission {selected.missionId}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom status strip */}
      <div className="panel-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 font-mono-tech text-[11px] text-[#9AA3B2]">
        <span>System Integrity: <strong className="text-[#3CC7B5]">{stats.systemIntegrityPct}%</strong></span>
        <span>VRAM Load: <strong className="text-[#00E5FF]">{stats.vramUsedGb} / {stats.vramMaxGb} GB</strong></span>
        <span>Mastery: <strong className="text-[#F2A65A]">{stats.completionPct}% ({stats.clearedCount}/{stats.totalMissions})</strong></span>
      </div>
    </div>
  );
};
