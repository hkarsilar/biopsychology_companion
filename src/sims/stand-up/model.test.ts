import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { pose } from '../shared/animal';
import { direction, explain, question, WORDS } from './model';

describe('stand up', () => {
  it('keeps the directions of the brain, and turns those of the cord', () => {
    for (const w of WORDS) expect(direction('brain', w, 0)).toBe(direction('brain', w, 1));
    expect(direction('back', 'dorsal', 0)).toBe(90);
    expect(direction('back', 'dorsal', 1)).toBe(180);
    expect(direction('back', 'rostral', 1)).toBe(90);
    expect(direction('back', 'ventral', 1)).toBe(0);
  });

  it('keeps the cord on the dorsal side of the trunk, in every pose', () => {
    for (const t of [0, 0.3, 0.6, 1]) {
      const p = pose(t);
      const trunk = p.body[1];
      const a = direction('back', 'dorsal', t) * (Math.PI / 180);
      const [x, y] = p.cord[4];
      expect((x - trunk[1][0]) * Math.cos(a) + (y - trunk[1][1]) * Math.sin(a)).toBeGreaterThan(0.05);
    }
  });

  it('stands with its feet on the ground, and gets taller', () => {
    const low = (t: number) => Math.min(...pose(t).body.flat().map(([, y, r]) => y - r));
    const high = (t: number) => Math.max(...pose(t).body.flat().map(([, y, r]) => y + r));
    for (const t of [0, 0.5, 1]) expect(Math.abs(low(t))).toBeLessThan(0.03);
    expect(high(1)).toBeGreaterThan(high(0) + 0.3);
  });

  it('never asks the same thing twice in a row', () => {
    const r = rng(4);
    let q = question(r);
    for (let i = 0; i < 200; i++) {
      const n = question(r, q);
      expect(n.word !== q.word || n.place !== q.place).toBe(true);
      expect(explain(n).length).toBeGreaterThan(20);
      q = n;
    }
  });
});
