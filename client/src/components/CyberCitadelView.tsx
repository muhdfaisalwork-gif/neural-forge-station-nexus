import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Gamepad2, Play, Shield, XCircle } from 'lucide-react';
import { CYBER_ACTS } from '@shared/arcadeData';
import type { ArcadeModeId, MissionId } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';

interface CyberCitadelViewProps {
  onBack: () => void;
  onLaunchArcade: (modeId: ArcadeModeId) => void;
  onOpenMission: (missionId: MissionId) => void;
}

/**
 * Clean-room World 4: Citadel of Cyber-Defense (4-Act Progression).
 * Bridges beginner cyber hygiene into OWASP LLM/ASI01–10 Agentic defense.
 */
export const CyberCitadelView: React.FC<CyberCitadelViewProps> = ({
  onBack,
  onLaunchArcade,
  onOpenMission,
}) => {
  const [activeActNum, setActiveActNum] = useState<1 | 2 | 3 | 4>(1);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const activeAct = CYBER_ACTS.find((a) => a.act === activeActNum) ?? CYBER_ACTS[0];

  const handleAnswer = (scenarioId: string, optionIdx: number, correctIndex: number) => {
    setAnswers((prev) => ({ ...prev, [scenarioId]: optionIdx }));
    audioEngine.play(optionIdx === correctIndex ? 'pass' : 'fail');
  };

  return (
    <div data-testid="cyber-citadel-view" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
        >
          <ArrowLeft size={14} /> Back to Hub
        </button>
        <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#E85D4A]">
          Clean-Room MIT · 4-Act Cybersecurity Progression
        </span>
      </div>

      <div className="panel-card border-[#E85D4A]/40 bg-gradient-to-r from-[#191524] via-[#0D1626] to-[#11192B] p-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#EAE4D7]">
          <Shield size={22} className="text-[#E85D4A]" /> World 4: Citadel of Cyber-Defense
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#9AA3B2]">
          Progress cleanly from beginner password &amp; passkey hygiene up to OWASP LLM/Agentic security — every act links to a playable Arcade cabinet and a hands-on code lab.
        </p>

        {/* 4-Act Map Selector */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {CYBER_ACTS.map((act) => {
            const solved = act.scenarios.filter((s) => answers[s.id] === s.correctIndex).length;
            const selected = act.act === activeActNum;
            return (
              <button
                key={act.act}
                type="button"
                data-testid={`cyber-act-${act.act}`}
                onClick={() => {
                  audioEngine.play('click');
                  setActiveActNum(act.act);
                }}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                  selected ? 'bg-[#17243A]' : 'bg-[#0A111D] hover:bg-[#111C2F]'
                }`}
                style={{ borderColor: selected ? act.color : '#2B3546' }}
              >
                <div className="flex w-full items-center justify-between font-mono-tech text-[10px]">
                  <span style={{ color: act.color }} className="font-bold uppercase">{act.tierLabel}</span>
                  <span className="text-[#3CC7B5]">{solved}/3</span>
                </div>
                <div className="text-xs font-bold text-[#EAE4D7]">{act.title}</div>
                <div className="text-[10px] text-[#9AA3B2]">Boss: {act.bossName}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Act Scenarios + CV Control */}
      <div className="panel-card space-y-4 bg-[#0A111D] p-5" style={{ borderColor: `${activeAct.color}66` }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-mono-tech text-[10px] font-bold uppercase" style={{ color: activeAct.color }}>
              {activeAct.tierLabel} Tier · Boss: {activeAct.bossName}
            </div>
            <h2 className="text-xl font-bold text-[#EAE4D7]">{activeAct.title}</h2>
            <p className="mt-1 text-xs text-[#9AA3B2]">{activeAct.subtitle}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeAct.topics.map((tp) => (
                <span key={tp} className="rounded border border-[#2B3546] bg-[#0D1626] px-2 py-0.5 font-mono-tech text-[10px] text-[#EAE4D7]">
                  {tp}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onLaunchArcade(activeAct.linkedArcadeId)}
              className="touch-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-[#0A111D]"
              style={{ backgroundColor: activeAct.color }}
            >
              <Gamepad2 size={14} /> Arcade Run
            </button>
            <button
              type="button"
              onClick={() => onOpenMission(activeAct.linkedMissionId)}
              className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#101929] px-3 py-2 text-xs font-bold text-[#00E5FF]"
            >
              <Play size={13} /> Lab {activeAct.linkedMissionId}
            </button>
          </div>
        </div>

        <div className="panel-inset border-l-2 p-3 text-xs text-[#EAE4D7]" style={{ borderLeftColor: activeAct.color }}>
          <strong className="mr-1.5 uppercase text-[#F2A65A]">CV Hardening Control:</strong>
          {activeAct.cvHardening}
        </div>

        <div className="space-y-3">
          {activeAct.scenarios.map((sc, idx) => {
            const picked = answers[sc.id];
            const hasPicked = picked !== undefined;
            const correct = picked === sc.correctIndex;
            return (
              <div key={sc.id} className="panel-inset space-y-2 p-3.5">
                <div className="text-xs font-bold text-[#EAE4D7]">
                  Scenario {idx + 1}: {sc.prompt}
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {sc.options.map((opt, oIdx) => {
                    const isPicked = picked === oIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleAnswer(sc.id, oIdx, sc.correctIndex)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                          isPicked
                            ? oIdx === sc.correctIndex
                              ? 'border-[#3CC7B5] bg-[#3CC7B5]/15 text-[#3CC7B5]'
                              : 'border-[#E85D4A] bg-[#E85D4A]/15 text-[#FCA5A5]'
                            : 'border-[#2B3546] bg-[#0A111D] text-[#EAE4D7] hover:border-[#00E5FF]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {hasPicked && (
                  <div className={`flex items-start gap-1.5 text-[11px] ${correct ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>
                    {correct ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
                    <span>{sc.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
