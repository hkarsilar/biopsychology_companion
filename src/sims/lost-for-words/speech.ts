/**
 * What becomes of a sentence when a part of the language network is damaged. The rules are simple: they show the
 * pattern of each aphasia, not a real person. Random choices come from the sentence itself, so that the same
 * sentence always comes out in the same way.
 */
export type Damage = 'none' | 'broca' | 'wernicke' | 'bundle' | 'both';

const SMALL = new Set(
  'a an the this that these those is are was were am be been being has have had do does did will would can could shall should may might must to of in on at by for with from into onto over under about and or but so because if then than as it its he she they we i you him her them us me my your his their our there here not no very just too also who which what when where while until up down out off'.split(' '),
);
const FILLERS = ['you know', 'I mean', 'well', 'as they say'];
const ENDS = ['and that is how they always do.', 'and I was the other one, yes.', 'so we did it with the long ones.', 'and then it was all the same.'];
/** Words of the same kind, for a slip in meaning */
const NEIGHBOURS: Record<string, string> = {
  dog: 'cat', cat: 'dog', boy: 'girl', girl: 'boy', woman: 'uncle', man: 'aunt', mother: 'brother', cup: 'spoon', tea: 'soup', coffee: 'bread', kettle: 'bucket', table: 'chair', chair: 'lamp', house: 'garden', kitchen: 'station', water: 'milk', bread: 'butter', apple: 'pear', cake: 'cheese', bike: 'boat', bicycle: 'tram', car: 'train', train: 'bus', rain: 'snow', sun: 'moon', morning: 'winter', yesterday: 'tomorrow', door: 'window', window: 'roof', key: 'comb', bird: 'fish', fish: 'horse', capybara: 'elephant', pond: 'mountain', grass: 'sand', shop: 'church', market: 'school', friend: 'doctor', doctor: 'baker', telephone: 'clock', book: 'newspaper',
};
const START = 'b bl d dr f fl g gr k kl m n p pl r s st t tr v z'.split(' ');
const MIDDLE = 'a e i o u ai ee oo ar er in on um'.split(' ');
const LAST = 'ber del fin ket len mer nick pel ram sel tick ven zim'.split(' ');

export function seeded(text: string): () => number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}'\s-]/gu, ' ').split(/\s+/).filter(Boolean);
const pick = <T>(list: readonly T[], r: () => number) => list[Math.floor(r() * list.length)];
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** An invented word that sounds as if it could exist */
function nonsense(r: () => number): string {
  return pick(START, r) + pick(MIDDLE, r) + pick(LAST, r);
}
/** Verbs that lose an e before -ed and -ing */
const E_VERBS = new Set('bak mak danc driv writ rid chas mov liv lov clos smil us hop tak giv com hav leav chang phon arriv invit car tast shar bit hid shin stor sav wav believ receiv notic decid explor escap promis wast wip rac lik hat vot tun nam plac serv solv practis danc increas arrang imagin'.split(' '));
/** Take the endings off a verb, very roughly */
function stem(w: string): string {
  if (/(?:ss|us|is)$/.test(w)) return w;
  if (/[^aeiou]ied$/.test(w)) return w.slice(0, -3) + 'y';
  const m = w.match(/^(.*[aeiouy].*)(?:ing|ed)$/);
  if (!m || m[1].length < 2) return w;
  return E_VERBS.has(m[1]) ? m[1] + 'e' : undouble(m[1]);
}
const undouble = (w: string) => (/([bdgmnprt])\1$/.test(w) ? w.slice(0, -1) : w);
const ONSET = /(?:[bcdfgpt]r|[bcfgps]l|s[cklmnptw]|st?r|ch|sh|th|wh|qu|[bcdfghjklmnpqrstvwxyz])$/;
/** Two sounds of a word change places: kettle becomes tekkle, market becomes karmet. */
export function slip(word: string, r: () => number, from = 0): string {
  const m = word.match(/^(.*?)([bcdfghjklmnpqrstvwxz]+|^y)([aeiouy]+)([^aeiouy]+)([aeiouy].*)$/);
  if (from > 0 && m) return m[1] + m[2] + m[3] + slip(m[4] + m[5], r, from - 1);
  if (!m) {
    const rest = word.replace(/^[^aeiouy]+/, '');
    let first = pick(START, r);
    if (first + rest === word) first = first === 'k' ? 't' : 'k';
    return first + rest;
  }
  const [, before, a, vowel, middle, end] = m;
  const double = middle.match(/^(.)\1(.*)$/);
  const own = a.match(ONSET)![0];
  const head = before + a.slice(0, a.length - own.length);
  if (double) return head + double[1] + vowel + (own.length === 1 ? own + own : own) + double[2] + end;
  const other = middle.match(ONSET)![0];
  return head + other + vowel + middle.slice(0, middle.length - other.length) + own + end;
}
/** Tidy up: capital letters and commas */
function tidy(s: string, end = '.'): string {
  const t = s.replace(/\bi\b/g, 'I').replace(/\s+,/g, ',').replace(/,(?:\s*,)+/g, ',').trim();
  return cap(t) + (/[.…?!]$/.test(t) ? '' : end);
}

