/**
 * Procedural Web Audio Synthesizer — zero external licensed audio assets.
 * Features:
 * - Separate Master / SFX / Ambience gain buses + instant Mute
 * - iOS Safari AudioContext gesture unlock + navigator.audioSession = 'playback'
 * - Auto-resume from 'suspended' or 'interrupted' state
 * - Subtle per-world ambient drone with clean teardown
 */

export type SfxEvent =
  | 'click'
  | 'toggle'
  | 'packet'
  | 'pass'
  | 'boss_clear'
  | 'fail'
  | 'alert'
  | 'barge_in'
  | 'step'
  | 'interact'
  | 'beam'
  | 'shield'
  | 'victory';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneSub: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private currentFreq = 55;
  private settings = {
    master: 0.75,
    sfx: 0.8,
    ambience: 0.35,
    muted: false,
  };
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      // Hint iOS 16.4+ Safari to play audio even when silent switch is engaged
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession) {
        try {
          nav.audioSession.type = 'playback';
        } catch {
          // ignore on unsupported browsers
        }
      }
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains();
      this.ctx.addEventListener('statechange', () => {
        const current = this.ctx;
        if (this.unlocked && current && (current.state === 'suspended' || (current.state as string) === 'interrupted')) {
          current.resume().catch(() => {});
        }
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlocked = true;
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    this.startAmbience(this.currentFreq);
  }

  public updateSettings(next: Partial<typeof this.settings>): void {
    this.settings = { ...this.settings, ...next };
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const m = this.settings.muted ? 0 : this.settings.master;
    this.masterGain.gain.setTargetAtTime(m, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.03);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambience * 0.08, now, 0.08);
  }

  public startAmbience(baseFreq = 55): void {
    this.currentFreq = baseFreq;
    if (!this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain) return;
    if (!this.droneOsc) {
      this.droneFilter = ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 180;
      this.droneFilter.connect(this.ambienceGain);

      this.droneOsc = ctx.createOscillator();
      this.droneOsc.type = 'triangle';
      this.droneOsc.frequency.value = baseFreq;
      this.droneOsc.connect(this.droneFilter);
      this.droneOsc.start();

      this.droneSub = ctx.createOscillator();
      this.droneSub.type = 'sine';
      this.droneSub.frequency.value = baseFreq * 1.5;
      this.droneSub.connect(this.droneFilter);
      this.droneSub.start();
    } else {
      const now = ctx.currentTime;
      this.droneOsc.frequency.setTargetAtTime(baseFreq, now, 0.4);
      this.droneSub?.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.4);
    }
  }

  public play(event: SfxEvent, pitchScale = 1): void {
    if (this.settings.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    switch (event) {
      case 'click': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(240 * pitchScale, now + 0.045);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.055);
        break;
      }
      case 'toggle': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(640 * pitchScale, now + 0.06);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.075);
        break;
      }
      case 'packet': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520 * pitchScale, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.085);
        break;
      }
      case 'pass': {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const t = now + i * 0.055;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.14, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
          osc.connect(gain).connect(this.sfxGain!);
          osc.start(t);
          osc.stop(t + 0.34);
        });
        break;
      }
      case 'boss_clear': {
        [261.63, 392.0, 523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i === 0 ? 'sawtooth' : 'triangle';
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 1800;
          const t = now + i * 0.065;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.14, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
          osc.connect(filter).connect(gain).connect(this.sfxGain!);
          osc.start(t);
          osc.stop(t + 0.58);
        });
        break;
      }
      case 'fail': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 620;
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.24);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(filter).connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'alert': {
        [440, 349.23].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          const t = now + i * 0.11;
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 1100;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.07, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
          osc.connect(filter).connect(gain).connect(this.sfxGain!);
          osc.start(t);
          osc.stop(t + 0.11);
        });
        break;
      }
      case 'barge_in': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.11);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }
      case 'step': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.04);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }
      case 'interact': {
        [587.33, 880].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const t = now + i * 0.045;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.09, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
          osc.connect(gain).connect(this.sfxGain!);
          osc.start(t);
          osc.stop(t + 0.13);
        });
        break;
      }
      case 'beam': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(filter).connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.2);
        break;
      }
      case 'shield': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(510, now + 0.16);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain).connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.19);
        break;
      }
      case 'victory': {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const t = now + i * 0.075;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.15, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
          osc.connect(gain).connect(this.sfxGain!);
          osc.start(t);
          osc.stop(t + 0.47);
        });
        break;
      }
    }
  }

  public dispose(): void {
    try {
      this.droneOsc?.stop();
      this.droneSub?.stop();
      this.ctx?.close();
    } catch {
      // ignore teardown errors
    }
    this.droneOsc = null;
    this.droneSub = null;
    this.droneFilter = null;
    this.ctx = null;
  }
}

export const audioEngine = new ProceduralAudioEngine();
