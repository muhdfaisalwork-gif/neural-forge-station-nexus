import React, { useEffect, useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { MissionMeta } from '@shared/types';
import { LEARNING_CONTENT } from '@shared/learningContent';
import { api } from '@client/lib/api';
import { audioEngine } from '@client/audio/audioEngine';

interface HintTutorDrawerProps {
  mission: MissionMeta;
}

const TIER_LABELS = ['Layer Pinpoint', 'Socratic Nudge', 'Guided Patch'];

export const HintTutorDrawer: React.FC<HintTutorDrawerProps> = ({ mission }) => {
  const [open, setOpen] = useState(false);
  const [tier, setTier] = useState(0);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const guide = LEARNING_CONTENT[mission.id];

  // Press [H] anytime outside text inputs to toggle NEXUS-01 Signal Tracer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.closest('.cm-editor'))) return;
      if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const revealNext = () => {
    audioEngine.play('toggle');
    const next = Math.min(2, tier + 1);
    setTier(next);
    void api
      .logEvent({
        eventType: 'HINT_OPENED',
        missionId: mission.id,
        worldId: mission.worldId,
        competency: `mission:${mission.id}`,
        payload: { tier: next },
      })
      .catch(() => {});
  };

  const askQuick = async (q: string) => {
    audioEngine.play('click');
    if (q === 'Explain this simply') {
      setReply(`Simple version: ${guide.analogy}`);
      return;
    }
    if (q === 'Real-world example') {
      setReply(`In real AI engineering: ${guide.takeaway}`);
      return;
    }
    try {
      const res = await api.tutor({
        missionId: mission.id,
        question: q,
        hints: mission.hints,
        tier,
      });
      setReply(res.reply);
    } catch {
      setReply(`Offline Hint: ${mission.hints[tier]}`);
    }
  };

  const askTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    await askQuick(question.trim());
  };

  return (
    <div className="panel-card overflow-hidden">
      <button
        type="button"
        onClick={() => {
          audioEngine.play('click');
          setOpen((o) => !o);
        }}
        className="touch-btn flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-[#EAE4D7] hover:bg-[#1F2734]"
      >
        <span className="flex items-center gap-2">
          <HelpCircle size={16} className="text-[#F2A65A]" />
          NEXUS-01 Signal Tracer [H] (Tier {tier + 1}/3: {TIER_LABELS[tier]})
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {open && (
        <div className="space-y-3 border-t border-[#2B3546] p-4">
          {mission.hints.slice(0, tier + 1).map((h, i) => (
            <div key={i} className="panel-inset p-3 text-xs leading-relaxed text-[#EAE4D7]/90">
              <span className="font-mono-tech mr-2 font-bold text-[#F2A65A]">
                HINT {i + 1} ({TIER_LABELS[i]}):
              </span>
              {h}
            </div>
          ))}
          {tier < 2 && (
            <button
              type="button"
              onClick={revealNext}
              className="touch-btn rounded-lg border border-[#F2A65A]/45 bg-[#F2A65A]/10 px-3 py-2 text-xs font-medium text-[#F2A65A]"
            >
              Show Next Hint ({tier + 2}/3: {TIER_LABELS[tier + 1]})
            </button>
          )}

          {/* One-tap starter prompts so mobile learners don't have to type */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {['Explain this simply', 'Why did my run fail?', 'Real-world example'].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void askQuick(prompt)}
                className="min-h-[36px] rounded-full border border-[#2B3546] bg-[#10141B] px-3 text-[11px] font-medium text-[#3CC7B5] hover:border-[#3CC7B5]"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={askTutor} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Or type a question about this mission…"
              className="flex-1 rounded-lg border border-[#2B3546] bg-[#0B0E14] px-3 py-2.5 text-xs text-[#EAE4D7] outline-none focus:border-[#3CC7B5]"
            />
            <button
              type="submit"
              className="touch-btn inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3E4D66] bg-[#1F2734] px-3 py-2 text-xs font-medium text-[#EAE4D7] hover:border-[#3CC7B5]"
            >
              <Sparkles size={13} className="text-[#3CC7B5]" /> Ask Coach
            </button>
          </form>
          {reply && <div className="panel-inset border-[#3CC7B5]/40 p-3 text-xs leading-relaxed text-[#3CC7B5]">{reply}</div>}
        </div>
      )}
    </div>
  );
};
