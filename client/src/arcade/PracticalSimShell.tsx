import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  Circle,
  Lightbulb,
  RotateCcw,
  Trophy,
  Wrench,
} from 'lucide-react';
import { MissionLevelUpModal, type LevelUpCelebration } from './MissionLevelUpModal';

export interface SimTicketTab {
  id: string;
  label: string;
  passed: boolean;
}

interface PracticalSimShellProps {
  testId: string;
  accentColor: string;
  score: number;
  tickets: SimTicketTab[];
  activeTicketId: string;
  onSelectTicket: (id: string) => void;
  problemTitle: string;
  whyThisMatters: string;
  checks: { id: string; label: string; passed: boolean; detail: string }[];
  hints: [string, string, string];
  gameWorldSlot: React.ReactNode;
  workbenchSlot: React.ReactNode;
  onReset: () => void;
  onFinish: () => void;
  onOpenToolkit?: () => void;
  celebration?: LevelUpCelebration | null;
  onDismissCelebration?: () => void;
  onNextFloor?: () => void;
  /** Increment to jump mobile view straight to Practical Workbench after walking/interacting */
  focusWorkbenchTick?: number;
}

function renderInlineCode(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) =>
    part.startsWith('`') && part.endsWith('`') ? (
      <code key={idx} className="rounded bg-[#111C2E] px-1 py-0.5 font-mono-tech text-[10px] text-[#7DD3FC]">
        {part.slice(1, -1)}
      </code>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
}

