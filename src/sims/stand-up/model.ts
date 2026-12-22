/**
 * An animal that gets up: from a capybara on four legs (t = 0) to a person on two (t = 1).
 * Everything is a point in metres, facing right, with the ground at y = 0.
 */
export type XY = [number, number];
/** A piece of body: a tube through points that each have their own thickness */
export type Tube = [number, number, number][];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const deg = Math.PI / 180;
const go = (p: XY, angle: number, d: number): XY => [p[0] + Math.cos(angle) * d, p[1] + Math.sin(angle) * d];

export type Place = 'brain' | 'neck' | 'back';
export type Word = 'rostral' | 'caudal' | 'dorsal' | 'ventral';
export const WORDS: Word[] = ['rostral', 'caudal', 'dorsal', 'ventral'];

export interface Pose {
  body: Tube[];
  far: Tube[];
  ear: [number, number, number];
  eye: [number, number, number];
  brain: { at: XY; w: number; h: number };
  cerebellum: { at: XY; r: number };
  /** The cord from the brain to its end */
  cord: XY[];
  /** Where the arrows stand */
  spots: Record<Place, XY>;
}

/** Angle of the trunk above the horizontal, in degrees. */
export const lean = (t: number): number => 90 * t;

/** The direction of a word at a place, in degrees; 0 is towards the right, where the animal looks, and 90 is up. */
export function direction(place: Place, word: Word, t: number): number {
  const along = place === 'brain' ? 0 : place === 'neck' ? mix(32, 90, t) : lean(t);
  const turn: Record<Word, number> = { rostral: 0, caudal: 180, dorsal: 90, ventral: 270 };
  return (along + turn[word]) % 360;
}

