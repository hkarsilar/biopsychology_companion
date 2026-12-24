import { describe, expect, it } from 'vitest';
import { audible, average, category, FREQS, missing, pieces, PRESETS, say, slope, SPEECH, threshold, through } from './model';

describe('the audiogram', () => {
  it('reads back the value at a frequency it was given', () => {
    for (const f of FREQS) expect(threshold(PRESETS.age!, f)).toBeCloseTo(PRESETS.age![f]!, 6);
  });

  it('interpolates between the tested frequencies', () => {
    const t = threshold(PRESETS.age!, 3000);
    expect(t).toBeGreaterThan(PRESETS.age![2000]!);
    expect(t).toBeLessThan(PRESETS.age![4000]!);
  });

  it('holds the end values outside the tested range', () => {
    expect(threshold(PRESETS.age!, 100)).toBeCloseTo(PRESETS.age![250]!, 6);
    expect(threshold(PRESETS.age!, 16000)).toBeCloseTo(PRESETS.age![8000]!, 6);
  });
});

describe('the categories', () => {
  it('calls a healthy ear normal and a bad one severe', () => {
    expect(category(PRESETS.normal!)).toContain('normal');
    expect(category(PRESETS.severe!)).toContain('severe');
  });

  it('averages the four middle frequencies', () => {
    expect(average(PRESETS.conductive!)).toBeCloseTo(45, 6);
    expect(category(PRESETS.conductive!)).toBe('a moderate loss');
  });

  it('separates a sloping loss from a flat one', () => {
    expect(slope(PRESETS.age!)).toBeGreaterThan(25);
    expect(slope(PRESETS.conductive!)).toBeCloseTo(0, 6);
  });
});

describe('which sounds survive', () => {
  it('leaves every speech sound audible to a healthy ear', () => {
    expect(missing(PRESETS.normal!)).toHaveLength(0);
  });

  it('takes the quiet high consonants first in an age-related loss', () => {
    const gone = missing(PRESETS.age!).map((s) => s.label);
    expect(gone).toContain('s');
    expect(gone).toContain('th');
    expect(gone).toContain('f');
    expect(gone).not.toContain('m');
    expect(gone).not.toContain('a');
  });

  it('takes vowels and consonants alike when the loss is flat', () => {
    const gone = missing(PRESETS.conductive!).map((s) => s.label);
    expect(gone).toContain('a');
    expect(gone).toContain('s');
    expect(gone.length).toBeGreaterThan(missing(PRESETS.age!).length);
  });

  it('counts a sound as audible exactly when it is at or above the line', () => {
    const s = SPEECH.find((x) => x.label === 's')!;
    const justUnder = { 250: 0, 500: 0, 1000: 0, 2000: 0, 4000: s.db - 1, 8000: s.db - 1 };
    const justOver = { 250: 0, 500: 0, 1000: 0, 2000: 0, 4000: s.db + 1, 8000: s.db + 1 };
    expect(audible(justUnder, s)).toBe(true);
    expect(audible(justOver, s)).toBe(false);
  });
});

describe('a sentence coming through', () => {
  it('splits the digraphs the table knows', () => {
    expect(pieces('ships')).toEqual(['sh', 'i', 'p', 's']);
    expect(pieces('thin')).toEqual(['th', 'i', 'n']);
  });

  it('arrives whole through a healthy ear', () => {
    expect(through('She sells thin fish', PRESETS.normal!)).toBe('She sells thin fish');
  });

  it('loses its high consonants in an age-related loss', () => {
    const out = through('She sells thin fish', PRESETS.age!);
    expect(out).toContain('_');
    expect(out).toContain('e');
    expect(out.replace(/[^_]/g, '').length).toBeGreaterThan(4);
  });

  it('keeps the spaces and the length of each word', () => {
    const out = through('Mom made a big ball', PRESETS.severe!);
    expect(out.split(' ').map((w) => w.length)).toEqual([3, 4, 1, 3, 4]);
  });
});

describe('the sentence it writes', () => {
  it('gives the average, the category, the missing sounds and the shape', () => {
    const text = say(PRESETS.age!);
    expect(text).toContain('decibels');
    expect(text).toContain('fall below the line');
    expect(text).toContain('worse at the top');
    expect(say(PRESETS.normal!)).toContain('still above the line');
    expect(say(PRESETS.conductive!)).toContain('middle ear');
  });
});
