import React, { useState } from 'react';
import { X, Wifi, WifiOff, Smartphone, Lock, Volume2, VolumeX, RefreshCw, Download } from 'lucide-react';
import { useGameStore } from '@client/store/gameStore';
import { audioEngine } from '@client/audio/audioEngine';

export const HostOfflineOverlay: React.FC = () => {
  const hostOnline = useGameStore((s) => s.hostOnline);
  const checkHealth = useGameStore((s) => s.checkHealth);
  const [retrying, setRetrying] = useState(false);

  if (hostOnline) return null;

  const handleRetry = async () => {
    setRetrying(true);
    await checkHealth();
    setRetrying(false);
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Host PC Server Offline"
      data-testid="host-offline-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/92 p-4 backdrop-blur-sm"
    >
      <div className="panel-card w-full max-w-md border-[#E85D4A]/60 p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#E85D4A]/50 bg-[#E85D4A]/15 text-[#E85D4A]">
          <WifiOff size={28} />
        </div>
        <h2 className="text-xl font-bold text-[#EAE4D7]">Host PC Server Offline</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#9AA3B2]">
          Mobile and tablet play requires the Neural Forge server running on your PC over the same Wi-Fi. Start{' '}
          <code className="font-mono-tech rounded bg-[#0B0E14] px-1.5 py-0.5 text-[#F2A65A]">start.bat</code> or{' '}
          <code className="font-mono-tech rounded bg-[#0B0E14] px-1.5 py-0.5 text-[#F2A65A]">./start.sh</code> on your PC to resume.
        </p>
        <p className="font-mono-tech mt-3 text-xs text-[#6B7688]">Host: {window.location.origin}</p>
        <button
          onClick={handleRetry}
          disabled={retrying}
          className="touch-btn mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2A65A] px-4 py-2.5 text-sm font-bold text-[#10141B] transition hover:bg-[#f5b470] disabled:opacity-60"
        >
          <RefreshCw size={16} className={retrying ? 'animate-spin' : ''} />
          {retrying ? 'Checking PC Server…' : 'Retry Connection'}
        </button>
      </div>
    </div>
  );
};

export const ConnectDeviceModal: React.FC = () => {
  const open = useGameStore((s) => s.showConnectModal);
  const setOpen = useGameStore((s) => s.setConnectModal);
  const health = useGameStore((s) => s.health);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Connect Phone or Tablet"
      data-testid="connect-device-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0E14]/80 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="panel-card w-full max-w-md p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2B3546] pb-3">
          <div className="flex items-center gap-2">
            <Smartphone size={18} className="text-[#3CC7B5]" />
            <h2 className="text-base font-bold text-[#EAE4D7]">Play on Phone & Tablet (LAN)</h2>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close modal"
            className="touch-btn inline-flex items-center justify-center rounded-lg text-[#9AA3B2] hover:bg-[#1F2734] hover:text-[#EAE4D7]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-4">
          {health?.qrDataUrl ? (
            <div className="rounded-xl border-2 border-[#EAE4D7] bg-[#EAE4D7] p-2">
              <img src={health.qrDataUrl} alt="LAN QR Code" className="h-48 w-48" />
            </div>
          ) : (
            <div className="panel-inset flex h-48 w-48 items-center justify-center text-xs text-[#9AA3B2]">
              QR unavailable
            </div>
          )}

          <div className="panel-inset w-full p-3 text-left">
            <div className="flex items-center gap-1.5 text-xs text-[#9AA3B2]">
              <Wifi size={14} className="text-[#3CC7B5]" />
              <span>Local Wi-Fi URL{health && health.lanUrls.length > 1 ? 's' : ''}</span>
            </div>
            {(health?.lanUrls ?? [window.location.origin]).map((url) => (
              <div key={url} className="font-mono-tech mt-1 break-all text-sm font-medium text-[#F2A65A]">
                {url}
              </div>
            ))}
          </div>

          <ol className="w-full space-y-1.5 text-xs leading-relaxed text-[#9AA3B2]">
            <li>1. Connect your Android, iPhone, or iPad to the <strong className="text-[#EAE4D7]">same Wi-Fi</strong> as this PC.</li>
            <li>2. Scan the QR code above or type the URL into Chrome / Safari.</li>
            <li>3. Mobile play automatically locks when you stop the server on this PC (<code className="font-mono-tech text-[#EAE4D7]">Ctrl+C</code>).</li>
            {health?.pinRequired && (
              <li className="text-[#F2A65A]">4. Enter your host&apos;s 6-digit Pairing PIN to unlock saves.</li>
            )}
          </ol>
        </div>
      </div>
    </div>
  );
};

