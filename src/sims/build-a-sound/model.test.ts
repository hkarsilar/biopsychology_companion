import { describe, expect, it } from 'vitest';
import { at, F0, HARMONICS, heard, missing, peak, present, pure, rms, samples, saw, say, scramble, square, vowel, zeroPhases, type Sound } from './model';

const sound = (amps: number[], phases = zeroPhases(), f0 = F0.start): Sound => ({ amps, phases, f0 });

describe('the recipes', () => {
  it('gives a sawtooth every harmonic, falling as one over n', () => {
    const a = saw();
    expect(a).toHaveLength(HARMONICS);
    expect(a[0]).toBe(1);
    expect(a[1]).toBeCloseTo(0.5, 6);
    expect(a[7]).toBeCloseTo(1 / 8, 6);
  });

  it('gives a square wave the odd harmonics only', () => {
    const a = square();
    expect(a.filter((x) => x > 0).length).toBe(4);
    expect(a[1]).toBe(0);
    expect(a[2]).toBeCloseTo(1 / 3, 6);
  });

  it('gives a pure tone one harmonic, and the missing fundamental everything but the first', () => {
    expect(present(pure())).toEqual([1]);
    expect(present(missing())).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(present(vowel()).length).toBeGreaterThan(5);
  });
});

describe('the wave', () => {
  it('repeats once every period of the fundamental', () => {
    const s = sound(saw());
    const period = 1 / s.f0;
    for (const t of [0.001, 0.003, 0.007]) expect(at(s, t + period)).toBeCloseTo(at(s, t), 6);
  });

  it('starts at zero when every phase is zero, and not when they are scrambled', () => {
    expect(at(sound(saw()), 0)).toBeCloseTo(0, 9);
    expect(Math.abs(at(sound(saw(), scramble(3)), 0))).toBeGreaterThan(0.1);
  });

  it('gives as many samples as asked for, inside the peak', () => {
    const s = sound(vowel());
    const list = samples(s, 30, 200);
    expect(list).toHaveLength(200);
    const top = peak(s);
    for (const v of list) expect(Math.abs(v)).toBeLessThanOrEqual(top + 1e-6);
  });

  it('has nothing to show when every harmonic is off', () => {
    const quiet = sound(new Array(HARMONICS).fill(0));
    expect(samples(quiet, 30, 20).every((v) => v === 0)).toBe(true);
    expect(peak(quiet)).toBe(1);
    expect(rms(quiet)).toBe(0);
  });
});

describe('what the ear keeps and what it throws away', () => {
  it('leaves loudness alone when the phases are scrambled', () => {
    const amps = saw();
    expect(rms(sound(amps, scramble(11)))).toBeCloseTo(rms(sound(amps)), 10);
  });

  it('changes the shape of the wave when the phases are scrambled', () => {
    const amps = saw();
    const flat = samples(sound(amps), 12, 64);
    const mixed = samples(sound(amps, scramble(11)), 12, 64);
    const apart = flat.reduce((sum, v, i) => sum + Math.abs(v - mixed[i]!), 0) / flat.length;
    expect(apart).toBeGreaterThan(0.2);
  });

  it('keeps the pitch when the fundamental is taken away', () => {
    expect(heard(saw(), 200)).toEqual({ hz: 200, missing: false });
    expect(heard(missing(), 200)).toEqual({ hz: 200, missing: true });
  });

  it('puts the pitch an octave up when only the even harmonics are there', () => {
    const even = saw().map((a, i) => ((i + 1) % 2 === 0 ? a : 0));
    expect(heard(even, 200).hz).toBe(400);
  });

  it('keeps the pitch at the fundamental for odd harmonics alone', () => {
    expect(heard(square(), 150).hz).toBe(150);
  });

  it('has no pitch when nothing is sounding', () => {
    expect(heard(new Array(HARMONICS).fill(0), 200)).toEqual({ hz: 0, missing: false });
  });
});

describe('the sentence under the picture', () => {
  it('names a single sine, the hollow odd harmonics and the missing fundamental', () => {
    expect(say(sound(pure()))).toContain('single sine');
    expect(say(sound(square()))).toContain('odd');
    expect(say(sound(missing()))).toContain('switched off');
    expect(say(sound(missing()))).toContain('160 Hz');
    expect(say(sound(new Array(HARMONICS).fill(0)))).toContain('nothing to hear');
  });
});
