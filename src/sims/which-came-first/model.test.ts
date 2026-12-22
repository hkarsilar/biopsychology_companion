import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { rng } from '../shared/canvas';
import { possible, run, slope, STUDIES, WORLDS, type Study, type World } from './model';

const m = (w: World, s: Study, seed = 3) => run(w, s, rng(seed * 977));

describe('which came first', () => {
  it('finds a smaller hippocampus with one scan, in every world', () => {
    if (process.env.OUT) writeFileSync(process.env.OUT, WORLDS.map((w) => STUDIES.map((s) => [1, 2, 3].map((k) => { const q = m(w.id, s.id, k); return `${w.id} ${s.id} ${q.dots.length}: ${s.id === 'years' ? slope(q.dots).toFixed(2) : q.means.map((v) => v!.toFixed(1)).join(' ')}`; }).join('\n')).join('\n')).join('\n\n'));
    for (const w of WORLDS)
      for (let k = 1; k < 12; k++) {
        const [ok, ill] = m(w.id, 'once', k).means as number[];
        expect(ok - ill).toBeGreaterThan(2);
      }
  });
  it('separates the worlds with the other studies, for every seed', () => {
    for (let k = 1; k < 25; k++) {
      expect(slope(m('scar', 'years', k).dots)).toBeLessThan(-0.9);
      for (const w of ['risk', 'third'] as World[]) expect(Math.abs(slope(m(w, 'years', k).dots))).toBeLessThan(1);
      const f = (w: World) => m(w, 'follow', k).means as number[];
      expect(Math.abs(f('scar')[0] - f('scar')[1])).toBeLessThan(3.2);
      expect(f('scar')[2] - f('scar')[3]).toBeGreaterThan(3.5);
      for (const w of ['risk', 'third'] as World[]) expect(f(w)[0] - f(w)[1]).toBeGreaterThan(2.2);
      const t = (w: World) => { const [a, b] = m(w, 'twins', k).means as number[]; return a - b; };
      expect(t('scar')).toBeGreaterThan(4);
      for (const w of ['risk', 'third'] as World[]) expect(Math.abs(t(w))).toBeLessThan(1.7);
      const c = (w: World) => { const [a, b, x, y] = m(w, 'childhood', k).means as number[]; return (a - b + x - y) / 2; };
      expect(c('scar')).toBeGreaterThan(3.5);
      expect(c('risk')).toBeGreaterThan(3);
      expect(Math.abs(c('third'))).toBeLessThan(2.6);
    }
  });
  it('shows clean pictures for the seeds of the lab', () => {
    WORLDS.forEach((w, i) => {
      const q = (s: Study) => run(w.id, s, rng((i * 5 + STUDIES.findIndex((x) => x.id === s) + 3) * 1931));
      const [a, b, x, y] = q('childhood').means as number[];
      if (w.id === 'third') expect(Math.max(Math.abs(a - b), Math.abs(x - y))).toBeLessThan(1.6);
      else expect(Math.min(a - b, x - y)).toBeGreaterThan(3);
      const f = q('follow').means as number[];
      if (w.id === 'scar') expect(Math.abs(f[0] - f[1])).toBeLessThan(1.5);
      else expect(f[0] - f[1]).toBeGreaterThan(3);
      const [t1, t2] = q('twins').means as number[];
      if (w.id === 'scar') expect(t1 - t2).toBeGreaterThan(4);
      else expect(Math.abs(t1 - t2)).toBeLessThan(1);
      const s = slope(q('years').dots);
      if (w.id === 'scar') expect(s).toBeLessThan(-1);
      else expect(Math.abs(s)).toBeLessThan(0.5);
    });
  });
  it('needs two studies for two of the worlds', () => {
    expect(possible('scar', ['once'])).toHaveLength(3);
    expect(possible('scar', ['twins'])).toEqual(['scar']);
    expect(possible('risk', ['follow'])).toEqual(['risk', 'third']);
    expect(possible('risk', ['follow', 'childhood'])).toEqual(['risk']);
    expect(possible('third', ['childhood'])).toEqual(['third']);
  });
});