export const PinGateModal: React.FC = () => {
  const pinRequired = useGameStore((s) => s.pinRequired);
  const paired = useGameStore((s) => s.paired);
  const hostOnline = useGameStore((s) => s.hostOnline);
  const pairWithPin = useGameStore((s) => s.pairWithPin);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!hostOnline || !pinRequired || paired) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await pairWithPin(pin);
    if (!res.ok) setError(res.error ?? 'Incorrect PIN');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/95 p-4">
      <form onSubmit={submit} className="panel-card w-full max-w-sm p-6">
        <div className="mb-4 flex items-center gap-2 text-[#F2A65A]">
          <Lock size={20} />
          <h2 className="text-lg font-bold text-[#EAE4D7]">LAN Pairing PIN Required</h2>
        </div>
        <p className="text-xs text-[#9AA3B2]">
          Enter the PIN printed in your host PC terminal to access station progress.
        </p>
        <input
          type="password"
          inputMode="numeric"
          maxLength={12}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="6-digit PIN"
          className="font-mono-tech mt-4 w-full rounded-lg border border-[#3E4D66] bg-[#0B0E14] px-3 py-3 text-center text-lg tracking-[0.3em] text-[#EAE4D7] outline-none focus:border-[#F2A65A]"
          autoFocus
        />
        {error && <p className="mt-2 text-xs text-[#E85D4A]">{error}</p>}
        <button
          type="submit"
          className="touch-btn mt-4 w-full rounded-lg bg-[#F2A65A] py-2.5 text-sm font-bold text-[#10141B] hover:bg-[#f5b470]"
        >
          Pair Device
        </button>
      </form>
    </div>
  );
};

