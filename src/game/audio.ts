import type { SpellId } from './types';

export class ArcaneAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.initialized = true;
      this.startAmbientHall();
    } catch {
      // Audio unavailable in headless or restricted context
    }
  }

  private startAmbientHall(): void {
    if (!this.ctx || !this.masterGain) return;
    // Soft low castle breeze filtered noise
    const bufLen = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 1.4;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.14;

    src.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    src.start();
  }

  public playSpellCast(spell: SpellId): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    if (spell === 'stupefy') {
      // Sharp crimson crack + rising sparkle
      this.tone(520 * pitchJitter, 190 * pitchJitter, 0.16, 'sawtooth', 0.22, now);
      this.tone(1180 * pitchJitter, 640 * pitchJitter, 0.12, 'triangle', 0.14, now);
    } else if (spell === 'expelliarmus') {
      // Wide disarming chord sweep
      this.tone(360 * pitchJitter, 820 * pitchJitter, 0.26, 'sawtooth', 0.19, now);
      this.tone(540 * pitchJitter, 1080 * pitchJitter, 0.24, 'triangle', 0.15, now + 0.02);
    } else if (spell === 'incendio') {
      // Heavy fiery whoosh burst
      this.noiseBurst(0.32, 900, 180, 0.28, now);
      this.tone(160 * pitchJitter, 65, 0.34, 'triangle', 0.26, now);
    } else {
      // Glacius frost crystal chime
      this.tone(1320 * pitchJitter, 1760 * pitchJitter, 0.22, 'sine', 0.18, now);
      this.tone(1980 * pitchJitter, 1520 * pitchJitter, 0.18, 'triangle', 0.11, now + 0.03);
    }
  }

  public playHit(heavy = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const j = 0.92 + Math.random() * 0.16;
    if (heavy) {
      this.noiseBurst(0.24, 1200, 140, 0.28, now);
      this.tone(150 * j, 48, 0.26, 'square', 0.2, now);
    } else {
      this.tone(340 * j, 110 * j, 0.14, 'triangle', 0.18, now);
      this.noiseBurst(0.1, 1800, 500, 0.14, now);
    }
  }

  public playShieldRaise(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.tone(440, 660, 0.18, 'sine', 0.14, now);
    this.tone(880, 990, 0.22, 'triangle', 0.08, now);
  }

  public playParry(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.tone(740, 1480, 0.32, 'triangle', 0.24, now);
    this.tone(1110, 2220, 0.38, 'sine', 0.18, now + 0.02);
    this.noiseBurst(0.12, 3200, 1200, 0.18, now);
  }

  public playShieldBreak(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.noiseBurst(0.35, 2800, 320, 0.3, now);
    this.tone(920, 220, 0.3, 'sawtooth', 0.2, now);
  }

  public playPlayerHurt(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.tone(180, 62, 0.28, 'sawtooth', 0.26, now);
    this.noiseBurst(0.2, 600, 120, 0.24, now);
  }

  public playTelegraph(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.tone(260, 620, 0.38, 'sine', 0.09, now);
  }

  public playEnemyKo(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.tone(420, 140, 0.34, 'triangle', 0.19, now);
    this.noiseBurst(0.22, 1600, 220, 0.15, now);
  }

  public playWaveClear(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, n, 0.48, 'triangle', 0.14, now + idx * 0.085);
    });
  }

  public playVictory(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, n, 0.85, 'triangle', 0.16, now + idx * 0.1);
    });
  }

  public playDefeat(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.tone(196, 174.61, 0.7, 'sine', 0.24, now);
    this.tone(146.83, 98, 1.1, 'triangle', 0.22, now + 0.22);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private noiseBurst(
    duration: number,
    filterStart: number,
    filterEnd: number,
    volume: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const len = Math.max(128, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), startTime + duration);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
