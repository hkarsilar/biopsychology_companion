/**
 * Tiny sound engine for spike "clicks", like the audio monitor in an electrophysiology rig.
 * Nothing plays until the student turns sound on, and the AudioContext is only created
 * after a user gesture, as browsers require.
 */

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A short, soft click. `pitch` shifts the click's tone so two cells can be told apart. */
export function click(pitch = 1, volume = 0.35): void {
  const ac = context();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1400 * pitch, now);
  osc.frequency.exponentialRampToValueAtTime(380 * pitch, now + 0.025);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
  osc.connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.05);
}

/** Call from a click handler so later sounds are allowed to play. */
export function unlockAudio(): void {
  context();
}

/**
 * A steady sound built out of sine partials, for the hearing labs. Start it once and change
 * the amplitudes while it plays; nothing is heard until the student turns sound on and presses
 * a button, because a browser only allows audio after a gesture.
 */
export class Partials {
  private gain: GainNode | null = null;
  private parts: { osc: OscillatorNode; gain: GainNode }[] = [];

  /** Start, or do nothing if there is no audio here. */
  start(n: number, volume = 0.25): boolean {
    if (this.gain) return true;
    const ac = context();
    if (!ac) return false;
    this.gain = ac.createGain();
    this.gain.gain.setValueAtTime(0.0001, ac.currentTime);
    this.gain.gain.exponentialRampToValueAtTime(volume, ac.currentTime + 0.05);
    this.gain.connect(ac.destination);
    for (let i = 0; i < n; i++) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 * (i + 1), ac.currentTime);
      gain.gain.setValueAtTime(0, ac.currentTime);
      osc.connect(gain).connect(this.gain);
      osc.start();
      this.parts.push({ osc, gain });
    }
    return true;
  }

  /** The frequency and the share of each partial. Takes effect in a few milliseconds, without a click. */
  set(f0: number, amps: readonly number[]): void {
    const ac = context();
    if (!ac || !this.gain) return;
    const total = amps.reduce((s, a) => s + Math.abs(a), 0) || 1;
    this.parts.forEach(({ osc, gain }, i) => {
      osc.frequency.setTargetAtTime((i + 1) * f0, ac.currentTime, 0.01);
      gain.gain.setTargetAtTime((amps[i] ?? 0) / total, ac.currentTime, 0.01);
    });
  }

  /** Explicit frequencies, for two tones that are not harmonics of each other. */
  setEach(freqs: readonly number[], amps: readonly number[]): void {
    const ac = context();
    if (!ac || !this.gain) return;
    const total = amps.reduce((s, a) => s + Math.abs(a), 0) || 1;
    this.parts.forEach(({ osc, gain }, i) => {
      if (freqs[i]) osc.frequency.setTargetAtTime(freqs[i]!, ac.currentTime, 0.01);
      gain.gain.setTargetAtTime((amps[i] ?? 0) / total, ac.currentTime, 0.01);
    });
  }

  get playing(): boolean {
    return this.gain !== null;
  }

  stop(): void {
    const ac = context();
    const at = ac ? ac.currentTime : 0;
    this.gain?.gain.setTargetAtTime(0.0001, at, 0.02);
    const parts = this.parts;
    const gain = this.gain;
    this.parts = [];
    this.gain = null;
    setTimeout(() => {
      for (const p of parts) {
        try {
          p.osc.stop();
        } catch {
          // already stopped
        }
        p.osc.disconnect();
        p.gain.disconnect();
      }
      gain?.disconnect();
    }, 120);
  }
}
