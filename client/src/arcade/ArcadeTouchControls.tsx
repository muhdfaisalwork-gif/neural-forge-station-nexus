import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Snowflake } from 'lucide-react';

interface ArcadeTouchControlsProps {
  onLeftChange: (pressed: boolean) => void;
  onRightChange: (pressed: boolean) => void;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onAction?: () => void;
  actionLabel?: string;
  hideHorizontal?: boolean;
}

/**
 * Touch-friendly ≥48 px controls for mobile/tablet arcade cabinets (<1024px).
 */
export const ArcadeTouchControls: React.FC<ArcadeTouchControlsProps> = ({
  onLeftChange,
  onRightChange,
  onJumpStart,
  onJumpEnd,
  onAction,
  actionLabel = 'ACT',
  hideHorizontal = false,
}) => (
  <div
    data-testid="arcade-touch-controls"
    className="flex select-none items-center justify-between gap-3 pt-2 lg:hidden"
  >
    <div className="flex items-center gap-2">
      {!hideHorizontal && (
        <>
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={(e) => {
              e.preventDefault();
              onLeftChange(true);
            }}
            onPointerUp={() => onLeftChange(false)}
            onPointerLeave={() => onLeftChange(false)}
            onPointerCancel={() => onLeftChange(false)}
            className="flex h-12 w-12 touch-none items-center justify-center rounded-xl border-2 border-[#00E5FF]/55 bg-[#0A111D] text-[#00E5FF] active:scale-95 active:bg-[#00E5FF]/25"
          >
            <ArrowLeft size={20} />
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={(e) => {
              e.preventDefault();
              onRightChange(true);
            }}
            onPointerUp={() => onRightChange(false)}
            onPointerLeave={() => onRightChange(false)}
            onPointerCancel={() => onRightChange(false)}
            className="flex h-12 w-12 touch-none items-center justify-center rounded-xl border-2 border-[#00E5FF]/55 bg-[#0A111D] text-[#00E5FF] active:scale-95 active:bg-[#00E5FF]/25"
          >
            <ArrowRight size={20} />
          </button>
        </>
      )}
    </div>

    <div className="flex items-center gap-2">
      {onAction && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onAction();
          }}
          className="flex h-12 min-w-[68px] touch-none items-center justify-center gap-1 rounded-xl border-2 border-[#F2A65A]/70 bg-[#F2A65A]/20 px-3 font-mono-tech text-xs font-bold text-[#F2A65A] active:scale-95"
        >
          <Snowflake size={15} /> {actionLabel}
        </button>
      )}
      <button
        type="button"
        aria-label="Jump"
        onPointerDown={(e) => {
          e.preventDefault();
          onJumpStart();
        }}
        onPointerUp={onJumpEnd}
        onPointerLeave={onJumpEnd}
        onPointerCancel={onJumpEnd}
        className="flex h-12 min-w-[74px] touch-none items-center justify-center gap-1 rounded-xl border-2 border-[#3CC7B5]/80 bg-[#3CC7B5]/20 px-3 font-mono-tech text-xs font-bold text-[#3CC7B5] active:scale-95"
      >
        <ArrowUp size={16} /> JUMP
      </button>
    </div>
  </div>
);
