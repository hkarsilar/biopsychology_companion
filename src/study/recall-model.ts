/**
 * An experiment with your own memory. You learn 16 words, practise one half by reading them again and the other half by recalling them,
 * for exactly the same time, and are tested later. The design follows Roediger and Karpicke (2006), with words instead of texts.
 */
import { shuffle } from '../practice/quiz-model';

export interface Word {
  /** The old word that a part of the brain is named after */
  word: string;
  means: string;
  /** Other answers that are right too */
  also?: string[];
  /** Where it comes back in the course */
  where: string;
}
export const LISTS: Word[][] = [
  [
    { word: 'fornix', means: 'arch', also: ['vault', 'bow'], where: 'an arch of fibres that leaves the hippocampus' },
    { word: 'putamen', means: 'shell', also: ['peel', 'husk', 'pod'], where: 'the outer part of the striatum' },
    { word: 'lemniscus', means: 'ribbon', also: ['band'], where: 'the ribbon that carries touch to the thalamus' },
    { word: 'cuneus', means: 'wedge', where: 'a wedge of cortex at the back, with a part of V1' },
    { word: 'uncus', means: 'hook', where: 'the hook at the front of the temporal lobe' },
    { word: 'raphe', means: 'seam', also: ['stitch', 'suture'], where: 'the nuclei with serotonin, along the seam of the brainstem' },
    { word: 'colliculus', means: 'hill', also: ['mound'], where: 'the little hills at the back of the midbrain' },
    { word: 'plexus', means: 'braid', also: ['plait', 'network'], where: 'the choroid plexus, which makes the brain’s fluid' },
    { word: 'macula', means: 'spot', also: ['stain'], where: 'the yellow spot of the retina, around the fovea' },
    { word: 'soma', means: 'body', where: 'the cell body of a neuron' },
    { word: 'pons', means: 'bridge', where: 'the bridge between the brainstem and the cerebellum' },
    { word: 'glia', means: 'glue', where: 'the cells that were once taken for the glue of the brain' },
    { word: 'arachne', means: 'spider', where: 'the arachnoid mater, with threads like a spider’s web' },
    { word: 'cauda', means: 'tail', where: 'the caudate nucleus, which has a long tail' },
    { word: 'falx', means: 'sickle', also: ['scythe'], where: 'the sheet between the hemispheres, bent like a sickle' },
    { word: 'nucleus', means: 'kernel', also: ['core', 'nut', 'stone', 'pip'], where: 'a group of cell bodies inside the brain' },
  ],
  [
    { word: 'insula', means: 'island', also: ['isle'], where: 'the cortex that is hidden behind the lateral fissure' },
    { word: 'sulcus', means: 'furrow', also: ['groove', 'ditch', 'trench'], where: 'a groove between two folds of the cortex' },
    { word: 'cingulum', means: 'belt', also: ['girdle'], where: 'the cingulate cortex, a belt around the corpus callosum' },
    { word: 'tectum', means: 'roof', where: 'the roof of the midbrain' },
    { word: 'ganglion', means: 'knot', where: 'a knot of cell bodies outside the brain' },
    { word: 'fovea', means: 'pit', also: ['hole'], where: 'the small pit in the retina where you see best' },
    { word: 'dendron', means: 'tree', where: 'the dendrites, the branches of a neuron' },
    { word: 'cortex', means: 'bark', also: ['rind'], where: 'the outer layer of the brain' },
    { word: 'amygdale', means: 'almond', where: 'the amygdala, which has the shape of an almond' },
    { word: 'thalamos', means: 'room', also: ['chamber', 'bedroom'], where: 'the thalamus, deep inside like an inner room' },
    { word: 'rete', means: 'net', where: 'the retina, with its net of blood vessels' },
    { word: 'vermis', means: 'worm', where: 'the narrow middle of the cerebellum' },
    { word: 'pupilla', means: 'doll', where: 'the pupil, in which you see a tiny picture of yourself' },
    { word: 'lens', means: 'lentil', also: ['lentils'], where: 'the lens of the eye, which has the shape of a lentil' },
    { word: 'vagus', means: 'wandering', also: ['wanderer', 'wander', 'roaming'], where: 'the vagus nerve, which wanders from the head to the belly' },
    { word: 'pinea', means: 'pine cone', also: ['cone', 'pinecone', 'pine'], where: 'the pineal gland, which makes melatonin' },
  ],
];

