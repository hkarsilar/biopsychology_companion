import { describe, expect, it } from 'vitest';
import { ATLAS_IDS } from '../atlas/places';
import { chapters } from '../data/chapters';
import { lesions, LEVELS, nameOf, PLACES, signsOf, ZONES, type Lesion, type Level } from './model';
import { type State, summary } from './chart';
import { against, fitting, minutes, next, resultOf, shortest, stars, TESTS, testsFor, worth } from './tests';
import { fill, patient, today } from './patient';
import { explain, pair, PATTERNS, SIGNS, tell } from './words';

const levels = LEVELS.map((l) => l.n);
describe('the places', () => {
  it('exist in the atlas and in the lessons, and every id is there once', () => {
    const lessons = chapters.flatMap((c) => c.lessons.map((l) => l.n));
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES) {
      for (const a of p.parts) expect(ATLAS_IDS, p.id).toContain(a);
      expect(lessons, p.id).toContain(p.lesson);
    }
  });
  it('are as many as the page says', () => {
    const count = (l: Level) => new Set(lesions(l).map((x) => x.place)).size;
    expect(levels.map(count)).toEqual([10, 13, PLACES.length]);
    expect(PLACES).toHaveLength(30);
    expect(ZONES.flatMap((z) => z.ids).sort()).toEqual(PLACES.map((p) => p.id).sort());
  });
  it('follow the rules of the crossings', () => {
    const s = (place: string, hit: Lesion['hit']) => [...signsOf({ place, hit })];
    expect(s('capsule', 'left').every((x) => x.endsWith('right'))).toBe(true);
    expect(s('cerebellum', 'left')).toContain('clumsy:left');
    expect(s('pons', 'right')).toEqual(['weak:face:right', 'weak:brow:right', 'weak:arm:left', 'weak:leg:left']);
    expect(s('cord-neck-half', 'left')).toEqual(expect.arrayContaining(['weak:arm:left', 'numb:arm:left', 'pain:arm:right']));
    expect(s('chiasm', 'both')).toEqual(['dark:left:left', 'dark:right:right']);
  });
});
describe('the tests', () => {
  it('can tell all places of a level apart', () => {
    for (const level of levels)
      for (const l of lesions(level)) {
        const left = fitting(level, l, testsFor(level).map((t) => t.id));
        expect(left.map(nameOf), nameOf(l)).toEqual([nameOf(l)]);
      }
  });
  it('are all useful, and each sign is seen by at least one', () => {
    for (const level of levels) for (const t of testsFor(level)) expect(worth(t.id, lesions(level)), `${t.id} on level ${level}`).toBeGreaterThan(0);
    for (const l of lesions(3)) expect(TESTS.some((t) => resultOf(t.id, l).bad), nameOf(l)).toBe(true);
  });
  it('leave no gap in a sentence', () => {
    for (const l of lesions(3))
      for (const t of TESTS) {
        const r = resultOf(t.id, l);
        expect(fill(r.say, 'she'), `${t.id} ${nameOf(l)}`).not.toMatch(/undefined|[{}]|the {2}|: \./);
        expect(r.bad).toBe(r.key !== 'ok');
      }
  });
  it('find everybody on a short way', () => {
    for (const level of levels) {
      const ways = lesions(level).map((l) => shortest(level, l));
      expect(Math.max(...ways.map((w) => w.length))).toBeLessThanOrEqual(12);
      expect(ways.reduce((s, w) => s + minutes(w), 0) / ways.length).toBeLessThan(16);
    }
  });
  it('say why a place is out', () => {
    const real: Lesion = { place: 'pons', hit: 'left' };
    expect(against({ place: 'capsule', hit: 'left' }, real, ['talk', 'smile'])).toBe('smile');
    expect(against(real, real, ['talk', 'smile', 'push'])).toBeUndefined();
    expect(next(3, [real], [])).toBeNull();
  });
  it('give stars for a short visit', () => {
    const real: Lesion = { place: 'v1', hit: 'left' };
    expect(stars(1, real, ['fields'], 1)).toBe(3);
    expect(stars(1, real, testsFor(1).map((t) => t.id), 1)).toBe(1);
    expect(stars(1, real, ['fields'], 2)).toBe(2);
    expect(stars(1, real, ['fields'], 9)).toBe(1);
  });
});
describe('a patient', () => {
  it('is the same for everybody with the same number, and all places come', () => {
    expect(patient(2, 1234)).toEqual(patient(2, 1234));
    for (const level of levels) {
      const seen = new Set(Array.from({ length: 900 }, (_, i) => patient(level, i).lesion.place));
      expect(seen.size).toBe(new Set(lesions(level).map((l) => l.place)).size);
    }
  });
  it('speaks in whole sentences', () => {
    for (let i = 0; i < 400; i++) expect(patient(3, i).says).not.toMatch(/[{}]|undefined/);
    expect(fill('{He} hurt {his} arm, on the {other}, and nobody helped {him}.', 'she', 'right')).toBe('She hurt her arm, on the left, and nobody helped her.');
  });
  it('changes every day', () => {
    expect(today(new Date(2027, 3, 20))).not.toBe(today(new Date(2027, 3, 21)));
  });
});

