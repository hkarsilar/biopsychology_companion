/** Twelve pairs of cranial nerves, eleven simple tests, and a patient with one damaged nerve. */
export type Side = 'right' | 'left';
export type Kind = 'senses' | 'moves' | 'both';

export interface Nerve {
  n: number;
  roman: string;
  name: string;
  kind: Kind;
  job: string;
}
export const NERVES: Nerve[] = [
  { n: 1, roman: 'I', name: 'Olfactory', kind: 'senses', job: 'Smell.' },
  { n: 2, roman: 'II', name: 'Optic', kind: 'senses', job: 'Sight.' },
  { n: 3, roman: 'III', name: 'Oculomotor', kind: 'moves', job: 'Most eye movements, the upper lid, and making the pupil small.' },
  { n: 4, roman: 'IV', name: 'Trochlear', kind: 'moves', job: 'One small muscle: turns the eye down when it looks towards the nose.' },
  { n: 5, roman: 'V', name: 'Trigeminal', kind: 'both', job: 'Feeling in the face, and the muscles for chewing.' },
  { n: 6, roman: 'VI', name: 'Abducens', kind: 'moves', job: 'One muscle: turns the eye outwards.' },
  { n: 7, roman: 'VII', name: 'Facial', kind: 'both', job: 'Expressions of the face, tears and saliva, and taste at the front of the tongue.' },
  { n: 8, roman: 'VIII', name: 'Vestibulocochlear', kind: 'senses', job: 'Hearing and balance.' },
  { n: 9, roman: 'IX', name: 'Glossopharyngeal', kind: 'both', job: 'Feeling and taste at the back of the tongue, and part of swallowing.' },
  { n: 10, roman: 'X', name: 'Vagus', kind: 'both', job: 'Throat and voice, and then the long way down: heart, lungs, stomach and gut.' },
  { n: 11, roman: 'XI', name: 'Accessory', kind: 'moves', job: 'Lifting the shoulders and turning the head.' },
  { n: 12, roman: 'XII', name: 'Hypoglossal', kind: 'moves', job: 'The tongue.' },
];

export type Test = 'smell' | 'read' | 'light' | 'follow' | 'touch' | 'smile' | 'whisper' | 'bitter' | 'aah' | 'shrug' | 'tongue';
export const TESTS: { id: Test; name: string }[] = [
  { id: 'smell', name: 'Coffee under the nose' },
  { id: 'read', name: 'Read with one eye' },
  { id: 'light', name: 'Light in the eyes' },
  { id: 'follow', name: 'Follow my finger' },
  { id: 'touch', name: 'Cotton on the cheek' },
  { id: 'smile', name: 'Smile and close your eyes' },
  { id: 'whisper', name: 'Whisper at the ear' },
  { id: 'bitter', name: 'A bitter drop, far back' },
  { id: 'aah', name: 'Say “aah”' },
  { id: 'shrug', name: 'Lift your shoulders' },
  { id: 'tongue', name: 'Show your tongue' },
];

export interface Patient {
  /** 1 to 12, or 0 for a healthy one */
  nerve: number;
  side: Side;
}
export interface Finding {
  text: string;
  bad: boolean;
}

const FINE: Record<Test, string> = {
  smell: 'Smells the coffee with both nostrils.',
  read: 'Reads the letters with each eye.',
  light: 'Both pupils get small, whichever eye gets the light.',
  follow: 'Both eyes follow the finger in all directions.',
  touch: 'Feels the cotton on both cheeks, and bites firmly.',
  smile: 'Both sides of the face move.',
  whisper: 'Hears the whisper with both ears.',
  bitter: 'Tastes the drop on both sides.',
  aah: 'The roof of the mouth rises evenly, and the voice is clear.',
  shrug: 'Both shoulders go up.',
  tongue: 'The tongue comes out straight.',
};

export function finding(test: Test, p: Patient): Finding {
  const S = p.side;
  const O = S === 'left' ? 'right' : 'left';
  const bad: Partial<Record<Test, string>> =
    ({
      1: { smell: `Smells nothing with the ${S} nostril.` },
      2: { read: `With the ${S} eye alone, everything is dark.`, light: `Light in the ${S} eye: nothing happens. Light in the ${O} eye: both pupils get small.` },
      3: { light: `The ${S} pupil stays large, whichever eye gets the light.`, follow: `The ${S} eye hangs down and out, and the lid droops. It moves only outwards.` },
      4: { follow: `The ${S} eye does not go down when it looks towards the nose.` },
      5: { touch: `Feels nothing on the ${S} cheek, and bites weakly on this side.` },
      6: { follow: `The ${S} eye does not go outwards.` },
      7: { smile: `The ${S} side of the face does not move, and the eye stays open.` },
      8: { whisper: `Hears nothing with the ${S} ear, and feels dizzy.` },
      9: { bitter: `Tastes and feels nothing on the ${S} side.` },
      10: { aah: `The roof of the mouth hangs down on the ${S}, and the voice is hoarse.` },
      11: { shrug: `The ${S} shoulder stays down.` },
      12: { tongue: `The tongue points to the ${S}, the weak side.` },
    } as Record<number, Partial<Record<Test, string>>>)[p.nerve] ?? {};
  return bad[test] ? { text: bad[test]!, bad: true } : { text: FINE[test], bad: false };
}

export interface Verdict {
  right: boolean;
  text: string;
}
/** Judge a diagnosis by the tests that were done so far. */
export function judge(guess: number, p: Patient, done: Test[]): Verdict {
  const g = NERVES[guess - 1];
  if (guess === p.nerve) {
    const seen = done.filter((t) => finding(t, p).bad);
    if (!seen.length) return { right: true, text: `Yes, it is the ${p.side} ${g.name.toLowerCase()} nerve (${g.roman}). But you guessed: none of your tests has shown it yet.` };
    return { right: true, text: `Yes: the ${p.side} ${g.name.toLowerCase()} nerve (${g.roman}). ${g.job}` };
  }
  for (const t of done) {
    const expected = finding(t, { nerve: guess, side: p.side });
    const real = finding(t, p);
    if (expected.text === real.text) continue;
    const name = TESTS.find((x) => x.id === t)!.name;
    if (expected.bad && !real.bad) return { right: false, text: `Not the ${g.name.toLowerCase()} nerve. Then “${name}” would have gone wrong, and it was fine.` };
    if (!expected.bad) return { right: false, text: `The ${g.name.toLowerCase()} nerve does not explain the result of “${name}”.` };
    return { right: false, text: `Close. With the ${g.name.toLowerCase()} nerve, “${name}” would look different. Read the result again.` };
  }
  return { right: false, text: 'It is a different one, but your tests so far cannot tell. Do some more.' };
}

/**
 * Where an eye looks when both want to look at (x, y); each from -1 to 1, x to the right of the picture and y down.
 * `out` is the direction away from the nose in the picture: -1 for the eye on the left of the picture.
 */
export function gaze(x: number, y: number, out: 1 | -1, broken: number): [number, number] {
  const o = x * out;
  if (broken === 3) return [out * Math.max(0.55, o), 0.45];
  if (broken === 6) return [out * Math.min(-0.12, o), y];
  if (broken === 4) return [x, o < 0.1 ? Math.min(y, -0.15 + 0.35 * Math.max(0, o + 0.1)) - 0.05 : y];
  return [x, y];
}
