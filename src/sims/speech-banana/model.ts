/**
 * The speech banana: which parts of speech a given hearing loss leaves behind.
 *
 * An audiogram plots the quietest sound a person can hear at each frequency, in decibels
 * hearing level: 0 dB HL is the average threshold of a healthy young adult, so the numbers
 * are how much louder than normal a sound has to be. Ordinary speech sits in a banana-shaped
 * patch on that chart, and a loss that dips into the patch removes some speech sounds and
 * leaves others.
 */

/** The frequencies a clinical audiogram tests, in hertz. */
export const FREQS = [250, 500, 1000, 2000, 4000, 8000] as const;
export type Loss = Record<number, number>;

export const MAX_DB = 100;
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

const curve = (vals: number[]): Loss => Object.fromEntries(FREQS.map((f, i) => [f, vals[i] ?? 0]));

export const PRESETS: Record<string, Loss> = {
  /** A healthy young adult */
  normal: curve([5, 5, 5, 5, 10, 10]),
  /** Age-related loss: gentle at the bottom, steep at the top */
  age: curve([15, 20, 25, 40, 55, 70]),
  /** Years of loud machinery or loud music: a notch at 4 kHz that recovers at 8 */
  noise: curve([10, 10, 15, 30, 60, 40]),
  /** Something wrong in the middle ear: the same loss at every frequency */
  conductive: curve([45, 45, 45, 45, 45, 45]),
  /** Severe loss of the hair cells */
  severe: curve([60, 70, 80, 85, 90, 95]),
};

/** One speech sound, at the frequency it mostly lives at and the level it has in conversation. */
export interface Sound {
  label: string;
  hz: number;
  db: number;
}

/**
 * Where the sounds of English sit, roughly, in an ordinary conversation at a metre or so.
 * These positions come from the familiar-sounds audiogram used in audiology clinics; they
 * are a teaching summary of many measurements, not a measurement of any one voice.
 */
export const SPEECH: Sound[] = [
  { label: 'm', hz: 300, db: 32 },
  { label: 'u', hz: 350, db: 38 },
  { label: 'o', hz: 400, db: 40 },
  { label: 'n', hz: 450, db: 32 },
  { label: 'e', hz: 500, db: 38 },
  { label: 'a', hz: 600, db: 40 },
  { label: 'i', hz: 650, db: 36 },
  { label: 'd', hz: 700, db: 32 },
  { label: 'b', hz: 750, db: 32 },
  { label: 'l', hz: 800, db: 34 },
  { label: 'r', hz: 900, db: 34 },
  { label: 'g', hz: 1100, db: 30 },
  { label: 'v', hz: 1200, db: 26 },
  { label: 'j', hz: 1500, db: 28 },
  { label: 'p', hz: 1700, db: 26 },
  { label: 'ch', hz: 2200, db: 26 },
  { label: 'sh', hz: 2500, db: 26 },
  { label: 'k', hz: 3000, db: 24 },
  { label: 't', hz: 3300, db: 24 },
  { label: 'z', hz: 3800, db: 24 },
  { label: 'f', hz: 4500, db: 22 },
  { label: 's', hz: 5500, db: 22 },
  { label: 'th', hz: 6500, db: 20 },
];

/** The threshold at any frequency, interpolated between the tested points on a log axis. */
export function threshold(loss: Loss, hz: number): number {
  const f = clamp(hz, FREQS[0]!, FREQS[FREQS.length - 1]!);
  for (let i = 1; i < FREQS.length; i++) {
    const lo = FREQS[i - 1]!;
    const hi = FREQS[i]!;
    if (f <= hi) {
      const t = Math.log(f / lo) / Math.log(hi / lo);
      return (loss[lo] ?? 0) + t * ((loss[hi] ?? 0) - (loss[lo] ?? 0));
    }
  }
  return loss[FREQS[FREQS.length - 1]!] ?? 0;
}

/** Whether a speech sound carries over this loss. */
export const audible = (loss: Loss, s: Sound): boolean => s.db >= threshold(loss, s.hz);

export const missing = (loss: Loss): Sound[] => SPEECH.filter((s) => !audible(loss, s));

/** The four-frequency average audiologists use to put a loss in a category. */
export function average(loss: Loss): number {
  const four = [500, 1000, 2000, 4000];
  return four.reduce((a, f) => a + (loss[f] ?? 0), 0) / four.length;
}

export function category(loss: Loss): string {
  const a = average(loss);
  if (a <= 25) return 'within the normal range';
  if (a <= 40) return 'a mild loss';
  if (a <= 55) return 'a moderate loss';
  if (a <= 70) return 'a moderately severe loss';
  if (a <= 90) return 'a severe loss';
  return 'a profound loss';
}

/** How steeply the loss falls from the low frequencies to the high ones. */
export function slope(loss: Loss): number {
  return ((loss[4000] ?? 0) + (loss[8000] ?? 0)) / 2 - ((loss[250] ?? 0) + (loss[500] ?? 0)) / 2;
}

const DIGRAPHS = ['sh', 'ch', 'th', 'ng'];

/** Split a word into the pieces the speech table knows about, keeping the original letters. */
export function pieces(word: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < word.length) {
    const two = word.slice(i, i + 2);
    if (DIGRAPHS.includes(two.toLowerCase())) {
      out.push(two);
      i += 2;
    } else {
      out.push(word[i]!);
      i += 1;
    }
  }
  return out;
}

/** A sentence as it arrives through this loss: what is lost comes out as an underscore. */
export function through(text: string, loss: Loss): string {
  const gone = new Set(missing(loss).map((s) => s.label));
  return text
    .split(' ')
    .map((word) =>
      pieces(word)
        .map((p) => {
          const key = p.toLowerCase();
          if (!/[a-z]/.test(key[0] ?? '')) return p;
          if (!SPEECH.some((s) => s.label === key)) return p;
          return gone.has(key) ? '_'.repeat(p.length) : p;
        })
        .join(''),
    )
    .join(' ');
}

/** Two sentences chosen so that one survives a high-frequency loss and the other does not. */
export const SENTENCES = ['Mom made a big ball', 'She sells thin fish and chips'];

export function say(loss: Loss): string {
  const gone = missing(loss);
  const a = average(loss);
  const s = slope(loss);
  const shape = s > 25 ? 'The loss is far worse at the top, which is the usual shape for age and for noise.' : s < -10 ? 'The loss is worse at the bottom, which points at the middle ear rather than the hair cells.' : 'The loss is about the same at every frequency, which points at the middle ear rather than the hair cells.';
  if (gone.length === 0) return `An average of ${a.toFixed(0)} decibels, ${category(loss)}. Every sound of speech is still above the line. ${shape}`;
  const list = gone.map((g) => g.label).join(', ');
  return `An average of ${a.toFixed(0)} decibels, ${category(loss)}. ${gone.length} speech ${gone.length === 1 ? 'sound falls' : 'sounds fall'} below the line: ${list}. ${shape}`;
}
