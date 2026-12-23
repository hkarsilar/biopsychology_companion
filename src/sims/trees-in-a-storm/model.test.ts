import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { rng } from '../shared/canvas';
import { course, tree, type Load } from './model';

const plan = (s: string) => course([...s].map((c) => Number(c) as Load));
const at = (s: string, week: number) => plan(s)[week * 7];

describe('trees in a storm', () => {
  it('leaves a quiet life alone', () => {
    const d = at('0000000000000000', 16);
    expect(d.hippocampus).toBeCloseTo(1, 3);
    expect(d.amygdala).toBeCloseTo(1, 3);
  });
  it('shortens one tree and lengthens the other within weeks', () => {
    const d = at('2222220000000000', 6);
    if (process.env.OUT) writeFileSync(process.env.OUT, ['1111111111111111', '2222222222222222', '2222220000000000', '1000100010001000', '1110001110001110'].map((p) => p + '\n' + plan(p).filter((_, i) => i % 7 === 0).map((q, i) => `${i}: c ${q.cortisol.toFixed(2)} h ${q.hippocampus.toFixed(2)} a ${q.amygdala.toFixed(2)}`).join('\n')).join('\n\n'));
    expect(d.hippocampus).toBeLessThan(0.82);
    expect(d.hippocampus).toBeGreaterThan(0.6);
    expect(d.amygdala).toBeGreaterThan(1.2);
  });
  it('heals in the hippocampus, but hardly in the amygdala', () => {
    const d = at('2222220000000000', 16);
    expect(d.hippocampus).toBeGreaterThan(0.95);
    expect(d.amygdala).toBeGreaterThan(1.18);
  });
  it('can hardly be seen after a single week', () => {
    expect(at('2000000000000000', 1).hippocampus).toBeGreaterThan(0.92);
  });
  it('makes more cortisol from the same load when the hippocampus is worn', () => {
    const p = plan('1111111111111111');
    expect(p[112].cortisol).toBeGreaterThan(p[14].cortisol * 1.04);
  });
  it('grows the same tree every time', () => {
    expect(tree(rng(4))).toEqual(tree(rng(4)));
    expect(tree(rng(4)).length).toBeGreaterThan(80);
  });
});