export const SettingsDrawer: React.FC = () => {
  const open = useGameStore((s) => s.showSettingsDrawer);
  const setOpen = useGameStore((s) => s.setSettingsDrawer);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const health = useGameStore((s) => s.health);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      data-testid="settings-drawer"
      className="fixed inset-0 z-40 flex justify-end bg-[#0B0E14]/75 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex h-full w-full max-w-sm flex-col border-l border-[#2B3546] bg-[#171D27] p-5 overflow-y-auto safe-top safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2B3546] pb-3">
          <h2 className="text-base font-bold text-[#EAE4D7]">Station Settings</h2>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close settings"
            className="touch-btn inline-flex items-center justify-center rounded-lg text-[#9AA3B2] hover:bg-[#1F2734]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-sm">
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-[#9AA3B2]">Architect Name</label>
            <input
              type="text"
              value={settings.playerName}
              maxLength={40}
              onChange={(e) => void updateSettings({ playerName: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-[#2B3546] bg-[#0B0E14] px-3 py-2.5 text-sm text-[#EAE4D7] outline-none focus:border-[#F2A65A]"
            />
          </div>

          <div className="space-y-3 border-t border-[#2B3546] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[#9AA3B2]">Audio Synthesizer</span>
              <button
                onClick={() => {
                  audioEngine.unlock();
                  void updateSettings({ muted: !settings.muted });
                }}
                className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#0B0E14] px-3 text-xs text-[#EAE4D7]"
              >
                {settings.muted ? <VolumeX size={14} className="text-[#E85D4A]" /> : <Volume2 size={14} className="text-[#3CC7B5]" />}
                {settings.muted ? 'Muted' : 'Active'}
              </button>
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#9AA3B2]">
                <span>Master</span>
                <span className="font-mono-tech">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => void updateSettings({ masterVolume: Number(e.target.value) })}
                className="nf-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#9AA3B2]">
                <span>SFX</span>
                <span className="font-mono-tech">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => void updateSettings({ sfxVolume: Number(e.target.value) })}
                className="nf-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#9AA3B2]">
                <span>Ambience</span>
                <span className="font-mono-tech">{Math.round(settings.ambienceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.ambienceVolume}
                onChange={(e) => void updateSettings({ ambienceVolume: Number(e.target.value) })}
                className="nf-slider"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-[#2B3546] pt-4">
            <div className="text-xs font-medium uppercase tracking-wider text-[#9AA3B2]">Pacing &amp; Text Size</div>
            <div>
              <div className="mb-1.5 text-[11px] text-[#9AA3B2]">Pacing Mode</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'cozy', label: 'Cozy' },
                    { id: 'arcade', label: 'Arcade' },
                    { id: 'hardcore', label: 'Hardcore' },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    data-testid={`pacing-${pm.id}-btn`}
                    onClick={() => void updateSettings({ pacingMode: pm.id })}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold transition ${
                      (settings.pacingMode ?? 'cozy') === pm.id
                        ? 'border-[#3CC7B5] bg-[#3CC7B5]/20 text-[#3CC7B5]'
                        : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[11px] text-[#9AA3B2]">Text Scale</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([100, 125, 150] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    data-testid={`text-scale-${sc}-btn`}
                    onClick={() => void updateSettings({ textScale: sc })}
                    className={`min-h-[38px] rounded-lg border font-mono-tech text-xs font-bold transition ${
                      (settings.textScale ?? 100) === sc
                        ? 'border-[#F2A65A] bg-[#F2A65A]/20 text-[#F2A65A]'
                        : 'border-[#2B3546] bg-[#0B0E14] text-[#9AA3B2]'
                    }`}
                  >
                    {sc}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#2B3546] pt-4">
            <div className="text-xs font-medium uppercase tracking-wider text-[#9AA3B2]">Learning & Accessibility</div>
            {[
              { key: 'guidedMode' as const, label: 'Guided Beginner Mode', desc: 'Show 60-second Concept Primers, analogies & inline slider tips.' },
              { key: 'reducedMotion' as const, label: 'Reduced Motion', desc: 'Slow ambient pulses and simplify transitions.' },
              { key: 'disableShake' as const, label: 'Disable Screen Shake', desc: 'WCAG 2.3.1 comfort toggle for failure/boss feedback.' },
              { key: 'liteVerifier' as const, label: 'Lite Verifier Mode', desc: 'Skip heavy Python WASM on older phones (<1 GB RAM).' },
            ].map((item) => (
              <label key={item.key} className="panel-inset flex cursor-pointer items-center justify-between gap-3 p-3">
                <div>
                  <div className="text-xs font-medium text-[#EAE4D7]">{item.label}</div>
                  <div className="text-[11px] text-[#9AA3B2]">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings[item.key]}
                  onChange={(e) => void updateSettings({ [item.key]: e.target.checked })}
                  className="h-5 w-5 accent-[#F2A65A]"
                />
              </label>
            ))}
          </div>

          <div className="space-y-2 border-t border-[#2B3546] pt-4 text-xs text-[#9AA3B2]">
            <div className="font-mono-tech flex justify-between">
              <span>Server Status</span>
              <span className="text-[#3CC7B5]">Online ({health?.protocol.toUpperCase()})</span>
            </div>
            <div className="font-mono-tech flex justify-between">
              <span>Pyodide Local Bundle</span>
              <span className={health?.pyodideAvailable ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}>
                {health?.pyodideAvailable ? 'Installed' : 'Lite Fallback'}
              </span>
            </div>
            <a
              href="/api/export/xapi"
              className="touch-btn mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#2B3546] bg-[#0B0E14] px-3 py-2 text-xs font-medium text-[#EAE4D7] hover:border-[#3CC7B5]"
            >
              <Download size={14} /> Export xAPI-SG Telemetry JSON
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