export interface Said {
  text: string;
  /** Words per minute. A healthy speaker says about 150. */
  speed: number;
}
/** Say this sentence on your own. */
export function speak(sentence: string, damage: Damage): Said {
  const list = words(sentence);
  const r = seeded(`${sentence}|${damage}`);
  if (!list.length) return { text: '…', speed: 0 };
  if (damage === 'none') return { text: sentence.trim(), speed: 150 };
  if (damage === 'both') return { text: 'Tan… tan… tan.', speed: 15 };
  if (damage === 'broca') {
    const content = list.filter((w) => !SMALL.has(w));
    const keep = (content.length ? content : list.slice(-1)).map(stem);
    return { text: tidy(keep.map((w, i) => (i && r() < 0.35 ? `uh… ${w}` : w)).join('… ')), speed: 40 };
  }
  if (damage === 'bundle') {
    let slips = 0;
    const out = list.map((w) => {
      if (SMALL.has(w) || w.length < 5 || r() > 0.45 || slips > 1) return w;
      slips++;
      return `${slip(w, r)}, no, ${w}`;
    });
    return { text: tidy(out.join(' ')), speed: 110 };
  }
  const out: string[] = [];
  list.forEach((w, i) => {
    if (SMALL.has(w)) out.push(w);
    else {
      const base = stem(w);
      const end = base !== w && /(?:ing|ed)$/.test(w) ? w.match(/(ing|ed)$/)![0] : '';
      const x = r();
      out.push(x < 0.42 ? (NEIGHBOURS[base] ?? nonsense(r)) + (NEIGHBOURS[base] ? '' : end) : x < 0.85 ? nonsense(r) + end : w);
    }
    if (i > 1 && i < list.length - 1 && r() < 0.17) out.push(`, ${pick(FILLERS, r)},`);
  });
  out.push(pick(ENDS, r));
  return { text: tidy(out.join(' ')), speed: 170 };
}

/** Repeat what the doctor says. */
export function repeat(sentence: string, damage: Damage): Said {
  const list = words(sentence);
  const r = seeded(`${sentence}|again|${damage}`);
  if (damage !== 'bundle' || !list.length) return speak(sentence, damage);
  // The sound does not get across, but the meaning does: tries, corrections and other words
  const long = [...list].sort((a, b) => b.length - a.length)[0];
  const out: string[] = [];
  for (const w of list) {
    if (w === long && w.length > 4) out.push(`${slip(w, r)}… no… ${slip(w, r, 1)}…`);
    else if (!SMALL.has(w) && w.length > 4 && r() < 0.6) out.push(slip(w, r));
    else out.push(w);
  }
  return { text: tidy(out.join(' ')) + ' I know what you said, but it comes out wrong.', speed: 70 };
}

export interface Order {
  text: string;
  /** What a patient does who understands only the easy words */
  easy: string;
  right: string;
  lost: string;
  /** Needs grammar, not only the words */
  hard: boolean;
}
export const ORDERS: Order[] = [
  { text: 'Close your eyes.', right: 'closes both eyes', easy: 'closes both eyes', lost: 'smiles and nods', hard: false },
  { text: 'Point to the door.', right: 'points to the door', easy: 'points to the door', lost: 'looks at the doctor’s hand and says “yes, yes”', hard: false },
  { text: 'The lion was chased by the goat. Who was running away?', right: 'says or shows: the lion', easy: 'shows the goat, because lions usually chase goats', lost: 'starts to talk about something else', hard: true },
];
export function obey(o: Order, damage: Damage): { what: string; ok: boolean } {
  if (damage === 'wernicke' || damage === 'both') return { what: o.lost, ok: false };
  if (damage === 'broca' && o.hard) return { what: o.easy, ok: false };
  return { what: o.right, ok: true };
}

/** The way of a word through the brain when it is repeated, and where it stops. */
export const ROUTE = ['ear', 'wernicke', 'bundle', 'broca', 'mouth'] as const;
export function reaches(damage: Damage): number {
  return damage === 'wernicke' || damage === 'both' ? 1 : damage === 'bundle' ? 2 : damage === 'broca' ? 3 : 4;
}
export const NAME: Record<Damage, [string, string]> = {
  none: ['No damage', 'Speaking, understanding and repeating all work.'],
  broca: ['Broca’s aphasia', 'Slow speech with few small words. The words that come make sense, and simple questions are understood.'],
  wernicke: ['Wernicke’s aphasia', 'Fast and fluent speech with wrong and invented words. The patient does not understand well, and often does not notice.'],
  bundle: ['Conduction aphasia', 'Speaking and understanding are quite good. Repeating is hard, and sounds change places.'],
  both: ['Global aphasia', 'Nearly nothing gets in or out. Large strokes of the left middle cerebral artery do this.'],
};
