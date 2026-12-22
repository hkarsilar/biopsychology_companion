import { describe, expect, it } from 'vitest';
import { course, HOURS, PLANS } from './model';

const day = (d: number) => d * 24 + 8;
describe('a tablet and a serotonin cell', () => {
  const c = course('daily');
  it('blocks most transporters within the first day', () => {
    expect(c[8].blocked).toBeGreaterThan(0.5);
    expect(c[day(20)].blocked).toBeGreaterThan(0.75);
    expect(c[day(20)].blocked).toBeLessThan(0.88);
  });
  it('makes the cell slower at first, and lets it recover over weeks', () => {
    expect(c[day(1)].firing).toBeLessThan(0.62);
    expect(c[day(42)].firing).toBeGreaterThan(0.75);
    expect(c[day(1)].ending).toBeGreaterThan(1.2);
    expect(c[day(42)].ending).toBeGreaterThan(1.4 * c[day(2)].ending);
  });
  it('changes the mood only slowly', () => {
    const n = course('none');
    expect(c[day(3)].mood - n[day(3)].mood).toBeLessThan(1.5);
    expect(c[day(14)].mood - n[day(14)].mood).toBeLessThan(6);
    expect(c[HOURS].mood - n[HOURS].mood).toBeGreaterThan(9);
  });
  it('has its unwanted effects first, and again after a sudden stop', () => {
    const peak = c.reduce((b, h, i) => (h.side > c[b].side ? i : b), 0);
    expect(peak).toBeLessThan(6 * 24);
    expect(c[day(28)].side).toBeLessThan(0.35 * c[peak].side);
    const s = course('sudden');
    expect(Math.max(...s.slice(day(42)).map((h) => h.side))).toBeGreaterThan(0.35);
  });
  it('works sooner without the brake', () => {
    expect(course('daily', true)[day(5)].ending).toBeGreaterThan(1.3 * c[day(5)].ending);
  });
  it('stays finite', () => {
    for (const [p] of PLANS) for (const h of course(p)) for (const v of Object.values(h)) expect(Number.isFinite(v)).toBe(true);
  });
});
