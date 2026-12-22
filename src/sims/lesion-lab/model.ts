/**
 * Seven tests and six deep structures. Each test gives numbers for a healthy volunteer and for a patient who has lost
 * one structure on both sides. The numbers show the pattern that is known from patients and animals; they are not data.
 */
export const LESIONS = ['hippocampus', 'amygdala', 'basal', 'accumbens', 'thalamus', 'hypothalamus'] as const;
export type Lesion = (typeof LESIONS)[number] | 'none';
export const TESTS = ['words', 'skill', 'fear', 'walk', 'climb', 'touch', 'room'] as const;
export type Test = (typeof TESTS)[number];

export interface Bars {
  kind: 'bars';
  bars: { label: string; healthy: number; patient: number }[];
}
export interface Lines {
  kind: 'lines';
  healthy: number[];
  patient: number[];
  lo: number;
  hi: number;
  /** Texts for the two axes */
  x: string;
  y: string;
  marks?: { at: number; to: number; text: string }[];
}
export type Result = (Bars | Lines) & { note: string };

const N = 120;
const line = (f: (t: number) => number) => Array.from({ length: N + 1 }, (_, i) => f(i / N));
/** Sweat on the fingers after each of four tones */
const sweat = (size: number) =>
  line((t) => {
    let y = 0.08 + 0.02 * Math.sin(t * 31);
    for (let k = 0; k < 4; k++) {
      const d = t - (0.1 + k * 0.23);
      if (d > 0) y += size * (1 - k * 0.12) * (d / 0.035) * Math.exp(1 - d / 0.035);
    }
    return y;
  });
export const ROOM = (t: number) => (t < 0.2 ? 20 : t < 0.55 ? 38 : t < 0.9 ? 6 : 20);
function body(steer: number): number[] {
  const out: number[] = [];
  let b = 37;
  for (let i = 0; i <= N; i++) {
    // The room pulls, the body corrects
    b += (ROOM(i / N) - 24) * 0.0075 - (b - 37) * (0.02 + steer);
    out.push(b);
  }
  return out;
}

export function run(test: Test, lesion: Lesion): Result {
  switch (test) {
    case 'words': {
      const h = lesion === 'hippocampus';
      return {
        kind: 'bars',
        bars: [
          { label: '6 digits, at once', healthy: 0.95, patient: 0.95 },
          { label: '10 words, 30 min later', healthy: 0.7, patient: h ? 0.02 : 0.69 },
          { label: 'school years', healthy: 0.85, patient: h ? 0.83 : 0.85 },
        ],
        note: h ? 'does not remember the doctor' : 'remembers the doctor',
      };
    }
    case 'skill': {
      const learns = lesion !== 'basal';
      const f = (rate: number, end: number) => (t: number) => {
        const n = t * 9;
        return end + (26 - end) * Math.exp(-rate * n) * (1 + 0.12 * Math.sin(n * 5));
      };
      return {
        kind: 'lines', healthy: line(f(0.45, 2)), patient: line(learns ? f(0.42, 2.4) : f(0.09, 14)), lo: 0, hi: 30, x: 'three days', y: 'errors',
        note: lesion === 'hippocampus' ? '“I have never done this before.”' : learns ? '“I am getting better!”' : '“It is as hard as on day one.”',
      };
    }
    case 'fear':
      return {
        kind: 'lines', healthy: sweat(0.75), patient: sweat(lesion === 'amygdala' ? 0.03 : 0.72), lo: 0, hi: 1, x: 'four blue lights', y: 'sweat',
        marks: [0, 1, 2, 3].map((k) => ({ at: 0.1 + k * 0.23, to: 0.12 + k * 0.23, text: '' })),
        note: lesion === 'hippocampus' ? '“A blue light? What about it?”' : '“After blue comes the horn.”',
      };
    case 'walk': {
      const go = (start: number, v: number) => (t: number) => Math.max(0, t * 8 - start) * v;
      const slow = lesion === 'basal';
      return { kind: 'lines', healthy: line(go(0.6, 1.25)), patient: line(slow ? go(3.1, 0.42) : go(0.7, 1.22)), lo: 0, hi: 10, x: '8 seconds', y: 'metres', note: slow ? 'tiny steps, bent forward' : 'gets up and walks' };
    }
    case 'climb': {
      const a = lesion === 'accumbens';
      return {
        kind: 'bars',
        bars: [
          { label: 'climbs for chocolate', healthy: 0.8, patient: a ? 0.12 : lesion === 'basal' ? 0.6 : 0.78 },
          { label: 'takes dry bread here', healthy: 0.2, patient: a ? 0.88 : lesion === 'basal' ? 0.4 : 0.22 },
          { label: 'enjoys chocolate', healthy: 0.9, patient: 0.9 },
        ],
        note: a ? 'likes it, but makes no effort' : 'makes an effort',
      };
    }
    case 'touch': {
      const t = lesion === 'thalamus';
      return {
        kind: 'bars',
        bars: [
          { label: 'touch, left hand', healthy: 0.97, patient: t ? 0.08 : 0.96 },
          { label: 'touch, right hand', healthy: 0.97, patient: t ? 0.1 : 0.97 },
          { label: 'smell of coffee', healthy: 0.95, patient: 0.95 },
        ],
        note: t ? 'smells, but does not feel' : 'feels every touch',
      };
    }
    case 'room': {
      const off = lesion === 'hypothalamus';
      return {
        kind: 'lines', healthy: body(0.5), patient: body(off ? 0 : 0.47), lo: 31, hi: 43, x: 'two hours', y: '°C',
        marks: [{ at: 0.2, to: 0.55, text: 'sauna' }, { at: 0.55, to: 0.9, text: 'fridge' }],
        note: off ? 'no sweat, no shivering' : 'sweats, then shivers',
      };
    }
  }
}

