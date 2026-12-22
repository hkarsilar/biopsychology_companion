import { describe as group, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { NearFar } from '../shared/near-far';
import { CoatModel, describe } from './model';

const run = (k: number, stretch = 1, steps = 140) => {
  const m = new CoatModel(110, 70, { near: 3, far: 6, k, stretch });
  m.sprinkle(rng(5), 0.36);
  for (let i = 0; i < steps; i++) m.step(0.4);
  return m;
};

group('near and far sums', () => {
  it('match a direct count, with and without wrapping', () => {
    const rand = rng(3);
    for (const wrap of [true, false]) {
      const f = new NearFar(23, 17, { near: 2.5, far: 5.5, stretch: 1.5 }, wrap);
      for (let i = 0; i < f.u.length; i++) f.u[i] = rand();
      f.sums();
      const s = Math.sqrt(1.5);
      const at = (x: number, y: number) =>
        wrap ? f.u[((y + 34) % 17) * 23 + ((x + 46) % 23)] : x < 0 || y < 0 || x >= 23 || y >= 17 ? 0 : f.u[y * 23 + x];
      for (const [x, y] of [[0, 0], [11, 8], [22, 16]]) {
        let near = 0;
        let n = 0;
        let all = 0;
        let m = 0;
        for (let dy = -9; dy <= 9; dy++)
          for (let dx = -9; dx <= 9; dx++) {
            if (Math.abs(dy) <= 2.5 && Math.abs(dx) <= Math.floor(2.5 * Math.sqrt(1 - (dy * dy) / 6.25))) (near += at(x + dx, y + dy)), n++;
            const ry = 5.5 / s;
            if (Math.abs(dy) <= ry && Math.abs(dx) <= Math.floor(5.5 * s * Math.sqrt(1 - (dy * dy) / (ry * ry)))) (all += at(x + dx, y + dy)), m++;
          }
        expect(f.near[y * 23 + x]).toBeCloseTo(near / n, 4);
        expect(f.far[y * 23 + x]).toBeCloseTo((all - near) / (m - n), 4);
      }
    }
  });
});

group('coat patterns', () => {
  it('gives plain, net, stripes, spots and nothing as inhibition gets stronger', () => {
    expect([0.4, 0.86, 1, 1.45, 3.2].map((k) => describe(run(k)))).toEqual(['plain dark', 'net', 'stripes', 'spots', 'plain light']);
  });

  it('runs stripes across the direction in which inhibition reaches further', () => {
    const changes = (m: CoatModel, dx: number, dy: number) => {
      let n = 0;
      for (let y = 0; y < m.h - 1; y++) for (let x = 0; x < m.w - 1; x++) if (m.u[y * m.w + x] > 0.5 !== m.u[(y + dy) * m.w + x + dx] > 0.5) n++;
      return n;
    };
    const upright = run(1, 1.7);
    expect(changes(upright, 1, 0)).toBeGreaterThan(2 * changes(upright, 0, 1));
    const level = run(1, 0.55);
    expect(changes(level, 0, 1)).toBeGreaterThan(2 * changes(level, 1, 0));
  });

  it('heals a hole', () => {
    const m = run(1, 1.7);
    const before = m.coverage();
    m.dab(55, 35, 16, 0);
    expect(m.coverage()).toBeLessThan(before - 0.03);
    for (let i = 0; i < 150; i++) m.step(0.4);
    expect(Math.abs(m.coverage() - before)).toBeLessThan(0.03);
  });

  it('adds new stripes when the skin grows, instead of stretching the old ones', () => {
    const count = (m: CoatModel) => {
      const y = Math.floor(m.h / 2);
      let n = 0;
      for (let x = 0; x < m.w; x++) if (m.u[y * m.w + x] > 0.5 && m.u[y * m.w + ((x + 1) % m.w)] <= 0.5) n++;
      return n;
    };
    const rand = rng(8);
    const m = new CoatModel(54, 34, { near: 3, far: 6, k: 1, stretch: 1.7 });
    m.sprinkle(rng(5), 0.36);
    for (let i = 0; i < 100; i++) m.step(0.5);
    const young = count(m);
    while (m.w < 162) {
      m.grow([Math.floor(rand() * m.w)], []);
      m.step(0.3);
      m.step(0.3);
    }
    expect(count(m)).toBeGreaterThanOrEqual(2 * young);
  });
});