export type Way = 'read' | 'recall';
export type Guess = Way | 'same';
export interface Answer {
  text: string;
  ok: boolean;
}
/** One run of the experiment, as it is stored in the browser */
export interface Trial {
  list: number;
  /** How each word was practised */
  ways: Record<string, Way>;
  /** When the practice ended, in milliseconds */
  learned: number;
  guess: Guess;
  /** When the test ended; answers for each word */
  tested?: number;
  answers?: Record<string, Answer>;
}

/** Eight words for each way of practising, by chance */
export function assign(list: Word[], random: () => number): Record<string, Way> {
  const order = shuffle(list, random);
  return Object.fromEntries(order.map((w, i) => [w.word, i < order.length / 2 ? 'read' : 'recall']));
}

export interface Card {
  word: Word;
  way: Way;
  /** 0: the first look, which is the same for all words; 1 and 2: practice */
  round: number;
}
export const ROUNDS = 2;
/** Everything that is shown, in order: all words once, and then two rounds of practice in new orders */
export function cards(list: Word[], ways: Record<string, Way>, random: () => number): Card[] {
  const out: Card[] = shuffle(list, random).map((word) => ({ word, way: 'read', round: 0 }));
  for (let round = 1; round <= ROUNDS; round++) {
    let next = shuffle(list, random);
    // The same word twice in a row would be a gift
    if (next[0] === out.at(-1)!.word) next = [...next.slice(1), next[0]!];
    out.push(...next.map((word) => ({ word, way: ways[word.word]!, round })));
  }
  return out;
}

/** Seconds for one card. Both ways take the same time: when you recall, the answer comes only at the end. */
export const TIMES = { first: 4, practice: 5, cue: 3.5 };

/** How many letters have to change to turn one word into the other */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
/** A small typing mistake is fine, but “belt” is not “bell” */
export function isRight(text: string, w: Word): boolean {
  const t = text
    .toLowerCase()
    .replace(/[^\p{L} ]/gu, ' ')
    .replace(/\b(a|an|the|little|small|tiny|inner)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return false;
  return [w.means, ...(w.also ?? [])].some((m) => t === m || t === `${m}s` || (m.length >= 5 && distance(t, m) <= 1));
}

export interface Score {
  read: number;
  recall: number;
  of: number;
  hours: number;
}
export function score(t: Trial): Score {
  const n = (way: Way) => Object.entries(t.ways).filter(([w, x]) => x === way && t.answers?.[w]?.ok).length;
  return { read: n('read'), recall: n('recall'), of: Object.keys(t.ways).length / 2, hours: Math.max(0, ((t.tested ?? t.learned) - t.learned) / 3_600_000) };
}
export function ago(hours: number): string {
  const n = (x: number, what: string) => `${x} ${what}${x === 1 ? '' : 's'}`;
  if (hours < 1) return n(Math.max(1, Math.round(hours * 60)), 'minute');
  if (hours < 36) return n(Math.round(hours), 'hour');
  return n(Math.round(hours / 24), 'day');
}
/** What the result says, and what it does not say */
export function verdict(s: Score, guess: Guess): string {
  const d = s.recall - s.read;
  const close = Math.abs(d) < 2;
  const what = close
    ? `Both halves came out ${d ? 'almost ' : ''}the same: ${s.recall} of the words that you recalled, and ${s.read} of the words that you read again.`
    : d > 0
      ? `Recalling helped you more: ${s.recall} words against ${s.read}.`
      : `Reading again helped you more: ${s.read} words against ${s.recall}.`;
  const right = close ? guess === 'same' : d > 0 ? guess === 'recall' : guess === 'read';
  const early = s.hours < 12 ? ' You took the test early. The difference grows over days, because words that you only read again are forgotten faster.' : '';
  return `${what} ${right ? 'You guessed that.' : guess === 'read' ? 'You had expected more from reading. Most people do, because reading feels easy.' : guess === 'same' ? 'You had expected no difference.' : 'You had expected more from recalling.'}${early}`;
}

export function parseTrial(text: string | null): Trial | null {
  try {
    const t = JSON.parse(text ?? '') as Trial;
    const list = LISTS[t.list];
    const good =
      !!list &&
      list.every((w) => t.ways[w.word] === 'read' || t.ways[w.word] === 'recall') &&
      Object.keys(t.ways).length === list.length &&
      Number.isFinite(t.learned) &&
      ['read', 'recall', 'same'].includes(t.guess) &&
      (t.tested === undefined || (Number.isFinite(t.tested) && !!t.answers && list.every((w) => typeof t.answers![w.word]?.text === 'string' && typeof t.answers![w.word]!.ok === 'boolean')));
    return good ? t : null;
  } catch {
    return null;
  }
}