/** Is the patient clearly different from the volunteer in this test? */
export function differs(test: Test, lesion: Lesion): boolean {
  const r = run(test, lesion);
  if (r.kind === 'bars') return r.bars.some((b) => Math.abs(b.healthy - b.patient) > 0.3);
  return Math.max(...r.healthy.map((v, i) => Math.abs(v - r.patient[i]))) > (r.hi - r.lo) * 0.2;
}

export const TITLE: Record<Test, string> = {
  words: 'Memory for facts',
  skill: 'Mirror drawing',
  fear: 'Learning to fear',
  walk: 'Get up and walk',
  climb: 'A fence and chocolate',
  touch: 'Eyes closed',
  room: 'Hot room, cold room',
};
export const HOW: Record<Test, string> = {
  words: 'The patient repeats six digits, learns ten words and is asked again after half an hour, and talks about school.',
  skill: 'Three days of mirror drawing. Fewer errors mean that the hand has learned.',
  fear: 'A blue light was followed by a terribly loud horn, several times. Now the light comes alone. Electrodes measure sweat on the fingers.',
  walk: '“Please get up and walk to the door.” How far does the patient get in eight seconds?',
  climb: 'Dry bread lies here. Chocolate lies behind a fence that one has to climb. What does the patient do?',
  touch: 'The patient closes both eyes and says when something touches a hand, and what the smell in the cup is.',
  room: 'First a sauna, then a cold store. A thermometer measures the body, not the room.',
};
export const NAME: Record<Lesion, string> = {
  none: 'nothing',
  hippocampus: 'hippocampus',
  amygdala: 'amygdala',
  basal: 'basal ganglia',
  accumbens: 'nucleus accumbens',
  thalamus: 'thalamus',
  hypothalamus: 'hypothalamus',
};
/** The parts of the 3D model that belong to each lesion */
export const PARTS_OF: Record<Lesion, string[]> = {
  none: [],
  hippocampus: ['hippocampus'],
  amygdala: ['amygdala'],
  basal: ['caudate', 'putamen', 'pallidum'],
  accumbens: ['accumbens'],
  thalamus: ['thalamus', 'lateral-geniculate', 'medial-geniculate'],
  hypothalamus: ['hypothalamus'],
};
export const WHY: Record<Exclude<Lesion, 'none'>, string> = {
  hippocampus: 'New facts and events are gone after a few minutes. Old memories are safe, because they are stored in the cortex by now. Skills and fear are learned elsewhere, so they still grow, but the patient cannot say where they come from.',
  amygdala: 'The patient knows that the horn follows the light and can explain it. The body does not care: no sweat, no fear. The knowledge is there, the alarm is missing.',
  basal: 'The plan is there, but the brake is not released: movements start late and stay small. Skills that need many repetitions are hardly learned.',
  accumbens: 'Chocolate still tastes as good as before. What is gone is the push to do something for it. Liking and wanting are not the same.',
  thalamus: 'Here the part of the thalamus for touch is destroyed on both sides. The skin and the cortex are healthy, but the station between them is closed. Smell still works: it is the one sense with a way around the thalamus.',
  hypothalamus: 'The thermostat is missing. Skin and muscles could sweat and shiver, but nobody gives the order, and the body follows the room.',
};