export const PracticalSimShell: React.FC<PracticalSimShellProps> = ({
  testId,
  accentColor,
  score,
  tickets,
  activeTicketId,
  onSelectTicket,
  problemTitle,
  whyThisMatters,
  checks,
  hints,
  gameWorldSlot,
  workbenchSlot,
  onReset,
  onFinish,
  onOpenToolkit,
  celebration,
  onDismissCelebration,
  onNextFloor,
  focusWorkbenchTick = 0,
}) => {
  const [mobileTab, setMobileTab] = useState<'guide' | 'workbench'>('workbench');
  const [hintTier, setHintTier] = useState<number>(0);

  useEffect(() => {
    if (focusWorkbenchTick > 0) setMobileTab('workbench');
  }, [focusWorkbenchTick]);

  const passedCount = tickets.filter((t) => t.passed).length;

  return (
    <div data-testid={testId} className="space-y-3">
      {/* FULL-WIDTH PLAYABLE 2D ISOMETRIC GAME FLOOR */}
      {gameWorldSlot}

      {/* Mission Bar: Tickets + Score + Actions */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-[#0D1626] px-3 py-2"
        style={{ borderColor: `${accentColor}55` }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {tickets.map((t) => {
            const active = t.id === activeTicketId;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`sim-ticket-${t.id}`}
                onClick={() => {
                  onSelectTicket(t.id);
                  setHintTier(0);
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 font-mono-tech text-[11px] font-bold transition ${
                  active
                    ? 'bg-[#17243A] text-white'
                    : 'border-[#2B3546] bg-[#0A111D] text-[#9AA3B2] hover:text-[#EAE4D7]'
                }`}
                style={{ borderColor: active ? accentColor : t.passed ? '#3CC7B5' : '#2B3546' }}
              >
                {t.passed ? (
                  <CheckCircle2 size={13} className="text-[#3CC7B5]" />
                ) : (
                  <Circle size={12} className="text-[#6B7688]" />
                )}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
          <span className="font-bold" style={{ color: accentColor }}>
            SCORE: {score}
          </span>
          <span className="text-[#3CC7B5]">
            {passedCount}/{tickets.length} SOLVED
          </span>
          {onOpenToolkit && (
            <button
              type="button"
              onClick={onOpenToolkit}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-2.5 text-[11px] text-[#00E5FF] hover:bg-[#00E5FF]/20"
            >
              <Calculator size={12} /> Toolkit
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#2B3546] bg-[#10141B] px-2.5 text-[11px] text-[#EAE4D7]"
          >
            <RotateCcw size={12} /> Reset
          </button>
          <button
            type="button"
            data-testid="sim-finish-btn"
            onClick={onFinish}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#3CC7B5] px-3 text-[11px] font-bold text-[#0A111D] hover:bg-[#52d6c5]"
          >
            <Trophy size={12} /> Finish &amp; Save
          </button>
        </div>
      </div>

      {/* Mobile 2-tab switcher (<1024px) */}
      <div className="grid grid-cols-2 gap-1.5 lg:hidden">
        <button
          type="button"
          data-testid="sim-tab-guide"
          onClick={() => setMobileTab('guide')}
          className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-bold ${
            mobileTab === 'guide'
              ? 'border-[#F2A65A] bg-[#F2A65A]/20 text-[#F2A65A]'
              : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2]'
          }`}
        >
          <BookOpen size={14} /> 1. Mission Guide
        </button>
        <button
          type="button"
          data-testid="sim-tab-workbench"
          onClick={() => setMobileTab('workbench')}
          className={`touch-btn inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-bold ${
            mobileTab === 'workbench'
              ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
              : 'border-[#2B3546] bg-[#0D1626] text-[#9AA3B2]'
          }`}
        >
          <Wrench size={14} /> 2. Practical Lab
        </button>
      </div>

      {/* Active Mission Guide + Practical Workbench */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className={`space-y-3 lg:col-span-5 ${mobileTab === 'guide' ? 'block' : 'hidden lg:block'}`}>
          <div
            data-testid="sim-instruction-guide"
            className="panel-card space-y-2.5 border-[#2B3546] bg-[#0A1322] p-3.5"
          >
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase tracking-wider" style={{ color: accentColor }}>
                Active Mission Guide
              </div>
              <h3 className="mt-0.5 text-sm font-bold text-[#EAE4D7]">{problemTitle}</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#B8C1D1]">{renderInlineCode(whyThisMatters)}</p>
            </div>

            <div className="space-y-1.5">
              {checks.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                    c.passed
                      ? 'border-[#3CC7B5]/45 bg-[#3CC7B5]/10 text-[#D1FAF5]'
                      : 'border-[#1E293B] bg-[#0D1626] text-[#EAE4D7]'
                  }`}
                >
                  {c.passed ? (
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#3CC7B5]" />
                  ) : (
                    <Circle size={13} className="mt-0.5 shrink-0 text-[#6B7688]" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{renderInlineCode(c.label)}</div>
                    <div className="mt-0.5 text-[10.5px] text-[#9AA3B2]">{renderInlineCode(c.detail)}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#F2A65A]/35 bg-[#121926] p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] font-bold uppercase text-[#F2A65A]">
                  <Lightbulb size={12} /> NEXUS-01 Hint ({hintTier}/3)
                </span>
                <div className="flex gap-1">
                  {[1, 2, 3].map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setHintTier(tier)}
                      className={`min-h-[26px] rounded px-2 font-mono-tech text-[10px] font-bold ${
                        hintTier >= tier
                          ? 'bg-[#F2A65A] text-[#0A111D]'
                          : 'border border-[#2B3546] bg-[#0A111D] text-[#9AA3B2]'
                      }`}
                    >
                      {tier === 1 ? 'Where' : tier === 2 ? 'Why' : 'Fix'}
                    </button>
                  ))}
                </div>
              </div>
              {hintTier > 0 && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#FEF3C7]">
                  {renderInlineCode(hints[hintTier - 1])}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className={`space-y-3 lg:col-span-7 ${mobileTab === 'workbench' ? 'block' : 'hidden lg:block'}`}>
          {workbenchSlot}
        </div>
      </div>

      {celebration && onDismissCelebration && (
        <MissionLevelUpModal
          celebration={celebration}
          onContinue={onDismissCelebration}
          onNextFloor={onNextFloor}
        />
      )}
    </div>
  );
};
