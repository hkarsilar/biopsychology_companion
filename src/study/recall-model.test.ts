import { describe, expect, it } from 'vitest';
import { ago, assign, cards, distance, isRight, LISTS, parseTrial, score, verdict, type Trial } from './recall-model';

const seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const word = (w: string) => LISTS.flat().find((x) => x.word === w)!;

describe('the experiment with your own memory', () => {
  it('has two lists of 16 words, and no meaning is right for two of them', () => {
    expect(LISTS.map((l) => l.length)).toEqual([16, 16]);
    const all = LISTS.flat();
    expect(new Set(all.map((w) => w.word)).size).toBe(32);
    for (const w of all) for (const o of all) if (o !== w) expect(isRight(o.means, w), `${o.means} for ${w.word}`).toBe(false);
  });

  it('shares the words out by chance, eight for each way', () => {
    const a = assign(LISTS[0]!, seeded(1));
    const b = assign(LISTS[0]!, seeded(2));
    expect(Object.values(a).filter((w) => w === 'read')).toHaveLength(8);
    expect(a).not.toEqual(b);
  });

  it('shows every word three times, and never twice in a row', () => {
    for (let s = 1; s < 40; s++) {
      const r = seeded(s);
      const list = cards(LISTS[1]!, assign(LISTS[1]!, r), r);
      expect(list).toHaveLength(48);
      for (let i = 1; i < list.length; i++) expect(list[i]!.word).not.toBe(list[i - 1]!.word);
      for (const w of LISTS[1]!) expect(list.filter((c) => c.word === w)).toHaveLength(3);
      expect(list.slice(0, 16).every((c) => c.way === 'read')).toBe(true);
    }
  });

  it('accepts small mistakes, but not another word', () => {
    expect(distance('kitten', 'sitting')).toBe(3);
    for (const [t, w] of [['Arch', 'fornix'], ['an arch', 'fornix'], ['ribon', 'lemniscus'], ['a little hill', 'colliculus'], ['inner room', 'thalamos'], ['pine-cone', 'pinea'], ['Trees', 'dendron'], ['spider!', 'arachne']] as const) expect(isRight(t, word(w)), t).toBe(true);
    for (const [t, w] of [['', 'fornix'], ['the', 'fornix'], ['bell', 'cingulum'], ['pot', 'fovea'], ['arm', 'fornix'], ['ribs', 'lemniscus']] as const) expect(isRight(t, word(w)), t).toBe(false);
  });

  it('counts both halves and says what follows', () => {
    const ways = assign(LISTS[0]!, seeded());
    const answers = Object.fromEntries(LISTS[0]!.map((w, i) => [w.word, { text: '', ok: ways[w.word] === 'recall' || i % 4 === 0 }]));
    const t: Trial = { list: 0, ways, learned: 0, guess: 'read', tested: 24 * 3_600_000, answers };
    const s = score(t);
    expect(s.recall).toBe(8);
    expect(s.read).toBeLessThan(8);
    expect(s.hours).toBe(24);
    expect(verdict(s, 'read')).toContain('Most people do');
    expect(verdict(s, 'recall')).toContain('You guessed that.');
    expect(verdict({ ...s, hours: 0.2 }, 'recall')).toContain('early');
    expect(verdict({ read: 5, recall: 5, of: 8, hours: 24 }, 'same')).toBe('Both halves came out the same: 5 of the words that you recalled, and 5 of the words that you read again. You guessed that.');
    expect(verdict({ read: 5, recall: 6, of: 8, hours: 24 }, 'recall')).toContain('almost the same');
    expect(parseTrial(JSON.stringify(t))).toEqual(t);
    expect(parseTrial(JSON.stringify({ ...t, answers: {} }))).toBeNull();
    expect(parseTrial(JSON.stringify({ ...t, list: 5 }))).toBeNull();
    expect(parseTrial(null)).toBeNull();
    expect([ago(0.01), ago(0.5), ago(1), ago(22.3), ago(50)]).toEqual(['1 minute', '30 minutes', '1 hour', '22 hours', '2 days']);
  });
});
