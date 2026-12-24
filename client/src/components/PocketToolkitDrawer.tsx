import React, { useMemo, useState } from 'react';
import { BookOpen, Calculator, Cpu, Network, X } from 'lucide-react';
import { calcSubnetInfo, calcTokenCost, calcVramEstimate } from '@shared/arcadeData';
import { GLOSSARY } from '@shared/glossary';

interface PocketToolkitDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const PocketToolkitDrawer: React.FC<PocketToolkitDrawerProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'cidr' | 'vram' | 'tokens' | 'glossary'>('cidr');
  const [cidr, setCidr] = useState('192.168.18.0/24');
  const [paramsB, setParamsB] = useState(8);
  const [quant, setQuant] = useState<'FP16' | 'Q8_0' | 'Q4_K_M'>('Q4_K_M');
  const [ctxLen, setCtxLen] = useState(8192);
  const [batch, setBatch] = useState(8);
  const [inTok, setInTok] = useState(2000);
  const [outTok, setOutTok] = useState(400);
  const [reqDay, setReqDay] = useState(1000);
  const [cachePct, setCachePct] = useState(60);
  const [inPrice, setInPrice] = useState(3);
  const [outPrice, setOutPrice] = useState(15);
  const [gQuery, setGQuery] = useState('');

  const subnet = useMemo(() => calcSubnetInfo(cidr), [cidr]);
  const vram = useMemo(
    () => calcVramEstimate({ paramsBillions: paramsB, quant, contextLength: ctxLen, batchSize: batch }),
    [batch, ctxLen, paramsB, quant],
  );
  const cost = useMemo(
    () =>
      calcTokenCost({
        inputTokensPerReq: inTok,
        outputTokensPerReq: outTok,
        requestsPerDay: reqDay,
        cacheHitPct: cachePct,
        inputPer1M: inPrice,
        outputPer1M: outPrice,
      }),
    [cachePct, inPrice, inTok, outPrice, outTok, reqDay],
  );

  const terms = useMemo(() => {
    const q = gQuery.trim().toLowerCase();
    return Object.values(GLOSSARY)
      .filter((t) => !q || t.term.toLowerCase().includes(q) || t.plainDefinition.toLowerCase().includes(q))
      .slice(0, 14);
  }, [gQuery]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Architect Pocket Toolkit"
      data-testid="pocket-toolkit-drawer"
      className="fixed inset-0 z-40 flex justify-end bg-[#0B0E14]/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="safe-top safe-bottom flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-[#00E5FF]/35 bg-[#101724] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2B3546] pb-3">
          <div>
            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#00E5FF]">Pinned HUD Utility</div>
            <h2 className="text-base font-bold text-[#EAE4D7]">Architect Pocket Toolkit</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close toolkit" className="touch-btn rounded-lg p-2 text-[#9AA3B2] hover:bg-[#1F2734]">
            <X size={20} />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1">
          {[
            { id: 'cidr' as const, label: 'CIDR', icon: Network },
            { id: 'vram' as const, label: 'VRAM', icon: Cpu },
            { id: 'tokens' as const, label: 'Cost', icon: Calculator },
            { id: 'glossary' as const, label: 'Terms', icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`toolkit-tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg border font-mono-tech text-[11px] font-bold ${
                  tab === t.id ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]' : 'border-[#2B3546] bg-[#0A111D] text-[#9AA3B2]'
                }`}
              >
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-3 text-xs">
          {tab === 'cidr' && (
            <>
              <label className="block text-[#9AA3B2]">
                IPv4 / CIDR Block
                <input
                  type="text"
                  data-testid="toolkit-cidr-input"
                  value={cidr}
                  onChange={(e) => setCidr(e.target.value)}
                  className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#080E18] px-3 py-2 text-sm text-[#EAE4D7] outline-none focus:border-[#00E5FF]"
                />
              </label>
              {!subnet.valid ? (
                <div className="panel-inset border-[#E85D4A]/45 p-3 text-[#FCA5A5]">{subnet.error}</div>
              ) : (
                <div data-testid="toolkit-cidr-result" className="panel-inset space-y-1.5 p-3.5 font-mono-tech">
                  <div className="flex justify-between"><span className="text-[#9AA3B2]">Network</span><span className="text-[#00E5FF]">{subnet.network}</span></div>
                  <div className="flex justify-between"><span className="text-[#9AA3B2]">Subnet Mask</span><span className="text-[#EAE4D7]">{subnet.mask}</span></div>
                  <div className="flex justify-between"><span className="text-[#9AA3B2]">First Usable</span><span className="text-[#3CC7B5]">{subnet.firstHost}</span></div>
                  <div className="flex justify-between"><span className="text-[#9AA3B2]">Last Usable</span><span className="text-[#3CC7B5]">{subnet.lastHost}</span></div>
                  <div className="flex justify-between"><span className="text-[#9AA3B2]">Broadcast</span><span className="text-[#F2A65A]">{subnet.broadcast}</span></div>
                  <div className="flex justify-between border-t border-[#2B3546] pt-1.5"><span className="text-[#9AA3B2]">Usable Hosts</span><span className="font-bold text-[#F2A65A]">{subnet.usableHosts}</span></div>
                </div>
              )}
            </>
          )}

          {tab === 'vram' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[#9AA3B2]">
                  Model Size (B params)
                  <input type="number" min={1} max={120} value={paramsB} onChange={(e) => setParamsB(Number(e.target.value) || 1)} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#080E18] px-2.5 py-2 text-[#EAE4D7]" />
                </label>
                <label className="text-[#9AA3B2]">
                  Quantization
                  <select value={quant} onChange={(e) => setQuant(e.target.value as typeof quant)} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#080E18] px-2.5 py-2 text-[#EAE4D7]">
                    <option value="FP16">FP16</option>
                    <option value="Q8_0">Q8_0</option>
                    <option value="Q4_K_M">Q4_K_M</option>
                  </select>
                </label>
                <label className="text-[#9AA3B2]">
                  Context Tokens
                  <input type="number" step={1024} min={512} max={131072} value={ctxLen} onChange={(e) => setCtxLen(Number(e.target.value) || 512)} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#080E18] px-2.5 py-2 text-[#EAE4D7]" />
                </label>
                <label className="text-[#9AA3B2]">
                  Concurrent Batch
                  <input type="number" min={1} max={128} value={batch} onChange={(e) => setBatch(Number(e.target.value) || 1)} className="font-mono-tech mt-1 w-full rounded-lg border border-[#2B3546] bg-[#080E18] px-2.5 py-2 text-[#EAE4D7]" />
                </label>
              </div>
              <div data-testid="toolkit-vram-result" className="panel-inset space-y-1.5 p-3.5 font-mono-tech">
                <div className="flex justify-between"><span className="text-[#9AA3B2]">Model Weights</span><span>{vram.weightsGb} GB</span></div>
                <div className="flex justify-between"><span className="text-[#9AA3B2]">KV Cache</span><span>{vram.kvCacheGb} GB</span></div>
                <div className="flex justify-between"><span className="text-[#9AA3B2]">Runtime Overhead</span><span>{vram.overheadGb} GB</span></div>
                <div className="flex justify-between border-t border-[#2B3546] pt-1.5 text-sm font-bold">
                  <span className="text-[#EAE4D7]">Total VRAM</span>
                  <span className={vram.fits24Gb ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}>{vram.totalGb} GB</span>
                </div>
                <div className="pt-1 text-[10px] text-[#9AA3B2]">
                  16 GB GPU: <strong className={vram.fits16Gb ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}>{vram.fits16Gb ? 'FITS' : 'OOM'}</strong> · 24 GB GPU: <strong className={vram.fits24Gb ? 'text-[#3CC7B5]' : 'text-[#E85D4A]'}>{vram.fits24Gb ? 'FITS' : 'OOM'}</strong>
                </div>
              </div>
            </>
          )}

          {tab === 'tokens' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[#9AA3B2]">Input Tok/Req<input type="number" value={inTok} onChange={(e) => setInTok(Number(e.target.value) || 0)} className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#080E18] px-2 py-1.5 text-[#EAE4D7]" /></label>
                <label className="text-[#9AA3B2]">Output Tok/Req<input type="number" value={outTok} onChange={(e) => setOutTok(Number(e.target.value) || 0)} className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#080E18] px-2 py-1.5 text-[#EAE4D7]" /></label>
                <label className="text-[#9AA3B2]">Requests / Day<input type="number" value={reqDay} onChange={(e) => setReqDay(Number(e.target.value) || 0)} className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#080E18] px-2 py-1.5 text-[#EAE4D7]" /></label>
                <label className="text-[#9AA3B2]">Cache Hit (%)<input type="number" min={0} max={100} value={cachePct} onChange={(e) => setCachePct(Number(e.target.value) || 0)} className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#080E18] px-2 py-1.5 text-[#EAE4D7]" /></label>
                <label className="text-[#9AA3B2]">Input \$/1M<input type="number" step={0.1} value={inPrice} onChange={(e) => setInPrice(Number(e.target.value) || 0)} className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#080E18] px-2 py-1.5 text-[#EAE4D7]" /></label>
                <label className="text-[#9AA3B2]">Output \$/1M<input type="number" step={0.1} value={outPrice} onChange={(e) => setOutPrice(Number(e.target.value) || 0)} className="font-mono-tech mt-1 w-full rounded border border-[#2B3546] bg-[#080E18] px-2 py-1.5 text-[#EAE4D7]" /></label>
              </div>
              <div className="panel-inset space-y-1.5 p-3.5 font-mono-tech">
                <div className="flex justify-between"><span className="text-[#9AA3B2]">Effective In Tok</span><span>{cost.effectiveInputPerReq}</span></div>
                <div className="flex justify-between"><span className="text-[#9AA3B2]">Daily Cost</span><span className="text-[#00E5FF]">${cost.dailyCostUsd.toFixed(2)}</span></div>
                <div className="flex justify-between border-t border-[#2B3546] pt-1.5 text-sm font-bold"><span className="text-[#EAE4D7]">Monthly Cost</span><span className="text-[#F2A65A]">${cost.monthlyCostUsd.toFixed(2)}</span></div>
                <div className="text-[10px] text-[#3CC7B5]">Prompt caching saves {cost.cacheSavingsPct}% on this workload.</div>
              </div>
            </>
          )}

          {tab === 'glossary' && (
            <>
              <input
                type="text"
                value={gQuery}
                onChange={(e) => setGQuery(e.target.value)}
                placeholder="Search 46 AI & Cyber terms…"
                className="w-full rounded-lg border border-[#2B3546] bg-[#080E18] px-3 py-2 text-xs text-[#EAE4D7] outline-none focus:border-[#00E5FF]"
              />
              <div className="space-y-2">
                {terms.map((t) => (
                  <div key={t.id} className="panel-inset p-2.5">
                    <div className="font-bold text-[#F2A65A]">{t.term}</div>
                    <div className="mt-0.5 text-[11px] leading-relaxed text-[#EAE4D7]/90">{t.plainDefinition}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
