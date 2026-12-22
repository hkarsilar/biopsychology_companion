import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { run, wire, works } from './model';

describe('only watching', () => {
  it('fails without a link, and only then, when there is one way', () => {
    for (let seed = 1; seed < 40; seed++) {
      const w = wire(seed, false);
      expect(works(w, [])).toBe(true);
      w.roles.forEach((r, i) => expect(works(w, [i])).toBe(r !== 'link'));
    }
  });
  it('survives the loss of one twin, but not of both', () => {
    for (let seed = 1; seed < 40; seed++) {
      const w = wire(seed, true);
      const t = w.roles.flatMap((r, i) => (r === 'twin' ? [i] : []));
      expect(t).toHaveLength(2);
      expect(works(w, [t[0]]) && works(w, [t[1]])).toBe(true);
      expect(works(w, t)).toBe(false);
    }
  });
  it('gives clear numbers', () => {
    const luck = rng(5);
    for (let seed = 1; seed < 40; seed++) {
      const w = wire(seed, true);
      w.roles.forEach((r, i) => {
        const x = run(w, [i], luck);
        if (r === 'link') expect(x.right).toBeLessThan(80);
        else expect(x.right).toBeGreaterThan(84);
        if (r === 'twin') expect(x.ms).toBeGreaterThan(520);
        if (r === 'watcher' || r === 'idle') expect(x.ms).toBeLessThan(510);
      });
    }
  });
});
