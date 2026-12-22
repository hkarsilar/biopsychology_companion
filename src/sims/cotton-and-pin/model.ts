import { broken, route, SPOTS, type Sense, type Side, type Spot } from '../shared/pathways';

/** Seven places where the ways of touch and pain can be interrupted, and what a doctor finds with cotton and a pin. */
export type Place = 'tips' | 'arm' | 'back' | 'middle' | 'medulla' | 'thalamus' | 'cortex';
export interface Case {
  id: Place;
  /** What the button says */
  name: string;
  hits: (site: string) => boolean;
  /** Middle of the damage in the picture, for the red marks */
  marks: [number, number, number][];
  story: string;
  why: string;
}
const X = 210;
export const CASES: Case[] = [
  {
    id: 'tips',
    name: 'The ends of the longest nerves',
    hits: (s) => /^tip-(foot|hand)/.test(s),
    marks: [
      [X - 52, 612, 17],
      [X + 52, 612, 17],
      [X - 156, 366, 14],
      [X + 156, 366, 14],
    ],
    story: 'A man has had diabetes for twenty years. He says that he walks as if on cotton wool.',
    why: 'The longest fibres die first, from their ends. So it begins at the feet, then come the hands, on both sides, like socks and gloves. Cotton and pin fail together, because all kinds of fibres run in the same nerve.',
  },
  {
    id: 'arm',
    name: 'One nerve in the arm',
    hits: (s) => /^(tip|nerve)-hand-R/.test(s),
    marks: [[X - 112, 262, 16]],
    story: 'A woman fell asleep on the sofa, with one arm over its back. Now one hand is not hers any more.',
    why: 'Only one limb, and in it both senses. Below the cord, everything travels in one cable. The nerve was only squeezed, and it will recover within some weeks.',
  },
  {
    id: 'back',
    name: 'The back of the spinal cord',
    hits: (s) => /^back-(neck-)?[RL]$/.test(s),
    marks: [
      [X, 204, 9],
      [X, 264, 9],
      [X, 336, 9],
    ],
    story: 'A student has inhaled laughing gas from balloons, every weekend for a year. In the dark, she falls over her own feet.',
    why: 'Laughing gas destroys vitamin B12, and without it the myelin in the dorsal columns falls apart. Touch and position travel there. Pain has another way, so the pin is still sharp everywhere. The face has its own entrance higher up.',
  },
  {
    id: 'middle',
    name: 'The middle of the cord, in the neck',
    hits: (s) => s === 'cross-hand',
    marks: [[X, 188, 9]],
    story: 'A cook has burns on both hands and cannot say when they happened. He can feel every grain of salt.',
    why: 'A fluid-filled hole grows in the middle of the cord. Just there, the pain fibres of both hands cross. Touch goes up at the back and does not cross here. The fibres from the feet have crossed long before, and go past the hole.',
  },
  {
    id: 'medulla',
    name: 'One side of the medulla',
    hits: (s) => s === 'side-medulla-R',
    marks: [[X - 12, 166, 9]],
    story: 'A man woke up dizzy. In the shower, the water feels warm on one side of the body and like nothing on the other. When he shaves, half of the face does not feel it properly.',
    why: 'The strangest pattern of all: the face on one side, the body on the other, and only pain and temperature. In the side of the medulla, the pain fibres of the body have already crossed, and those of the face have not yet.',
  },
  {
    id: 'thalamus',
    name: 'The thalamus, on one side',
    hits: (s) => s === 'thalamus-L',
    marks: [[X + 12, 90, 13]],
    story: 'A woman of seventy sat down to breakfast, and within a minute one half of her body was as if switched off.',
    why: 'Everything from the opposite half, from the face to the foot, cotton and pin. The thalamus is the only place where all these ways come so close together that one small stroke hits them all.',
  },
  {
    id: 'cortex',
    name: 'S1, the place of the hand',
    hits: (s) => s === 's1-hand-L',
    marks: [[X + 31, 40, 12]],
    story: 'A violinist cannot find the keys in her bag any more, unless she looks.',
    why: 'Only the opposite hand, and mostly the fine things. The pin still hurts, because pain reaches several other parts of the brain. But she cannot say well where it was, and she cannot recognise a key by touch.',
  },
];
export type Finding = 'yes' | 'no' | 'vague';
export function test(c: Case | null, spot: Spot, side: Side, sense: Sense): Finding {
  if (!c) return 'yes';
  const r = route(spot, side, sense);
  const i = broken(r, c.hits);
  if (i < 0) return 'yes';
  // Pain does not need S1 in order to hurt
  return sense === 'pain' && r[i].site.startsWith('s1') ? 'vague' : 'no';
}
export const SIDES: Side[] = ['R', 'L'];
/** All sixteen findings as one string, to compare patterns */
export const pattern = (c: Case | null): string => (['touch', 'pain'] as const).map((q) => SPOTS.map((s) => SIDES.map((d) => test(c, s, d, q)[0]).join('')).join(' ')).join(' | ');
/** What the patient says */
export function reply(c: Case | null, spot: Spot, side: Side, sense: Sense): string {
  const f = test(c, spot, side, sense);
  if (sense === 'touch') return f === 'yes' ? '“Yes, something soft.”' : '“Have you started?”';
  if (f === 'yes') return '“Ouch.”';
  if (f === 'vague') return '“That hurts, but I could not say where.”';
  return test(c, spot, side, 'touch') === 'yes' ? '“You touched me. It is not sharp.”' : '“Nothing.”';
}
