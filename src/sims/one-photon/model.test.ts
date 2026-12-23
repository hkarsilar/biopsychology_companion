import { describe, expect, it } from 'vitest';
import { dark, flash, glutamate, offCell, onCell, open, peak, step, volt } from './model';

describe('one photon in a rod', () => {
  it('rests in the dark at −40 mV and stays there', () => {
    let s = dark();
    for (let i = 0; i < 500; i++) s = step(s, 0.01, 0);
    expect(volt(s)).toBeCloseTo(-40, 1);
    expect(glutamate(s)).toBeCloseTo(1, 2);
  });
  it('one photon closes a few per cent of the channels, about 1 mV', () => {
    const p = peak(1);
    expect(p.size).toBeGreaterThan(0.02);
    expect(p.size).toBeLessThan(0.06);
    expect(p.at).toBeGreaterThan(0.12);
    expect(p.at).toBeLessThan(0.35);
  });
  it('many photons shut everything: less than −65 mV and nearly no glutamate', () => {
    let s = flash(dark(), 1000);
    for (let i = 0; i < 25; i++) s = step(s, 0.01, 0);
    expect(volt(s)).toBeLessThan(-66);
    expect(glutamate(s)).toBeLessThan(0.05);
    expect(offCell(s)).toBeLessThan(-60);
    expect(onCell(s)).toBeGreaterThan(-40);
  });
  it('grows with light and levels off', () => {
    const [a, b, c, d] = [3, 30, 300, 3000].map((n) => peak(n).size);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(b).toBeGreaterThan(0.35);
    expect(d - c).toBeLessThan(0.05);
  });
  it('recovers, unless the brake is missing', () => {
    let s = flash(dark(), 20);
    let b = flash(dark(), 20, 'brake');
    for (let i = 0; i < 200; i++) {
      s = step(s, 0.01, 0);
      b = step(b, 0.01, 0, 'brake');
    }
    expect(open(s)).toBeGreaterThan(0.95);
    expect(open(b)).toBeLessThan(0.5);
  });
  it('without vitamin A, a photon goes unnoticed', () => expect(peak(1, 'vitamin').size).toBeLessThan(0.003));
});
