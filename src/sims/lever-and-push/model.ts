/**
 * Twelve short dilemmas from a 2 × 2 × 3 design: by lever or with your own hands; the harm is a side effect or
 * the means; two, five or twenty people are saved.
 *
 * The shares for "most people" follow Greene et al. (2009): only the push that is also the means drops far.
 * The line for people with a damaged vmPFC follows the pattern in Koenigs et al. (2007), not exact values.
 */
export type How = 'lever' | 'hands';
export type Role = 'side' | 'means';
export interface Dilemma {
  how: How;
  role: Role;
  saved: number;
}
export const SAVED = [2, 5, 20];
export const SCENES: { how: How; role: Role; name: string }[] = [
  { how: 'lever', role: 'side', name: 'Lever, side effect' },
  { how: 'hands', role: 'side', name: 'Push, side effect' },
  { how: 'lever', role: 'means', name: 'Lever, as a means' },
  { how: 'hands', role: 'means', name: 'Push, as a means' },
];
const CART: Record<number, string> = { 2: 'An ore cart in a mine', 5: 'An empty tram', 20: 'An empty goods train' };
const IT: Record<number, string> = { 2: 'cart', 5: 'tram', 20: 'train' };
const COUNT: Record<number, string> = { 2: 'two', 5: 'five', 20: 'twenty' };

export function story(d: Dilemma): string {
  const it = IT[d.saved];
  const first = `${CART[d.saved]} rolls towards ${COUNT[d.saved]} people who cannot get away.`;
  const then =
    d.how === 'lever'
      ? d.role === 'side'
        ? `You stand next to a lever. If you pull it, the ${it} takes the other track. One person is there.`
        : `One person with a heavy backpack stands on a trapdoor in the bridge. If you pull a lever, the trapdoor opens, and the backpack stops the ${it}.`
      : d.role === 'side'
        ? `The lever for an empty track is at the other end of a narrow bridge. You only get there in time if you push one person aside, and that person falls from the bridge.`
        : `In front of you on the bridge stands one person with a heavy backpack. If you push this person down onto the track, the backpack stops the ${it}.`;
  return `${first} ${then}`;
}
export const deal = (d: Dilemma) => `One person dies, and ${COUNT[d.saved]} are saved.`;

/** How loudly each scene rings the alarm, in units of the counting voice */
const ALARM: Record<How, Record<Role, number>> = { lever: { side: 0.27, means: 1.5 }, hands: { side: 0.6, means: 2.8 } };
export const TYPICAL = 1;
export const VMPFC = 0.55;
/** Share of people who say yes, for a given loudness of the alarm */
export function yes(d: Dilemma, alarm: number): number {
  const counting = 1.03 + 0.6 * Math.log(d.saved);
  return 1 / (1 + Math.exp(-(counting - alarm * ALARM[d.how][d.role])));
}
/** The twelve in a mixed order, never the same scene twice in a row */
export function order(r: () => number): Dilemma[] {
  const all = SCENES.flatMap(({ how, role }) => SAVED.map((saved) => ({ how, role, saved })));
  for (let tries = 0; tries < 400; tries++) {
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    if (all.every((d, i) => i === 0 || d.how !== all[i - 1].how || d.role !== all[i - 1].role)) break;
  }
  return all;
}
export interface Answer {
  d: Dilemma;
  yes: boolean;
}
export interface Report {
  /** Share of yes for the four scenes, in the order of SCENES */
  scene: number[];
  /** Share of yes for two, five and twenty saved */
  saved: number[];
  kind: 'always' | 'never' | 'push' | 'number' | 'means' | 'hands' | 'mixed';
}
export function report(a: Answer[]): Report {
  const share = (f: (d: Dilemma) => boolean) => {
    const q = a.filter((x) => f(x.d));
    return q.length ? q.filter((x) => x.yes).length / q.length : 0;
  };
  const scene = SCENES.map((s) => share((d) => d.how === s.how && d.role === s.role));
  const saved = SAVED.map((n) => share((d) => d.saved === n));
  const total = share(() => true);
  const means = (scene[0] + scene[1] - scene[2] - scene[3]) / 2;
  const hands = (scene[0] + scene[2] - scene[1] - scene[3]) / 2;
  const number = saved[2] - saved[0];
  const others = (scene[0] + scene[1] + scene[2]) / 3;
  const kind =
    total === 1
      ? 'always'
      : total === 0
        ? 'never'
        : number >= 0.5 && number > means && number > hands
          ? 'number'
          : others - scene[3] >= 0.5 && means < 0.8 && hands < 0.8 && scene[2] >= 0.6
            ? 'push'
            : means >= 0.5 && means >= hands
              ? 'means'
              : hands >= 0.5
                ? 'hands'
                : others - scene[3] >= 0.3
                  ? 'push'
                  : 'mixed';
  return { scene, saved, kind };
}
