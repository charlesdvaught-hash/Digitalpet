import type { WorldAudioEvent } from '../engine/playpenWorld';

class SnesSoundEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(event: WorldAudioEvent): void {
    if (this.muted) return;

    switch (event) {
      case 'throw':
        this.tone(240, 560, 0.14, 'triangle', 0.08);
        break;
      case 'bounce':
        this.tone(170, 95, 0.07, 'triangle', 0.06);
        break;
      case 'pickup':
        this.tone(420, 680, 0.09, 'square', 0.045);
        this.tone(680, 840, 0.08, 'triangle', 0.05, 0.05);
        break;
      case 'drop':
        this.tone(330, 200, 0.09, 'triangle', 0.06);
        break;
      case 'praise':
        this.tone(523.25, 523.25, 0.1, 'triangle', 0.08, 0);
        this.tone(659.25, 659.25, 0.1, 'triangle', 0.08, 0.07);
        this.tone(783.99, 783.99, 0.18, 'triangle', 0.09, 0.14);
        break;
      case 'discourage':
        this.tone(260, 185, 0.11, 'triangle', 0.06, 0);
        this.tone(185, 145, 0.13, 'triangle', 0.055, 0.08);
        break;
      case 'treat_toss':
        this.tone(340, 510, 0.1, 'sine', 0.06);
        break;
      case 'treat_eat':
        this.tone(280, 220, 0.05, 'square', 0.04, 0);
        this.tone(320, 260, 0.05, 'square', 0.04, 0.06);
        this.tone(587.33, 880, 0.16, 'triangle', 0.07, 0.13);
        break;
      case 'pet':
        this.tone(392, 440, 0.12, 'sine', 0.05, 0);
        this.tone(493.88, 523.25, 0.14, 'sine', 0.05, 0.08);
        break;
      case 'grab':
        this.tone(310, 460, 0.08, 'triangle', 0.055);
        break;
      case 'fetch_complete':
        this.tone(523.25, 523.25, 0.09, 'triangle', 0.08, 0);
        this.tone(659.25, 659.25, 0.09, 'triangle', 0.08, 0.07);
        this.tone(783.99, 783.99, 0.09, 'triangle', 0.08, 0.14);
        this.tone(1046.5, 1046.5, 0.24, 'triangle', 0.09, 0.21);
        break;
      case 'rustle':
        this.tone(180, 110, 0.05, 'triangle', 0.03, 0);
        this.tone(220, 140, 0.04, 'triangle', 0.025, 0.03);
        break;
    }
  }
}

export const snesSound = new SnesSoundEngine();
