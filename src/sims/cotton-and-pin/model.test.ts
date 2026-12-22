import { describe, expect, it } from 'vitest';
import { CASES, pattern, reply, test, type Place } from './model';

const by = (id: Place) => CASES.find((c) => c.id === id)!;

describe('cotton and pin', () => {
  it('every damage leaves its own pattern', () => {
    expect(new Set(CASES.map(pattern)).size).toBe(CASES.length);
    for (const c of CASES) expect(pattern(c)).toMatch(/n/);
  });
  it('the back of the cord: touch is gone below the face, pain is not', () => {
    expect(pattern(by('back'))).toBe('yy nn nn nn | yy yy yy yy');
  });
  it('the middle of the neck: pain is gone in both hands only', () => {
    expect(pattern(by('middle'))).toBe('yy yy yy yy | yy nn yy yy');
  });
  it('the side of the medulla: pain is gone in the face here and in the body there', () => {
    expect(pattern(by('medulla'))).toBe('yy yy yy yy | ny yn yn yn');
  });
  it('the thalamus: one whole half', () => {
    expect(pattern(by('thalamus'))).toBe('ny ny ny ny | ny ny ny ny');
  });
  it('the cortex: a pin still hurts', () => {
    expect(test(by('cortex'), 'hand', 'R', 'touch')).toBe('no');
    expect(test(by('cortex'), 'hand', 'R', 'pain')).toBe('vague');
    expect(reply(by('middle'), 'hand', 'L', 'pain')).toContain('not sharp');
  });
  it('a healthy person feels everything', () => {
    expect(pattern(null)).not.toMatch(/n|v/);
  });
});
