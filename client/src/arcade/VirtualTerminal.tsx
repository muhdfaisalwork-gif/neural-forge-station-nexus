import React, { useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Terminal } from 'lucide-react';
import type { CliCommandChip, CliOutputLine } from '@shared/practicalSimEngine';

interface VirtualTerminalProps {
  title?: string;
  promptLabel?: string;
  lines: CliOutputLine[];
  chips: CliCommandChip[];
  onRunCommand: (cmd: string) => void;
  testId?: string;
}

const LINE_COLORS: Record<CliOutputLine['kind'], string> = {
  cmd: 'text-[#F2A65A] font-semibold',
  ok: 'text-[#3CC7B5]',
  err: 'text-[#FCA5A5]',
  warn: 'text-[#FCD34D]',
  info: 'text-[#C8D1DF]',
  note: 'text-[#7DD3FC] italic',
};

export const VirtualTerminal: React.FC<VirtualTerminalProps> = ({
  title = 'Interactive Lab Terminal (Offline Safe Sandbox)',
  promptLabel = 'faisal@nexus-lab:~$',
  lines,
  chips,
  onRunCommand,
  testId = 'virtual-terminal',
}) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [hoveredHelp, setHoveredHelp] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [lines.length]);

  const submit = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    setHistory((h) => [cmd, ...h.slice(0, 29)]);
    setHistIdx(-1);
    setInput('');
    onRunCommand(cmd);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const next = Math.min(history.length - 1, histIdx + 1);
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = histIdx - 1;
      if (next < 0) {
        setHistIdx(-1);
        setInput('');
      } else {
        setHistIdx(next);
        setInput(history[next]);
      }
    }
  };

  return (
    <div data-testid={testId} className="overflow-hidden rounded-xl border border-[#2B3546] bg-[#070C15]">
      {/* Terminal header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#1E293B] bg-[#0D1524] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 font-mono-tech text-[10.5px] font-bold text-[#00E5FF]">
          <Terminal size={13} className="shrink-0" />
          <span className="truncate">{title}</span>
        </div>
        <span className="hidden shrink-0 font-mono-tech text-[9.5px] text-[#6B7688] sm:inline">
          type `help` or tap chip
        </span>
      </div>

      {/* Output buffer */}
      <div className="max-h-48 min-h-[120px] space-y-1 overflow-y-auto px-3 py-2.5 font-mono-tech text-[11px] leading-relaxed">
        {lines.map((ln, idx) => (
          <div key={idx} className={`${LINE_COLORS[ln.kind]} break-words whitespace-pre-wrap`}>
            {ln.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Command input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex items-center gap-2 border-t border-[#1E293B] bg-[#0A111D] px-3 py-2"
      >
        <span className="hidden shrink-0 font-mono-tech text-[11px] font-bold text-[#3CC7B5] sm:inline">
          {promptLabel}
        </span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type command or tap a chip…"
          data-testid={`${testId}-input`}
          className="min-w-0 flex-1 bg-transparent font-mono-tech text-xs text-[#EAE4D7] placeholder-[#5B6678] outline-none"
        />
        <button
          type="submit"
          data-testid={`${testId}-run`}
          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md bg-[#00E5FF] px-2.5 font-mono-tech text-[10.5px] font-bold text-[#0A111D] hover:bg-[#33ebff]"
        >
          <CornerDownLeft size={12} /> Run
        </button>
      </form>

      {/* Hover-to-explain clickable command chips */}
      <div className="space-y-1.5 border-t border-[#1E293B] bg-[#0B1220] px-3 py-2">
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.cmd}
              type="button"
              title={c.help}
              data-testid={`cli-chip-${c.cmd.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`}
              onMouseEnter={() => setHoveredHelp(`${c.cmd}: ${c.help}`)}
              onFocus={() => setHoveredHelp(`${c.cmd}: ${c.help}`)}
              onClick={() => {
                setHoveredHelp(`${c.cmd}: ${c.help}`);
                submit(c.cmd);
              }}
              className="min-h-[28px] rounded-md border border-[#2B3546] bg-[#121C2E] px-2 font-mono-tech text-[10px] text-[#C8D1DF] transition hover:border-[#00E5FF] hover:text-[#00E5FF]"
            >
              {c.cmd}
            </button>
          ))}
        </div>
        <div className="font-mono-tech text-[10px] leading-snug text-[#7DD3FC]">
          {hoveredHelp ?? 'Hover or tap any command chip to see what it does & run it immediately (great on phones!).'}
        </div>
      </div>
    </div>
  );
};
