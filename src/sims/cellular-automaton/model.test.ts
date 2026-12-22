import { describe, expect, it } from 'vitest';
import {
  CONWAY,
  LifeWorld,
  STAMPS,
  behaviour,
  complementRule,
  formatLifeRule,
  mirrorRule,
  nextRow,
  parseLifeRule,
  representative,
  ruleFromTable,
  ruleTable,
  runRule,
  singleCell,
} from './model';

const show = (r: Uint8Array) => [...r].map((c) => (c ? '#' : '.')).join('');
const row = (s: string) => Uint8Array.from([...s].map((c) => (c === '#' ? 1 : 0)));
const cells = (w: LifeWorld) => {
  const out: string[] = [];
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (w.get(x, y)) out.push(`${x},${y}`);
  return out;
};

describe('elementary rules', () => {
  it('turns a rule number into a table and back', () => {
    for (let r = 0; r < 256; r++) expect(ruleFromTable(ruleTable(r))).toBe(r);
  });

  it('gives the known first rows of rule 30', () => {
    const rows = runRule(singleCell(11), 30, 4).map(show);
    expect(rows).toEqual(['.....#.....', '....###....', '...##..#...', '..##.####..', '.##..#...#.']);
  });

  it('moves cars one place to the right under rule 184 and never loses one', () => {
    expect(show(nextRow(row('#..#.....'), 184))).toBe('.#..#....');
    expect(show(nextRow(row('.###.....'), 184))).toBe('.##.#....');
    const random = Uint8Array.from({ length: 60 }, (_, i) => (i * 7919) % 5 < 2 ? 1 : 0);
    const count = (r: Uint8Array) => r.reduce((a, b) => a + b, 0);
    for (const r of runRule(random, 184, 50)) expect(count(r)).toBe(count(random));
  });

  it('wraps around at the edges', () => {
    expect(show(nextRow(row('....#'), 184))).toBe('#....');
  });

  it('knows mirror images and colour swaps', () => {
    expect(mirrorRule(110)).toBe(124);
    expect(complementRule(110)).toBe(137);
    expect(representative(193)).toBe(110);
    expect(mirrorRule(90)).toBe(90);
  });

  it('has 88 really different rules: 8, 65, 11 and 4 in the four classes', () => {
    const reps = new Set(Array.from({ length: 256 }, (_, r) => representative(r)));
    expect(reps.size).toBe(88);
    const n = [0, 0, 0, 0, 0];
    reps.forEach((r) => n[behaviour(r)]++);
    expect(n.slice(1)).toEqual([8, 65, 11, 4]);
  });
});

describe('Game of Life', () => {
  it('leaves still lifes alone', () => {
    for (const s of ['block', 'beehive', 'loaf']) {
      const w = new LifeWorld(12, 12);
      w.stamp(s, 4, 4);
      const before = cells(w);
      w.step();
      expect(cells(w)).toEqual(before);
    }
  });

  it('repeats oscillators with the right period', () => {
    for (const [s, period] of [['blinker', 2], ['toad', 2], ['beacon', 2], ['pulsar', 3]] as const) {
      const w = new LifeWorld(21, 21);
      w.stamp(s, 4, 4);
      const h = w.hash();
      for (let i = 1; i < period; i++) {
        w.step();
        expect(w.hash()).not.toBe(h);
      }
      w.step();
      expect(w.hash()).toBe(h);
    }
  });

  it('moves a glider one cell diagonally every four steps', () => {
    const w = new LifeWorld(20, 20);
    w.stamp('glider', 3, 3);
    const before = cells(w);
    for (let i = 0; i < 4; i++) w.step();
    const moved = before.map((c) => c.split(',').map((v) => Number(v) + 1).join(',')).sort();
    expect(cells(w).sort()).toEqual(moved);
  });

  it('keeps the glider gun firing every 30 steps, without debris coming back', () => {
    const w = new LifeWorld(56, 36, CONWAY, false);
    w.stamp('gun', 2, 2);
    const gun = () => {
      let s = '';
      for (let y = 0; y < 11; y++) for (let x = 0; x < 22; x++) s += w.get(x + 1, y + 1);
      return s;
    };
    for (let i = 0; i < 300; i++) w.step();
    const later = gun();
    const alive = w.alive();
    for (let i = 0; i < 900; i++) w.step();
    expect(gun()).toBe(later);
    expect(w.alive()).toBe(alive);
  });

  it('reads and writes rules like B3/S23', () => {
    expect(parseLifeRule('B3/S23')).toEqual(CONWAY);
    expect(formatLifeRule(parseLifeRule('b36s23')!)).toBe('B36/S23');
    expect(parseLifeRule('hello')).toBeNull();
    expect(STAMPS.gun.join('').split('#').length - 1).toBe(36);
  });
});
