/** Signs in words, and the way back from signs to places. For the tool "Where is the lesion?". */
import { lesions, signsOf, type Lesion, type Side } from './model';
import { limbs, list } from './tests';

const SIDES: Side[] = ['left', 'right'];
/** Signs that can be ticked beside the pictures. Those with sides exist twice. */
export interface Check {
  sign: string;
  name: string;
  /** How it is called in a list. {side} is filled in */
  tell: string;
  sided?: boolean;
}
export const CHECKS: { group: string; list: Check[] }[] = [
  {
    group: 'Eyes',
    list: [
      { sign: 'light', name: 'No pupil reacts to light in this eye', tell: 'no reaction of the pupils to light in the {side} eye', sided: true },
      { sign: 'pupil', name: 'This pupil stays large', tell: 'a large pupil on the {side}', sided: true },
      { sign: 'eye', name: 'This eye does not follow a finger, and its lid hangs', tell: 'a hanging lid on the {side} and an eye that does not follow', sided: true },
    ],
  },
  {
    group: 'Movement',
    list: [
      { sign: 'clumsy', name: 'This hand misses its goal and shakes on the way', tell: 'a {side} hand that misses its goal', sided: true },
      { sign: 'tremor', name: 'This hand trembles at rest', tell: 'a trembling {side} hand at rest', sided: true },
      { sign: 'slow', name: 'This side is slow, with small movements', tell: 'slow movements on the {side}', sided: true },
      { sign: 'fling', name: 'This arm flies out without order', tell: 'a {side} arm that flies out', sided: true },
      { sign: 'walk:sway', name: 'Sways and walks with feet wide apart', tell: 'a swaying walk' },
      { sign: 'tires:all', name: 'Strong at first, weak after many repetitions', tell: 'strength that does not last' },
      { sign: 'lost:swallow', name: 'Chokes on water, and the voice is hoarse', tell: 'choking and a hoarse voice' },
    ],
  },
  {
    group: 'Speech',
    list: [
      { sign: 'speech:halting', name: 'Speaks in single words, with long breaks', tell: 'speech in single words' },
      { sign: 'speech:empty', name: 'Speaks fluently, and it makes no sense', tell: 'fluent speech without sense' },
      { sign: 'lost:understand', name: 'Does not understand what others say', tell: 'no understanding of speech' },
      { sign: 'lost:repeat', name: 'Cannot repeat a sentence', tell: 'no repeating of sentences' },
      { sign: 'lost:name-left', name: 'Cannot name what the left hand holds, but uses it correctly', tell: 'no name for things in the left hand' },
    ],
  },
  {
    group: 'Memory, attention, recognition',
    list: [
      { sign: 'lost:episodes', name: 'Forgets everything new within minutes', tell: 'no new memories' },
      { sign: 'lost:left', name: 'Pays no attention to the left half of the world', tell: 'no attention to the left' },
      { sign: 'lost:faces', name: 'Does not recognise faces, but voices', tell: 'no recognition of faces' },
      { sign: 'lost:motion', name: 'Does not see movement', tell: 'no seeing of movement' },
      { sign: 'lost:fear', name: 'Feels no fear, and does not see it in a face', tell: 'no fear' },
      { sign: 'lost:rule', name: 'Goes on with a rule that no longer works', tell: 'sticking to an old rule' },
    ],
  },
];
const ALL = CHECKS.flatMap((g) => g.list);
const idsOf = (c: Check): string[] => (c.sided ? SIDES.map((x) => `${c.sign}:${x}`) : [c.sign]);
const BODY = ['weak:brow', 'weak:face', 'weak:arm', 'weak:leg', 'numb:face', 'numb:arm', 'numb:leg', 'numb:finger', 'pain:face', 'pain:arm', 'pain:leg', 'pain:finger', 'dark:left', 'dark:right'];
/** Every sign that can be ticked */
export const SIGNS: string[] = [...BODY.flatMap((b) => SIDES.map((x) => `${b}:${x}`)), ...ALL.flatMap(idsOf)];