describe('Where is the lesion?', () => {
  const best = (signs: string[]) => {
    const all = explain(signs);
    return all.filter((f) => f.missing.length === 0).map((f) => `${nameOf(f.lesion)}${f.extra.length ? '+' : ''}`);
  };
  it('knows a word for every sign', () => {
    for (const l of lesions(3)) for (const s of signsOf(l)) expect(SIGNS, s).toContain(s);
    for (const s of SIGNS) expect(tell([s]), s).toMatch(/^[a-z].*[a-z]$/);
    expect(tell(['weak:arm:left', 'weak:leg:left', 'walk:sway'])).toBe('weakness of the left arm and leg and a swaying walk');
    expect(tell(['dark:left:left', 'dark:right:left'])).toBe('a dark left half of the view in both eyes');
    expect(tell(['dark:left:left', 'dark:left:right', 'light:left'])).toBe('a blind left eye and no reaction of the pupils to light in the left eye');
  });
  it('leads each place back to itself', () => {
    for (const l of lesions(3)) {
      const f = explain([...signsOf(l)])[0];
      expect([nameOf(f.lesion), f.missing, f.extra]).toEqual([nameOf(l), [], []]);
    }
  });
  it('finds what the patterns teach', () => {
    expect(PATTERNS.map((p) => best(p.signs)[0])).toEqual([
      'Internal capsule, on the left',
      'Facial nerve, on the left',
      'Pons, one half, on the left',
      'Spinal cord in the chest, one half, on the left',
      'Primary visual cortex, on the right',
      'Cerebellum, one half, on the right',
      'Nerve at the elbow, on the left',
    ]);
    expect(best(PATTERNS[1].signs)).toEqual(['Facial nerve, on the left', 'Pons, one half, on the left+']);
  });
  it('offers two places when one is not enough', () => {
    const signs = ['lost:faces', 'lost:motion'];
    expect(best(signs)).toEqual([]);
    expect(pair(signs)).toEqual({ two: [{ place: 'fusiform', hit: 'both' }, { place: 'mt', hit: 'both' }], extra: [] });
    expect(pair(['lost:faces', 'lost:motion', 'lost:fear'])).toBeNull();
  });
});

describe('the chart in words', () => {
  const parts = ['face', 'arm'];
  const say = (seen: Record<string, State>) => summary('numb', parts, (sign) => seen[sign] ?? 'open');
  it('says "everywhere" only when every part has been tested', () => {
    expect(say({})).toBe('not tested');
    expect(say({ 'numb:arm:left': 'ok' })).toBe('works on left arm; not tested on right half of the face, left half of the face, right arm');
    expect(say({ 'numb:arm:left': 'bad', 'numb:arm:right': 'ok' })).toBe('fails on left arm; works on right arm; not tested on right half of the face, left half of the face');
    expect(say({ 'numb:arm:left': 'ok', 'numb:arm:right': 'ok', 'numb:face:left': 'ok', 'numb:face:right': 'ok' })).toBe('works everywhere');
    expect(say({ 'numb:arm:left': 'bad', 'numb:arm:right': 'ok', 'numb:face:left': 'ok', 'numb:face:right': 'ok' })).toBe('fails on left arm');
  });
});
