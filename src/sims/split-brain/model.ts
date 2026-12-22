/**
 * Two words, one left and one right of a dot. Which half of the brain knows what, and which answers are possible?
 * The rules follow the experiments with split-brain patients by Sperry, Gazzaniga and others since the 1960s.
 */
export type Word = 'sun' | 'flower' | 'tooth' | 'brush' | 'star' | 'fish' | 'butter' | 'fly';
export type Card = Word | 'sunflower' | 'toothbrush' | 'starfish' | 'butterfly';
export type Half = 'left' | 'right';
/** Who answers: the voice, or one of the hands */
export type Way = 'voice' | 'left-hand' | 'right-hand';

export const WORDS: Word[] = ['sun', 'flower', 'tooth', 'brush', 'star', 'fish', 'butter', 'fly'];
/** The cards on the table, in two rows */
export const CARDS: Card[] = ['fish', 'tooth', 'sunflower', 'star', 'butter', 'toothbrush', 'butterfly', 'sun', 'brush', 'starfish', 'flower', 'fly'];
const COMPOUND: Partial<Record<Word, [Word, Card]>> = { sun: ['flower', 'sunflower'], tooth: ['brush', 'toothbrush'], star: ['fish', 'starfish'], butter: ['fly', 'butterfly'] };
export const compound = (l: Word | null, r: Word | null): Card | null => (l && r && COMPOUND[l]?.[0] === r ? COMPOUND[l]![1] : null);

export interface Show {
  left: Word | null;
  right: Word | null;
  /** Is the corpus callosum cut? */
  cut: boolean;
  /** How long the words stay on the screen, in ms */
  ms: number;
}
/** After about this time the eyes have moved to a word, and then it falls on both halves */
export const EYES_MOVE = 200;
export const eyesMove = (s: Show) => s.ms > EYES_MOVE;

/** What a half of the brain knows. `ways` says how it got there. */
export function knows(s: Show, half: Half): { left: Word | null; right: Word | null } {
  const all = !s.cut || eyesMove(s);
  return { left: all || half === 'right' ? s.left : null, right: all || half === 'left' ? s.right : null };
}
/** The voice sits in the left half; each hand belongs to the half on the other side */
export const bossOf = (way: Way): Half => (way === 'left-hand' ? 'right' : 'left');

export interface Answer {
  way: Way;
  half: Half;
  /** The card that the hand takes, or the word that is said */
  card: Card | null;
  guess: boolean;
  say: string;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function answer(s: Show, way: Way): Answer {
  const half = bossOf(way);
  const k = knows(s, half);
  const both = compound(k.left, k.right);
  const card = both ?? (way === 'left-hand' ? (k.left ?? k.right) : (k.right ?? k.left));
  if (way === 'voice') {
    const say = both ? `${cap(both)}!` : k.left && k.right ? (k.left === k.right ? `${cap(k.left)}, twice.` : `${cap(k.left)} and ${k.right}.`) : card ? `${cap(card)}.` : 'Nothing. Only a flash of light, perhaps.';
    return { way, half, card, guess: !card, say };
  }
  if (card) return { way, half, card, guess: false, say: '' };
  // This half has seen nothing. The hand takes any card, but never tells more than that.
  const seen = [s.left, s.right];
  const from = CARDS.filter((c) => !seen.includes(c as Word));
  const pick = from[(WORDS.indexOf((s.left ?? s.right ?? 'sun') as Word) * 5 + (way === 'left-hand' ? 2 : 7)) % from.length];
  return { way, half, card: pick, guess: true, say: '' };
}

const PAIR: Record<string, string> = {
  'flower+sun': 'A flower needs sun, of course.',
  'sun+tooth': 'Clean teeth shine like the sun.',
  'brush+sun': 'You can paint a sun with a brush.',
  'star+sun': 'Well, the sun is a star.',
  'fish+sun': 'You go fishing when the sun shines.',
  'butter+sun': 'Butter melts in the sun.',
  'fly+sun': 'Flies come out when it is sunny.',
  'flower+tooth': 'You bring flowers to a friend with toothache.',
  'brush+flower': 'You brush the pollen off the flower.',
  'flower+star': 'The flower looks a bit like a star.',
  'fish+flower': 'A flower for the table, and then we eat the fish.',
  'butter+flower': 'I was thinking of buttercups.',
  'flower+fly': 'The fly sits on the flower.',
  'brush+tooth': 'You need a brush for your teeth.',
  'star+tooth': 'The dentist gives you a gold star.',
  'fish+tooth': 'Some fish have terrible teeth.',
  'butter+tooth': 'Butter is soft. Good for a bad tooth.',
  'fly+tooth': 'A fly has no teeth, so I gave it one.',
  'brush+star': 'You need a brush to paint a star.',
  'brush+fish': 'You clean the fish tank with a brush.',
  'brush+butter': 'You spread the butter with a brush, for baking.',
  'brush+fly': 'To chase the fly away.',
  'fish+star': 'Fishing under the stars. Lovely.',
  'butter+star': 'You need butter for star-shaped biscuits.',
  'fly+star': 'I would love to fly to the stars.',
  'butter+fish': 'You fry the fish in butter.',
  'fish+fly': 'You catch a fish with a fly.',
  'butter+fly': 'Flies love butter.',
};
/** The patient explains why the left hand took a card. Only the left half can speak, and it only knows its own word. */
export function reason(s: Show): string {
  const hand = answer(s, 'left-hand');
  const voice = answer(s, 'voice');
  if (hand.guess) return 'No idea. I just took one.';
  if (hand.card === voice.card) return 'Because that is what I read.';
  if (voice.guess) return 'I do not know. My hand just went there.';
  if (!s.cut || eyesMove(s)) return `I read ${s.left} and ${s.right}, so I took one of them.`;
  return PAIR[[hand.card, voice.card].sort().join('+')] ?? 'They go well together.';
}

export interface Round extends Show {
  way: Way;
}
export const ROUNDS: Round[] = [
  { left: 'star', right: 'fish', cut: true, ms: 100, way: 'voice' },
  { left: 'star', right: 'fish', cut: true, ms: 100, way: 'left-hand' },
  { left: 'tooth', right: null, cut: true, ms: 100, way: 'voice' },
  { left: 'tooth', right: null, cut: true, ms: 100, way: 'left-hand' },
  { left: 'butter', right: 'fly', cut: false, ms: 100, way: 'left-hand' },
  { left: 'sun', right: 'flower', cut: true, ms: 800, way: 'voice' },
  { left: null, right: 'brush', cut: true, ms: 100, way: 'left-hand' },
  { left: 'flower', right: 'sun', cut: true, ms: 100, way: 'right-hand' },
];
/** Possible answers for a round: 'none' means "nothing" for the voice and "any card" for a hand */
export function choices(r: Round): (Card | 'none')[] {
  const c = compound(r.left, r.right);
  return [...new Set([r.left, r.right, c].filter((x): x is Card => !!x)), 'none'];
}
export function truth(r: Round): Card | 'none' {
  const a = answer(r, r.way);
  return a.guess || !a.card ? 'none' : a.card;
}
