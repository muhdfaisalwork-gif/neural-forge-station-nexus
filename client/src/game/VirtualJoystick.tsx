import React, { useCallback, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface VirtualJoystickProps {
  onMove: (vec: { x: number; y: number }) => void;
  onInteract: () => void;
  interactLabel?: string;
  interactActive?: boolean;
}

/**
 * Touch-friendly floating virtual thumbstick + ≥48px Interact button.
 * Works cleanly on iOS Safari, Android Chrome, tablets, and mouse testing.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onMove,
  onInteract,
  interactLabel = 'OPEN',
  interactActive = false,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxRadius = 32;

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const rect = baseRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      setKnob({ x: dx, y: dy });
      const nx = Math.abs(dx) < 5 ? 0 : dx / maxRadius;
      const ny = Math.abs(dy) < 5 ? 0 : dy / maxRadius;
      onMove({ x: nx, y: ny });
    },
    [onMove],
  );

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  }, [onMove]);

  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-end justify-between lg:hidden">
      {/* Thumbstick */}
      <div
        ref={baseRef}
        data-testid="virtual-joystick"
        role="application"
        aria-label="Virtual movement joystick"
        onPointerDown={(e) => {
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative flex h-24 w-24 touch-none select-none items-center justify-center rounded-full border-2 border-[#00E5FF]/50 bg-[#0A111D]/75 shadow-lg backdrop-blur-sm"
      >
        <div className="h-12 w-12 rounded-full border border-[#00E5FF]/30" />
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="absolute h-10 w-10 rounded-full border-2 border-[#00E5FF] bg-[#00E5FF]/35 shadow-[0_0_12px_rgba(0,229,255,0.55)]"
        />
      </div>

      {/* Interact Button */}
      <button
        type="button"
        data-testid="mobile-interact-btn"
        onClick={onInteract}
        className={`pointer-events-auto flex h-14 min-w-[78px] touch-manipulation items-center justify-center gap-1.5 rounded-full border-2 px-4 font-mono-tech text-xs font-bold shadow-lg transition active:scale-95 ${
          interactActive
            ? 'border-[#F2A65A] bg-[#F2A65A] text-[#0A111D] shadow-[0_0_18px_rgba(242,166,90,0.6)]'
            : 'border-[#00E5FF]/50 bg-[#0A111D]/80 text-[#00E5FF]'
        }`}
      >
        <Sparkles size={15} />
        <span>{interactLabel}</span>
      </button>
    </div>
  );
};
