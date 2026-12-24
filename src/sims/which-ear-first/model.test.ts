import { describe, expect, it } from 'vitest';
import { cues, heard, ild, itd, offMidline, say, shadow, tidy } from './model';

describe('the angle', () => {
  it('folds anything into minus 180 to 180', () => {
    expect(tidy(0)).toBe(0);
    expect(tidy(270)).toBe(-90);
    expect(tidy(-270)).toBe(90);
    expect(tidy(540)).toBe(180);
  });

  it('measures how far a direction is off the midline', () => {
    expect(offMidline(0)).toBeCloseTo(0, 6);
    expect(offMidline(90)).toBeCloseTo(90, 6);
    expect(offMidline(135)).toBeCloseTo(45, 6);
    expect(offMidline(-135)).toBeCloseTo(45, 6);
  });
});

describe('the difference in time', () => {
  it('is nothing straight ahead and nothing directly behind', () => {
    expect(itd(0)).toBeCloseTo(0, 6);
    expect(Math.abs(itd(180))).toBeLessThan(1e-6);
  });

  it('is largest at the side, at about two thirds of a millisecond', () => {
    const side = itd(90);
    expect(side).toBeGreaterThan(600);
    expect(side).toBeLessThan(800);
    for (const a of [10, 30, 60]) expect(itd(a)).toBeLessThan(side);
  });

  it('changes sign with the side the sound is on', () => {
    expect(itd(45)).toBeGreaterThan(0);
    expect(itd(-45)).toBeCloseTo(-itd(45), 6);
  });

  it('cannot tell front from back', () => {
    expect(itd(30)).toBeCloseTo(itd(150), 6);
    expect(itd(-60)).toBeCloseTo(itd(-120), 6);
  });

  it('grows fastest near the midline, where we hear direction best', () => {
    const first = itd(10) - itd(0);
    const last = itd(90) - itd(80);
    expect(first).toBeGreaterThan(last * 1.6);
  });
});

describe('the difference in level', () => {
  it('is nothing at low frequencies, because the head is no obstacle', () => {
    expect(shadow(200)).toBe(0);
    expect(Math.abs(ild(90, 200))).toBeLessThan(0.01);
  });

  it('grows with frequency up to about twenty decibels', () => {
    expect(shadow(1000)).toBeGreaterThan(2);
    expect(shadow(8000)).toBeCloseTo(20, 0);
    expect(shadow(20000)).toBeLessThanOrEqual(20);
  });

  it('is largest at the side and nothing on the midline', () => {
    expect(ild(90, 4000)).toBeGreaterThan(ild(30, 4000));
    expect(ild(0, 4000)).toBeCloseTo(0, 6);
    expect(ild(180, 4000)).toBeCloseTo(0, 6);
  });
});

describe('which clue is doing the work', () => {
  it('gives low frequencies the timing and high ones the shadow', () => {
    expect(cues(300).timing).toBe(true);
    expect(cues(300).level).toBe(false);
    expect(cues(6000).timing).toBe(false);
    expect(cues(6000).level).toBe(true);
  });

  it('names the awkward middle, where both are mediocre', () => {
    const middle = cues(1200);
    expect(middle.timing).toBe(true);
    expect(middle.level).toBe(true);
    expect(middle.why).toContain('localise worst');
  });
});

describe('front and back', () => {
  it('leaves two answers when only the two ears are listening', () => {
    expect(heard(30, false)).toEqual([30, 150]);
    expect(heard(-120, false)).toEqual([-120, -60]);
  });

  it('settles on one when the folds of the outer ear are allowed to help', () => {
    expect(heard(30, true)).toEqual([30]);
  });

  it('has nothing to confuse at the side', () => {
    expect(heard(90, false)).toEqual([90]);
  });
});

describe('the sentence', () => {
  it('says where it is, what the two numbers are, and whether it is ambiguous', () => {
    const text = say(45, 500, false);
    expect(text).toContain('45 degrees to the right');
    expect(text).toContain('microseconds earlier');
    expect(text).toContain('ambiguous');
    expect(say(0, 500, false)).toContain('straight ahead');
    expect(say(180, 500, false)).toContain('directly behind');
    expect(say(45, 500, true)).toContain('folds of the outer ear');
    expect(say(45, 6000, true)).toContain('louder');
    expect(say(-45, 6000, true)).toContain('quieter');
  });
});
