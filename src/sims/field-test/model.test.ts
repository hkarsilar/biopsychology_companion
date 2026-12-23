import { describe, expect, it } from 'vitest';
import { nameOf, SITES, type Site } from '../cut-the-pathway/model';
import { answers, grid, judge, PATIENTS, pupils } from './model';

const by = (id: string) => PATIENTS.find((p) => p.id === id)!;

describe('the field test', () => {
  it('gives every patient a different lesion', () => {
    expect(new Set(PATIENTS.map((p) => p.site)).size).toBe(PATIENTS.length);
  });
  it('finds a blind spot in both eyes of a healthy person, and nothing else', () => {
    for (const e of ['L', 'R'] as const) expect(grid(e).filter(([x, y]) => !answers(by('hole'), e, x, y))).toHaveLength(1);
  });
  it('can tell every patient from every wrong answer', () => {
    const pattern = (site: Site | null) => {
      const p = { ...by('hole'), site };
      return JSON.stringify([grid('L').map(([x, y]) => answers(p, 'L', x, y)), grid('R').map(([x, y]) => answers(p, 'R', x, y)), pupils(p)]);
    };
    expect(new Set([null, ...SITES.map((s) => s.id)].map(pattern)).size).toBe(12);
  });
  it('tells a near miss from a mistake', () => {
    expect(judge(by('reading'), 'tractL')).toBe('right');
    expect(judge(by('reading'), 'v1L')).toBe('close');
    expect(judge(by('reading'), 'tractR')).toBe('wrong');
    expect(judge(by('one-eye'), 'nerveL')).toBe('wrong');
    expect(judge(by('hole'), null)).toBe('right');
  });
  it('uses the pupils to separate the tract from the cortex', () => {
    expect(pupils(by('reading'))).toEqual({ left: true, right: false });
    expect(pupils(by('left-eye'))).toEqual({ left: true, right: true });
    expect(nameOf(new Set<Site>(['v1R'])).word).toContain('sparing');
  });
});
