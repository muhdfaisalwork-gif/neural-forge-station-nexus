import React, { useState } from 'react';
import { ArrowLeft, Radio, Bot, Headphones, ArrowRight, Sparkles } from 'lucide-react';
import { COMMAND_HUB_BRIEFINGS, type DialogueChoice } from '@shared/rpgData';
import type { MissionId, WorldId } from '@shared/types';
import { audioEngine } from '@client/audio/audioEngine';

interface CommandHubModalProps {
  initialWorldId: WorldId;
  onBack: () => void;
  onLaunchMission: (missionId: MissionId) => void;
}

const TAG_STYLES: Record<DialogueChoice['tag'], string> = {
  ANALYSIS: 'border-[#00E5FF]/50 bg-[#00E5FF]/12 text-[#00E5FF]',
  DEFENSE: 'border-[#E85D4A]/50 bg-[#E85D4A]/12 text-[#F87171]',
  AUTOMATION: 'border-[#3CC7B5]/50 bg-[#3CC7B5]/12 text-[#3CC7B5]',
  INQUIRE: 'border-[#F2A65A]/50 bg-[#F2A65A]/12 text-[#F2A65A]',
};

/**
 * Lahore Command Hub — interactive RPG briefing room inspired by the reference cutscene:
 * Frank AI (System Guide), Shadow Voice Operator, Sultrix Agent-Bot, and 4 branching choices.
 */
export const CommandHubModal: React.FC<CommandHubModalProps> = ({
  initialWorldId,
  onBack,
  onLaunchMission,
}) => {
  const [selectedWorldId, setSelectedWorldId] = useState<WorldId>(initialWorldId);
  const [pickedChoice, setPickedChoice] = useState<DialogueChoice | null>(null);

  const briefing = COMMAND_HUB_BRIEFINGS[selectedWorldId];

  const handleSelectWorld = (wId: WorldId) => {
    audioEngine.play('click');
    setSelectedWorldId(wId);
    setPickedChoice(null);
  };

  const handlePick = (choice: DialogueChoice) => {
    audioEngine.play('interact');
    setPickedChoice(choice);
  };

  return (
    <div data-testid="command-hub-view" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
        >
          <ArrowLeft size={14} /> Back to World Map
        </button>

        <div className="flex flex-wrap gap-1">
          {([1, 2, 3, 4, 5, 6] as WorldId[]).map((wId) => (
            <button
              key={wId}
              type="button"
              data-testid={`hub-briefing-w${wId}`}
              onClick={() => handleSelectWorld(wId)}
              className={`min-h-[34px] rounded-md border px-2.5 font-mono-tech text-xs font-bold transition ${
                selectedWorldId === wId
                  ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                  : 'border-[#2B3546] bg-[#10141B] text-[#9AA3B2] hover:text-[#EAE4D7]'
              }`}
            >
              W{wId}
            </button>
          ))}
        </div>
      </div>

      {/* Main Command Bridge Stage */}
      <div className="panel-card overflow-hidden border-[#00E5FF]/40 bg-gradient-to-b from-[#0E192D] via-[#0A111D] to-[#0D1626]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3546] bg-[#0A111D]/80 px-5 py-3">
          <div>
            <div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[#00E5FF]">
              {briefing.locationLabel}
            </div>
            <h1 className="text-lg font-bold text-[#EAE4D7] sm:text-xl">{briefing.chapterTitle}</h1>
          </div>
          <span className="font-mono-tech rounded border border-[#F2A65A]/45 bg-[#F2A65A]/12 px-2.5 py-1 text-[11px] text-[#F2A65A]">
            Objective: {briefing.objectiveLabel}
          </span>
        </div>

        {/* NPC Crew Strip */}
        <div className="grid grid-cols-1 gap-3 border-b border-[#2B3546] p-4 sm:grid-cols-3">
          {/* Sultrix Agent-Bot */}
          <div className="panel-inset flex items-start gap-3 border-[#F2A65A]/30 p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#F2A65A]/50 bg-[#14213D] text-[#F2A65A]">
              <Bot size={20} />
            </div>
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[#F2A65A]">Sultrix Agent-Bot</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#9AA3B2]">{briefing.sultrixBotNote}</p>
            </div>
          </div>

          {/* Frank AI Hologram */}
          <div className="panel-inset flex items-start gap-3 border-[#00E5FF]/55 bg-[#00E5FF]/6 p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.4)]">
              <Radio size={20} />
            </div>
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[#00E5FF]">Frank AI · System Guide</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#EAE4D7]">Hologram uplink active — pick your response below.</p>
            </div>
          </div>

          {/* Shadow Voice Operator */}
          <div className="panel-inset flex items-start gap-3 border-[#A855F7]/30 p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#A855F7]/50 bg-[#14213D] text-[#C084FC]">
              <Headphones size={20} />
            </div>
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[#C084FC]">Shadow Voice Operator</div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#9AA3B2]">{briefing.shadowOperatorNote}</p>
            </div>
          </div>
        </div>

        {/* Active Dialogue + 4 RPG Choices */}
        <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="rounded-xl border border-[#00E5FF]/40 bg-[#0D1A30] p-4">
              <div className="mb-2 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF] shadow-[0_0_16px_rgba(0,229,255,0.45)]">
                  <Radio size={22} />
                </div>
                <div>
                  <div className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
                    {pickedChoice ? 'Frank AI [Response]' : 'Frank AI [System Guide]'}
                  </div>
                  <div className="text-xs text-[#9AA3B2]">
                    {pickedChoice ? `Selected: ${pickedChoice.tag} (${pickedChoice.statHint})` : 'Plain-English Mission Briefing'}
                  </div>
                </div>
              </div>
              <p
                data-testid="hub-dialogue-text"
                className="text-sm leading-relaxed text-[#EAE4D7]"
              >
                {pickedChoice ? pickedChoice.response : briefing.frankGreeting}
              </p>

              {pickedChoice && (
                <button
                  type="button"
                  data-testid="hub-launch-recommended-btn"
                  onClick={() => onLaunchMission(pickedChoice.recommendedMissionId)}
                  className="touch-btn mt-4 inline-flex items-center gap-2 rounded-lg bg-[#00E5FF] px-4 py-2.5 text-xs font-bold text-[#0A111D] hover:bg-[#5ceeff]"
                >
                  <Sparkles size={14} /> Launch Mission {pickedChoice.recommendedMissionId} <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 lg:col-span-6">
            {briefing.choices.map((ch, idx) => {
              const selected = pickedChoice?.id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-testid={`hub-choice-${idx + 1}`}
                  onClick={() => handlePick(ch)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#EAE4D7]'
                      : 'border-[#2B3546] bg-[#101929] text-[#EAE4D7] hover:border-[#F2A65A]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px]">
                      <span className={`rounded border px-1.5 py-0.5 font-bold ${TAG_STYLES[ch.tag]}`}>
                        [{idx + 1}] {ch.tag}
                      </span>
                      <span className="text-[#9AA3B2]">({ch.statHint})</span>
                    </div>
                    <div className="text-xs font-medium leading-snug">{ch.label}</div>
                  </div>
                  <ArrowRight size={14} className="shrink-0 text-[#9AA3B2]" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
