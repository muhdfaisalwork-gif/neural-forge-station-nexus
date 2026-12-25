import React from 'react';
import { BookOpen, SlidersHorizontal, Smartphone, ArrowRight, X, Sparkles } from 'lucide-react';
import { useGameStore } from '@client/store/gameStore';

export const WelcomeGuideModal: React.FC = () => {
  const open = useGameStore((s) => s.showWelcomeGuide);
  const dismissWelcomeGuide = useGameStore((s) => s.dismissWelcomeGuide);

  if (!open) return null;

  const steps = [
    {
      num: '1',
      icon: BookOpen,
      color: '#F2A65A',
      title: 'Play as Faisal + NEXUS-01 Across 5 Boss Levels',
      desc: 'Move, shoot Neural Pulses, parry attacks with PROMPT_SHIELD.SH, collect XP orbs, and upgrade your gear in real 60 FPS combat.',
    },
    {
      num: '2',
      icon: SlidersHorizontal,
      color: '#3CC7B5',
      title: 'Break Boss Shields With Real Practicals',
      desc: 'When a Boss raises its shield, hack the terminal with real RJ45 patching, UFW rules, FastAPI async fixes, phishing headers, and MCP locks — zero MCQs.',
    },
    {
      num: '3',
      icon: Smartphone,
      color: '#5CA4EA',
      title: 'Play Anywhere on Home Wi-Fi',
      desc: 'Keep the server running on your PC, tap Phone/LAN, and scan the QR code to learn comfortably from your phone or tablet.',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Start Guide"
      data-testid="welcome-guide-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/88 p-4 backdrop-blur-sm"
      onClick={() => void dismissWelcomeGuide(false)}
    >
      <div
        className="panel-card w-full max-w-lg border-[#F2A65A]/45 p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#3CC7B5]">
              <Sparkles size={13} /> Welcome to Neural Forge
            </div>
            <h2 className="mt-1 text-xl font-bold text-[#EAE4D7] sm:text-2xl">
              Learn AI Engineering by Playing
            </h2>
          </div>
          <button
            onClick={() => void dismissWelcomeGuide(false)}
            aria-label="Close welcome guide"
            className="touch-btn inline-flex items-center justify-center rounded-lg text-[#9AA3B2] hover:bg-[#1F2734] hover:text-[#EAE4D7]"
          >
            <X size={20} />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#9AA3B2]">
          Follow 6 hands-on Worlds — from memory speed to multi-agent AI and security — at your own pace.
        </p>

        <div className="mt-4 space-y-2.5">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="panel-inset flex items-start gap-3 p-3.5">
                <div
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                  style={{ borderColor: `${s.color}66`, backgroundColor: `${s.color}18`, color: s.color }}
                >
                  <Icon size={18} />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#EAE4D7]">
                    <span className="font-mono-tech mr-1.5 text-xs" style={{ color: s.color }}>
                      {s.num}.
                    </span>
                    {s.title}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#9AA3B2]">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            data-testid="welcome-start-btn"
            onClick={() => void dismissWelcomeGuide(true)}
            className="touch-btn inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-4 py-3 text-sm font-bold text-[#10141B] transition hover:bg-[#f5b470]"
          >
            Play Level 1: Action RPG <ArrowRight size={16} />
          </button>
          <button
            type="button"
            data-testid="welcome-explore-btn"
            onClick={() => void dismissWelcomeGuide(false)}
            className="touch-btn inline-flex items-center justify-center rounded-lg border border-[#2B3546] bg-[#171D27] px-4 py-3 text-sm font-medium text-[#EAE4D7] hover:border-[#3E4D66]"
          >
            Explore Hub
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] text-[#6B7688]">
          Re-open anytime using <strong className="text-[#9AA3B2]">? Guide</strong> in the top bar. Toggle <strong className="text-[#9AA3B2]">Guided / Pro</strong> whenever you like.
        </p>
      </div>
    </div>
  );
};
