import type { WorldAudioEvent } from '../engine/playpenWorld';

/**
 * Layered WebAudio voices. Every sound is built from two ingredients:
 * - `tone()`  — pitched oscillator with a quick attack and exponential decay.
 * - `noise()` — filtered white-noise burst for transients, swishes and rustles.
 * Layering a short noise transient under a pitched body is what makes a
 * "swish" or "thud" feel physical instead of like a bare chiptune beep.
 */
class SnesSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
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

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 0.5);
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuf;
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

  /** A warbling tone whose pitch wobbles — the creature's squirm/purr voice. */
  private wobble(
    freqCenter: number,
    wobbleDepth: number,
    wobblesPerSec: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqCenter, now);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(wobblesPerSec, now);
    lfoGain.gain.setValueAtTime(wobbleDepth, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + duration + 0.02);
    lfo.stop(now + duration + 0.02);
  }

  /** Filtered noise burst — transients, swishes, thud bodies, rustles. */
  private noise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    delay = 0,
    q = 1.0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    src.loop = true;
    // Start at a random offset so repeated events don't sound stamped.
    src.loopStart = 0;
    src.loopEnd = 0.5;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.4);
    src.stop(now + duration + 0.02);
  }

  /** Whoosh of air past the ear — bandpassed noise swept upward. */
  private swish(volume: number, delay = 0, rate = 1): void {
    this.noise(0.16 / rate, 'bandpass', 500 * rate, 2600 * rate, volume, delay, 1.6);
    this.tone(220 * rate, 480 * rate, 0.13 / rate, 'sine', volume * 0.35, delay);
  }

  /** Soft body landing: low sine drop plus a lowpassed noise pat. */
  private thud(volume: number, delay = 0, pitch = 1): void {
    this.tone(150 * pitch, 55 * pitch, 0.1, 'sine', volume, delay);
    this.noise(0.05, 'lowpass', 900, 300, volume * 0.55, delay);
  }

  /** Tiny transient tick — claws, nibbles, UI-adjacent clicks. */
  private click(volume: number, delay = 0): void {
    this.noise(0.018, 'highpass', 2600, 2600, volume, delay, 0.8);
  }

  /** Happy squirm: a short ladder of alternating up/down chirps. */
  private wiggleVoice(volume: number, delay = 0): void {
    const steps = [620, 760, 560, 820, 700];
    steps.forEach((f, i) => {
      this.tone(f, f * 1.18, 0.045, 'square', volume * (i === 4 ? 1.2 : 0.8), delay + i * 0.038);
    });
    this.noise(0.16, 'bandpass', 1400, 2600, volume * 0.3, delay, 2.0);
  }

  play(event: WorldAudioEvent): void {
    if (this.muted) return;

    switch (event) {
      case 'throw':
        // Ball leaves the hand: air swish with a faint upward whoosh.
        this.swish(0.085);
        break;
      case 'bounce':
        // Rubbery ball landing: soft thud with a small bounce tail.
        this.thud(0.09);
        this.tone(320, 180, 0.05, 'triangle', 0.03, 0.02);
        break;
      case 'pickup':
        this.click(0.05);
        this.tone(420, 680, 0.09, 'square', 0.045, 0.01);
        this.tone(680, 840, 0.08, 'triangle', 0.05, 0.06);
        break;
      case 'drop':
        this.thud(0.06, 0, 1.4);
        this.tone(330, 200, 0.09, 'triangle', 0.04, 0.01);
        break;
      case 'praise':
        this.tone(523.25, 523.25, 0.1, 'triangle', 0.08, 0);
        this.tone(659.25, 659.25, 0.1, 'triangle', 0.08, 0.07);
        this.tone(783.99, 783.99, 0.18, 'triangle', 0.09, 0.14);
        this.noise(0.2, 'highpass', 5200, 5200, 0.02, 0.14, 0.6);
        break;
      case 'discourage':
        this.tone(260, 185, 0.11, 'triangle', 0.06, 0);
        this.tone(185, 145, 0.13, 'triangle', 0.055, 0.08);
        this.noise(0.09, 'lowpass', 700, 350, 0.03, 0.02);
        break;
      case 'treat_toss':
        this.swish(0.05, 0, 0.7);
        this.tone(340, 510, 0.1, 'sine', 0.05, 0.02);
        break;
      case 'treat_eat':
        // Two munch clicks, then a satisfied chirp.
        this.click(0.045, 0);
        this.click(0.04, 0.06);
        this.tone(587.33, 880, 0.16, 'triangle', 0.07, 0.13);
        break;
      case 'pet':
        // Warm purr: low warbling tone under a soft two-note hum.
        this.wobble(130, 30, 22, 0.34, 'sawtooth', 0.028);
        this.tone(392, 440, 0.12, 'sine', 0.045, 0);
        this.tone(493.88, 523.25, 0.14, 'sine', 0.045, 0.08);
        break;
      case 'grab':
        this.click(0.05);
        this.tone(310, 460, 0.08, 'triangle', 0.055, 0.01);
        this.tone(520, 700, 0.06, 'square', 0.035, 0.05);
        break;
      case 'fetch_complete':
        this.tone(523.25, 523.25, 0.09, 'triangle', 0.08, 0);
        this.tone(659.25, 659.25, 0.09, 'triangle', 0.08, 0.07);
        this.tone(783.99, 783.99, 0.09, 'triangle', 0.08, 0.14);
        this.tone(1046.5, 1046.5, 0.24, 'triangle', 0.09, 0.21);
        this.noise(0.28, 'highpass', 4800, 6000, 0.025, 0.2, 0.6);
        break;
      case 'rustle':
        // Genuine rustle: two short grass-noise ticks instead of tones.
        this.noise(0.045, 'bandpass', 1800, 1200, 0.04, 0, 2.2);
        this.noise(0.035, 'bandpass', 1500, 900, 0.03, 0.035, 2.2);
        break;
      case 'wiggle':
        this.wiggleVoice(0.05);
        break;
      case 'lunge':
        // Coiled release: fast up-sweeping whoosh with a pop on exit.
        this.noise(0.09, 'bandpass', 700, 3400, 0.06, 0, 1.4);
        this.tone(240, 640, 0.08, 'triangle', 0.045, 0.01);
        break;
    }
  }
}

export const snesSound = new SnesSoundEngine();
