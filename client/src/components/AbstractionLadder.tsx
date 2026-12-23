import React from 'react';
import { Layers, Lock, CheckCircle2 } from 'lucide-react';
import { MISSION_LIST, getWorldMeta } from '@shared/missions';
import { useGameStore } from '@client/store/gameStore';

export const AbstractionLadder: React.FC = () => {
  const unlockedModules = useGameStore((s) => s.unlockedModules);
  const openMission = useGameStore((s) => s.openMission);
  const unlockedIds = new Set(unlockedModules.map((m) => m.missionId));

  return (
    <div className="space-y-4" data-testid="abstraction-ladder">
      <div className="panel-card p-5">
        <div className="flex items-center gap-2 text-[#F2A65A]">
          <Layers size={18} />
          <h1 className="text-lg font-bold text-[#EAE4D7]">Abstraction Ladder</h1>
        </div>
        <p className="mt-1 text-sm text-[#9AA3B2]">
          Every cleared engineering contract unlocks a verified black-box module in your station stack ({unlockedModules.length}/{MISSION_LIST.length} unlocked).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MISSION_LIST.map((m) => {
          const unlocked = unlockedIds.has(m.id);
          const world = getWorldMeta(m.worldId);
          return (
            <button
              key={m.id}
              onClick={() => openMission(m.id)}
              className={`panel-card flex flex-col items-start gap-2 p-4 text-left transition hover:border-[#F2A65A] ${
                unlocked ? 'border-[#3CC7B5]/45' : 'opacity-80'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="font-mono-tech text-xs font-bold" style={{ color: world.color }}>
                  {world.code} · {m.id}
                </span>
                {unlocked ? (
                  <CheckCircle2 size={16} className="text-[#3CC7B5]" />
                ) : (
                  <Lock size={15} className="text-[#6B7688]" />
                )}
              </div>
              <div className="text-sm font-bold text-[#EAE4D7]">{m.unlocksModule}</div>
              <div className="text-xs text-[#9AA3B2]">
                {unlocked ? `Verified component from ${m.title}.` : `Clear "${m.title}" to unlock this module.`}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