export function pose(t: number): Pose {
  const th = lean(t) * deg;
  const neckA = mix(32, 88, t) * deg;
  const hip: XY = [mix(-0.95, -0.08, t), mix(0.74, 0.98, t) + 0.05 * Math.sin(Math.PI * t)];
  const L = mix(1.2, 0.49, t);
  const chest = go(hip, th, L * 0.55);
  const shoulder = go(hip, th, L);
  const headAt = go(shoulder, neckA, mix(0.5, 0.29, t));
  const up: XY = [-Math.sin(th), Math.cos(th)];
  const off = (p: XY, d: number): XY => [p[0] + up[0] * d, p[1] + up[1] * d];

  const footY = 0.05;
  const leg = (dx: number): Tube => {
    const foot: XY = [hip[0] + mix(-0.02, 0.0, t) + dx, footY];
    const knee: XY = [(hip[0] + foot[0]) / 2 + mix(0.12, 0.05, t), mix(0.4, 0.52, t)];
    return [
      [hip[0] + dx * 0.3, hip[1] - mix(0.08, 0.04, t), mix(0.27, 0.135, t)],
      [knee[0], knee[1], mix(0.13, 0.085, t)],
      [foot[0], foot[1] + 0.05, mix(0.08, 0.055, t)],
      [foot[0] + mix(0.13, 0.15, t), foot[1], mix(0.06, 0.042, t)],
    ];
  };
  const arm = (dx: number): Tube => {
    const free = Math.min(1, t * 1.6);
    const hand: XY = [shoulder[0] + mix(0.02, 0.2, t) + dx, mix(footY + 0.03, shoulder[1] - 0.6, free)];
    const elbow: XY = [(shoulder[0] + hand[0]) / 2 + mix(-0.06, -0.05, t), (shoulder[1] + hand[1]) / 2 + 0.02];
    const start = off([shoulder[0], shoulder[1]], mix(-0.1, 0, t));
    return [
      [start[0], start[1], mix(0.19, 0.085, t)],
      [elbow[0], elbow[1], mix(0.1, 0.062, t)],
      [hand[0], hand[1], mix(0.075, 0.05, t)],
    ];
  };
  const trunk: Tube = [
    [hip[0], hip[1], mix(0.42, 0.16, t)],
    [chest[0], chest[1], mix(0.45, 0.165, t)],
    [shoulder[0], shoulder[1], mix(0.33, 0.13, t)],
  ];
  const neck: Tube = [
    [shoulder[0], shoulder[1], mix(0.31, 0.09, t)],
    [headAt[0] - mix(0.02, 0.02, t), headAt[1] - mix(0.02, 0.1, t), mix(0.24, 0.075, t)],
  ];
  const skull: Tube = [
    [headAt[0] - mix(0, 0.035, t), headAt[1] + mix(0.02, 0.05, t), mix(0.23, 0.165, t)],
    [headAt[0] + mix(0.12, 0.045, t), headAt[1] + mix(0.01, 0.03, t), mix(0.22, 0.155, t)],
  ];
  const snout: Tube = [
    [headAt[0] + mix(0.1, 0.05, t), headAt[1] - mix(0.02, 0.05, t), mix(0.21, 0.12, t)],
    [headAt[0] + mix(0.46, 0.105, t), headAt[1] - mix(0.05, 0.08, t), mix(0.17, 0.09, t)],
  ];
  const nose: Tube = [
    [headAt[0] + mix(0.5, 0.13, t), headAt[1] + mix(0.02, 0.02, t), mix(0.1, 0.05, t)],
    [headAt[0] + mix(0.52, 0.215, t), headAt[1] + mix(-0.02, -0.015, t), mix(0.1, 0.028, t)],
  ];

  const brainAt: XY = [headAt[0] + mix(-0.01, -0.005, t), headAt[1] + mix(0.09, 0.075, t)];
  const w = mix(0.13, 0.142, t);
  const h = mix(0.078, 0.105, t);
  const cbl: XY = [brainAt[0] - mix(0.13, 0.085, t), brainAt[1] - mix(0.015, 0.1, t)];
  const stem: XY = [brainAt[0] - mix(0.1, 0.02, t), brainAt[1] - mix(0.055, 0.12, t)];
  const back = mix(0.27, 0.085, t);
  const neckBack = go(shoulder, neckA, mix(0.2, 0.12, t));
  const nd = mix(0.17, 0.035, t);
  const cord: XY[] = [
    [brainAt[0], brainAt[1] - h * 0.5],
    stem,
    [neckBack[0] - Math.sin(neckA) * nd, neckBack[1] + Math.cos(neckA) * nd],
    off(shoulder, back),
    off(chest, back + mix(0.05, 0.01, t)),
    off(go(hip, th, L * 0.12), back),
  ];
  return {
    body: [leg(0.06), trunk, neck, skull, snout, nose, arm(0.03)],
    far: [leg(-0.14), arm(mix(0.2, -0.06, t))],
    ear: [headAt[0] - mix(0.12, 0.03, t), headAt[1] + mix(0.2, -0.015, t), mix(0.065, 0.04, t)],
    eye: [headAt[0] + mix(0.2, 0.118, t), headAt[1] + mix(0.1, 0.01, t), mix(0.026, 0.017, t)],
    brain: { at: brainAt, w, h },
    cerebellum: { at: cbl, r: mix(0.05, 0.05, t) },
    cord,
    spots: { brain: brainAt, neck: cord[2], back: off(go(hip, th, L * 0.36), back + mix(0.04, 0.008, t)) },
  };
}

/** The words for a person who stands: they belong to the body, not to the nervous system. */
export const STANDING: { word: string; angle: number }[] = [
  { word: 'anterior', angle: 0 },
  { word: 'superior', angle: 90 },
  { word: 'posterior', angle: 180 },
  { word: 'inferior', angle: 270 },
];

export interface Question {
  t: number;
  place: Place;
  word: Word;
}
export function question(random: () => number, before?: Question): Question {
  const places: Place[] = ['brain', 'back', 'back', 'neck'];
  for (;;) {
    const q: Question = { t: [0, 1, 1][Math.floor(random() * 3)], place: places[Math.floor(random() * 4)], word: WORDS[Math.floor(random() * 4)] };
    if (!before || q.word !== before.word || q.place !== before.place) return q;
  }
}

const WHY: Record<Word, string> = {
  rostral: 'Rostral is the way to the nose: follow the nervous system forwards.',
  caudal: 'Caudal is the way to the tail: follow the nervous system backwards.',
  dorsal: 'Dorsal is the side of the back, where a shark has its dorsal fin.',
  ventral: 'Ventral is the side of the belly.',
};
export function explain(q: Question): string {
  const extra = q.t === 1 && q.place === 'brain' ? (q.word === 'dorsal' ? ' In a human head, this means the top.' : q.word === 'ventral' ? ' In a human head, this means the bottom.' : '') : '';
  return WHY[q.word] + extra;
}