/** "weakness of the left arm and leg, and a swaying walk" */
export function tell(signs: string[]): string {
  const s = new Set(signs);
  const out: string[] = [];
  const has = (kind: string) => signs.some((x) => x.startsWith(kind));
  if (has('weak:face') || has('weak:arm') || has('weak:leg')) out.push(`weakness of ${limbs(s, 'weak', ['face', 'arm', 'leg'])}`);
  for (const x of SIDES) if (s.has(`weak:brow:${x}`)) out.push(`a forehead that does not move on the ${x}`);
  if (has('numb')) out.push(`no touch on ${limbs(s, 'numb', ['face', 'arm', 'leg', 'finger'])}`);
  if (has('pain')) out.push(`no pain on ${limbs(s, 'pain', ['face', 'arm', 'leg', 'finger'])}`);
  const dark = SIDES.map((eye) => ({ eye, h: SIDES.filter((h) => s.has(`dark:${eye}:${h}`)) })).filter((e) => e.h.length);
  if (dark.length === 2 && dark.every((e) => e.h.length === 1) && dark[0].h[0] === dark[1].h[0]) out.push(`a dark ${dark[0].h[0]} half of the view in both eyes`);
  else for (const e of dark) out.push(e.h.length === 2 ? `a blind ${e.eye} eye` : `a dark ${e.h[0]} half in the ${e.eye} eye`);
  for (const c of ALL) for (const [i, id] of idsOf(c).entries()) if (s.has(id)) out.push(c.tell.replace('{side}', SIDES[i]));
  return list(out);
}

export interface Fit {
  lesion: Lesion;
  /** What the student ticked and this place does not cause */
  missing: string[];
  /** What this place causes, too */
  extra: string[];
}
const fitOf = (lesion: Lesion, ticked: string[]): Fit => {
  const s = signsOf(lesion);
  return { lesion, missing: ticked.filter((x) => !s.has(x)), extra: [...s].filter((x) => !ticked.includes(x)) };
};
/** All places, the best explanation first */
export const explain = (ticked: string[]): Fit[] =>
  lesions(3)
    .map((l) => fitOf(l, ticked))
    .filter((f) => f.missing.length < ticked.length)
    .sort((a, b) => a.missing.length - b.missing.length || a.extra.length - b.extra.length);
/** The two places that explain everything together with the fewest signs too many, or null */
export function pair(ticked: string[]): { two: [Lesion, Lesion]; extra: string[] } | null {
  const all = explain(ticked);
  let best: { two: [Lesion, Lesion]; extra: string[] } | null = null;
  for (let i = 0; i < all.length; i++)
    for (let k = i + 1; k < all.length; k++) {
      if (all[i].missing.some((x) => all[k].missing.includes(x))) continue;
      const extra = [...new Set([...all[i].extra, ...all[k].extra])];
      if (!best || extra.length < best.extra.length) best = { two: [all[i].lesion, all[k].lesion], extra };
    }
  return best;
}

/** Typical patterns, and the rule that each of them teaches */
export const PATTERNS: { name: string; signs: string[]; rule: string }[] = [
  {
    name: 'One half of the body is weak',
    signs: ['weak:face:right', 'weak:arm:right', 'weak:leg:right'],
    rule: 'The hemispheres move the opposite side of the body. Face, arm and leg at once: that is a place where all the axons run close together.',
  },
  {
    name: 'The forehead is weak, too',
    signs: ['weak:face:left', 'weak:brow:left'],
    rule: 'The forehead gets orders from both hemispheres, so it survives a stroke in the cortex. If it is smooth, look at the nerve itself, or at the pons, where the nerve begins.',
  },
  {
    name: 'Face on one side, body on the other',
    signs: ['weak:face:left', 'weak:brow:left', 'weak:arm:right', 'weak:leg:right'],
    rule: 'This is the signature of the brainstem. The nerves of the head leave it on their own side, and the axons for the body cross only below.',
  },
  {
    name: 'Touch on one side, pain on the other',
    signs: ['weak:leg:left', 'numb:leg:left', 'pain:leg:right'],
    rule: 'Pain crosses as soon as it reaches the spinal cord. Touch and movement stay on their side until the medulla. So half a cut of the cord divides them.',
  },
  {
    name: 'The same half is dark in both eyes',
    signs: ['dark:left:left', 'dark:right:left'],
    rule: 'Behind the chiasm, both eyes lose the same half of the world. In front of it, one eye loses everything. In the chiasm, both outer halves go.',
  },
  {
    name: 'One hand misses its goal',
    signs: ['clumsy:right', 'walk:sway'],
    rule: 'The cerebellum works for its own side of the body. Clumsy on the right means: look on the right.',
  },
  {
    name: 'Two fingers are asleep',
    signs: ['numb:finger:left', 'pain:finger:left'],
    rule: 'If all kinds of feeling are gone in one small patch of skin, think of a nerve and not of the brain.',
  },
];
