import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { LETTERS, PIXELS, STILL, drawLetter, rasterise, transform } from './letters';
import { HIDDEN, average, best, decide, look, makeSheets, match, orderOfLoss, scoreNet, scoreTemplates } from './model';

const none = new Set<number>();
const sheets = makeSheets(30, 1);

describe('letter reader', () => {
  it('draws ink between 0 and 1', () => {
    const x = rasterise(drawLetter('K', rng(4)));
    expect(x).toHaveLength(PIXELS);
    expect(Math.max(...x)).toBeLessThanOrEqual(1);
    expect(x.filter((v) => v > 0.5).length).toBeGreaterThan(12);
    expect(Math.max(...rasterise([]))).toBe(0);
  });
  it('reads new drawings, and better than the templates', () => {
    const net = average(scoreNet(sheets, none));
    const tpl = average(scoreTemplates(sheets, none));
    expect(net).toBeGreaterThan(0.97);
    expect(tpl).toBeGreaterThan(0.85);
    expect(tpl).toBeLessThan(net);
  });
  it('suffers less than the templates when a drawing moves', () => {
    const moved = makeSheets(30, 1, { ...STILL, dx: 0.1 });
    expect(average(scoreNet(moved, none)) - average(scoreTemplates(moved, none))).toBeGreaterThan(0.2);
  });
  it('degrades gracefully: any single hidden neuron can go', () => {
    for (let j = 0; j < HIDDEN; j++) expect(average(scoreNet(sheets, new Set([j])))).toBeGreaterThan(0.95);
    expect(average(scoreNet(sheets, new Set(orderOfLoss(HIDDEN, 2).slice(0, 8))))).toBeGreaterThan(0.75);
  });
  it('loses one letter completely with every template', () => {
    const s = scoreTemplates(sheets, new Set([2]));
    expect(s[2]).toBe(0);
    expect(Math.min(...s.filter((_, i) => i !== 2))).toBeGreaterThan(0.7);
  });
  it('gives probabilities that add up to 1, and the examples of the lesson work', () => {
    const x = (l: (typeof LETTERS)[number], seed: number, m: object) => rasterise(transform(drawLetter(l, rng(seed * 1009 + l.charCodeAt(0)), 0.8), { ...STILL, ...m }), 1.6);
    const read = (p: Float32Array) => [LETTERS[best(decide(look(p)))], LETTERS[best(match(p))]];
    expect(decide(look(x('A', 1, {}))).reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(read(x('H', 2, { dx: 0.12 }))).toEqual(['H', 'V']);
    expect(read(x('K', 3, { size: 0.7 }))).toEqual(['K', 'X']);
    expect(read(x('X', 1, { dx: 0.12 }))).toEqual(['O', 'A']);
  });
});
