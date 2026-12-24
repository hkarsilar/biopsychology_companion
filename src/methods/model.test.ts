import { describe, expect, it } from 'vitest';
import { coreChapters } from '../data/chapters';
import { TOOLS, type Tool } from '../sims/grant/model';
import { ICONS } from './icons';
import { EXAMPLES, GROUPS, isNeed, judge, LIMITS, METHODS, nameOf, obstacle, team, WANTS, why, type Id, type Need } from './model';

const left = (needs: Need[]): Id[] => judge(needs).filter((v) => !v.out.length).map((v) => v.method.id);

describe('the ten methods', () => {
  it('agree with the lab "Convince the committee"', () => {
    for (const m of METHODS) {
      if (!(m.id in TOOLS)) continue;
      const t = TOOLS[m.id as Tool];
      for (const w of ['fast', 'place', 'deep', 'cause', 'activity', 'chemistry', 'tissue', 'bundles'] as const) expect(m.can.includes(w), `${m.id} ${w}`).toBe(!!t[w]);
      expect(m.allows.includes('move'), `${m.id} move`).toBe(!!t.move);
      expect(m.allows.includes('now'), `${m.id} now`).toBe(!!t.now);
      if (t.rays) expect(m.allows.includes('healthy'), `${m.id} rays`).toBe(false);
      expect(m.allows.includes('cheap'), `${m.id} price`).toBe(t.price < 100);
    }
  });
  it('have a drawing and a lesson', () => {
    const lessons = coreChapters.flatMap((c) => c.lessons.map((l) => l.n));
    for (const m of METHODS) {
      expect(ICONS[m.id], m.id).toBeTruthy();
      expect(lessons).toContain(m.lesson);
    }
  });
  it('are crossed out with a whole sentence', () => {
    for (const m of METHODS) for (const n of [...WANTS, ...LIMITS]) expect(why(m.id, n), `${m.id} ${n}`).toMatch(/^[A-Z].*\.$/);
  });
  it('each win somewhere: nobody is useless, and nobody can do it all', () => {
    for (const m of METHODS) {
      const all = [...m.can, ...m.allows];
      expect(left(all), m.id).toContain(m.id);
      expect(all.length, m.id).toBeLessThan(WANTS.length + LIMITS.length);
    }
    expect(left([...WANTS])).toEqual([]);
  });
});

describe('the questions', () => {
  it('are all on the page', () => {
    expect(GROUPS.flatMap((g) => g.list.map((x) => x.id)).sort()).toEqual([...WANTS, ...LIMITS].sort());
    expect(nameOf('deep')).toContain('deep');
    expect(isNeed('deep')).toBe(true);
    expect(isNeed('toString')).toBe(false);
  });
  it('lead to what the examples say', () => {
    expect(EXAMPLES.map((e) => left(e.needs))).toEqual([['eeg', 'meg'], [], ['tms', 'lesion'], ['ct'], ['pet'], ['cell'], ['eeg']]);
  });
  it('are shared by two methods when one is not enough', () => {
    const faces = team(['activity', 'fast', 'place', 'healthy'])!;
    expect(faces.two.map((m) => m.id)).toEqual(['eeg', 'fmri']);
    expect(faces.jobs).toEqual([['fast'], ['place']]);
    // Nobody sees a substance within a fraction of a second, and nobody hears single cells through the skull
    expect([team(['chemistry', 'fast']), obstacle(['chemistry', 'fast'])]).toEqual([null, 'fast']);
    expect([team(['single', 'healthy']), obstacle(['single', 'healthy'])]).toEqual([null, 'single']);
    // Possible, but only with three
    expect([team(['tissue', 'chemistry', 'bundles', 'cause']), obstacle(['tissue', 'chemistry', 'bundles', 'cause'])]).toEqual([null, null]);
    // Both must be allowed with these people
    for (const m of team(['activity', 'tissue', 'metal'])!.two) expect(m.allows).toContain('metal');
  });
});
