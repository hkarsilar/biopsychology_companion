import { describe, expect, it } from 'vitest';
import { dice, GRID, lightWord, say, scene, shape, summarise, turnOver, type Trial } from './model';

describe('what a shaded disc looks like', () => {
  it('is a bump when the light is above and a dent when it is below', () => {
    expect(shape(90)).toBe('bump');
    expect(shape(270)).toBe('dent');
  });

  it('has no shape when the light comes from the side', () => {
    expect(shape(0)).toBe('unclear');
    expect(shape(180)).toBe('unclear');
  });

  it('treats angles outside one turn the same way', () => {
    expect(shape(450)).toBe('bump');
    expect(shape(-90)).toBe('dent');
  });
});

describe('the grid', () => {
  it('has one odd disc, lit the opposite way', () => {
    const s = scene(7, 'updown');
    expect(s.discs).toHaveLength(GRID.columns * GRID.rows);
    expect(s.discs.filter((d) => d.odd)).toHaveLength(1);
    const odd = s.discs[s.oddIndex]!;
    const rest = s.discs.find((d) => !d.odd)!;
    expect(Math.abs(odd.lit - rest.lit)).toBe(180);
  });

  it('gives the odd disc a different shape only on the up-down axis', () => {
    const up = scene(7, 'updown');
    expect(shape(up.discs[up.oddIndex]!.lit)).not.toBe(shape(up.discs.find((d) => !d.odd)!.lit));
    const side = scene(7, 'leftright');
    expect(shape(side.discs[side.oddIndex]!.lit)).toBe('unclear');
    expect(shape(side.discs.find((d) => !d.odd)!.lit)).toBe('unclear');
  });

  it('puts the odd disc somewhere else for another seed', () => {
    const places = new Set([1, 2, 3, 4, 5, 6].map((seed) => scene(seed, 'updown').oddIndex));
    expect(places.size).toBeGreaterThan(2);
  });

  it('gives the same grid for the same seed', () => {
    expect(scene(3, 'updown').oddIndex).toBe(scene(3, 'updown').oddIndex);
  });

  it('turns every bump into a dent when the picture is turned over', () => {
    const s = scene(5, 'updown');
    const over = turnOver(s);
    s.discs.forEach((d, i) => expect(shape(over.discs[i]!.lit)).not.toBe(shape(d.lit)));
  });
});

describe('the two searches', () => {
  const run = (axis: 'updown' | 'leftright', times: number[]): Trial[] => times.map((ms) => ({ axis, ms, right: true }));

  it('waits for a few of each before saying anything', () => {
    expect(summarise(run('updown', [900])).text).toContain('A few more');
  });

  it('names the usual finding when the side-by-side search is slower', () => {
    const s = summarise([...run('updown', [800, 900, 1000]), ...run('leftright', [2000, 2200, 2400])]);
    expect(s.ratio).toBeGreaterThan(2);
    expect(s.text).toContain('difference in shape');
  });

  it('says so plainly when the run came out the other way', () => {
    const s = summarise([...run('updown', [2000, 2200]), ...run('leftright', [800, 900])]);
    expect(s.text).toContain('other way round');
  });

  it('ignores the searches that found the wrong disc', () => {
    const s = summarise([...run('updown', [800, 900]), { axis: 'updown', ms: 50, right: false }, ...run('leftright', [1000, 1100])]);
    expect(s.n.updown).toBe(2);
    expect(s.updown).toBeCloseTo(850, 6);
  });
});

describe('the sentence', () => {
  it('says what the discs look like and what turning the page does', () => {
    const s = scene(2, 'updown');
    expect(say(s, false)).toContain('turn the page over');
    expect(say(turnOver(s), true)).toContain('turned over');
    expect(say(scene(2, 'leftright'), false)).toContain('not left and right');
  });
});

describe('the dice', () => {
  it('stays between zero and one, and repeats for a seed', () => {
    const a = dice(9);
    const b = dice(9);
    for (let i = 0; i < 50; i++) {
      const x = a();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      expect(x).toBe(b());
    }
  });
});

describe('lightWord', () => {
  it('names the four directions', () => {
    expect(lightWord(90)).toBe('from above');
    expect(lightWord(270)).toBe('from below');
    expect(lightWord(180)).toBe('from the left');
    expect(lightWord(0)).toBe('from the right');
  });

  it('is the same for an angle that has gone round the circle', () => {
    expect(lightWord(360)).toBe(lightWord(0));
    expect(lightWord(-180)).toBe('from the left');
  });

  it('tells left from right where shape() cannot', () => {
    expect(shape(0)).toBe('unclear');
    expect(shape(180)).toBe('unclear');
    expect(lightWord(0)).not.toBe(lightWord(180));
  });
});
