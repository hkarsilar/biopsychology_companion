/**
 * What happens when a weak current touches a place on the cortex of an awake patient. After the reports of
 * Penfield and of later surgeons; put together from scratch and simplified.
 */
import { idOf, infoOf, regionOf } from '../shared/brain/regions';

export type Side = 'left' | 'right';
export type Body = 'toes' | 'leg' | 'hip' | 'trunk' | 'shoulder' | 'arm' | 'hand' | 'thumb' | 'eye' | 'lips' | 'jaw' | 'tongue';
export type Kind = 'move' | 'feel' | 'see' | 'hear' | 'stop' | 'word' | 'will' | 'face' | 'colour' | 'motion' | 'scene' | 'taste' | 'none';

export interface Answer {
  kind: Kind;
  region: string;
  regionId: string;
  part?: Body;
  /** Side of the body or of the view */
  side?: Side;
  /** What the patient says */
  say: string;
  /** What you see from outside, and why */
  why: string;
  /** Place in the visual field, -1 to 1, up is positive */
  spot?: [number, number];
}

const NAMES: Record<Body, string> = { toes: 'toes', leg: 'leg', hip: 'hip', trunk: 'back', shoulder: 'shoulder', arm: 'arm', hand: 'hand', thumb: 'thumb', eye: 'eyelid', lips: 'lips', jaw: 'jaw', tongue: 'tongue' };
const plural = new Set<Body>(['toes', 'lips']);
/** From the midline over the top and down the side: heights in mm on the outside of the brain. */
const STRIP: [number, Body][] = [[72, 'hip'], [67, 'trunk'], [62, 'shoulder'], [55, 'arm'], [44, 'hand'], [36, 'thumb'], [30, 'eye'], [19, 'lips'], [12, 'jaw'], [-99, 'tongue']];

/** Which part of the body a place on the motor or touch strip belongs to. */
export function bodyAt(z: number, medial: boolean): Body {
  if (medial) return z < 58 ? 'toes' : 'leg';
  return STRIP.find(([from]) => z >= from)![1];
}
export const across = (s: Side): Side => (s === 'left' ? 'right' : 'left');

/** Where in the view a place of V1 lies: the back of the area looks at the middle, the lower lip at the upper half. */
export function spotAt(y: number, z: number, hemi: Side): [number, number] {
  const out = Math.min(1, Math.max(0.05, (y + 102) / 36));
  const up = Math.min(1, Math.max(-1, (3 - z) / 11));
  const r = 0.12 + 0.8 * out;
  const a = up * 1.25;
  return [(hemi === 'left' ? 1 : -1) * Math.cos(a) * r, Math.sin(a) * r];
}

export function touch(code: number, y: number, z: number, hemi: Side, view: 'lateral' | 'medial' | 'bottom'): Answer | null {
  const id = idOf(code);
  const info = infoOf(code);
  if (!id || !info || !regionOf(id)) return null;
  const other = across(hemi);
  const base = { region: info.name, regionId: id };
  const none = (say: string, why: string): Answer => ({ ...base, kind: 'none', say, why });
  const part = bodyAt(z, view === 'medial');
  const it = plural.has(part) ? 'They' : 'It';
  switch (id) {
    case 'motor':
      return {
        ...base, kind: 'move', part, side: other,
        say: `My ${other} ${NAMES[part]} just moved. I did not do that. You did!`,
        why: `The ${other} ${NAMES[part]} ${plural.has(part) ? 'twitch' : 'twitches'}. The current starts the same axons that the brain uses to give orders to the muscles.`,
      };
    case 'somatosensory':
      return {
        ...base, kind: 'feel', part, side: other,
        say: `A tingling in my ${other} ${NAMES[part]}. ${it} did not move.`,
        why: `Nobody touched the ${NAMES[part]}. The brain cannot tell a current in this place from a message that comes from the skin.`,
      };
    case 'premotor':
      return { ...base, kind: 'move', part: 'arm', side: other, say: `My whole ${other} arm went up, as if I wanted to grab something.`, why: 'Not a twitch, but a piece of an action with several joints. This area prepares movements.' };
    case 'sma':
      return { ...base, kind: 'will', part: 'hand', side: other, say: `I feel an urge to move my ${other} hand. I have not moved it, have I?`, why: 'The hand is still. With a stronger current it would really move.' };
    case 'v1':
      return {
        ...base, kind: 'see', side: other, spot: spotAt(y, z, hemi),
        say: `A little star, on the ${other}. Now it is gone.`,
        why: 'Such a flash is called a phosphene. Move the electrode a few millimetres, and the star jumps to another place.',
      };
    case 'visual-association':
      return { ...base, kind: 'see', side: other, spot: [other === 'left' ? -0.5 : 0.5, 0.15], say: 'Something is turning there. Shapes, more than a dot.', why: 'One step after V1, the flashes get larger and more complex.' };
    case 'v4':
      return { ...base, kind: 'colour', side: other, say: 'Everything on that side has a tint, a kind of blue.', why: 'V4 is important for colour. People with damage here can see the world in grey.' };
    case 'mt':
      return { ...base, kind: 'motion', side: other, say: 'The picture drifts, although nothing moves.', why: 'MT works on movement. A famous patient lost this area on both sides, and tea looked frozen when she poured it.' };
    case 'fusiform':
      return hemi === 'right'
        ? { ...base, kind: 'face', say: 'Your face just changed! Your nose moved to the left. You are somebody else.', why: 'Only faces change, not the tie and not the wall. This was reported by a patient with an electrode on the right side.' }
        : none('Nothing special. Maybe your face looked a bit strange.', 'For faces, the right side is usually more important than the left.');
    case 'auditory':
      return { ...base, kind: 'hear', side: other, say: `A buzzing, more in my ${other} ear.`, why: 'Simple sounds such as buzzing or knocking. Most of this area is hidden inside the lateral fissure.' };
    case 'broca':
      return hemi === 'left'
        ? { ...base, kind: 'stop', say: '…', why: 'The counting stops in the middle and goes on when the current is off. The patient says later: “I knew what I wanted to say, but nothing came.”' }
        : none('Nothing. Eleven, twelve…', 'In most people, language is on the left. Try the same place there.');
    case 'wernicke':
      return hemi === 'left'
        ? { ...base, kind: 'word', say: 'That is a… you put tea in it… no, I do not have the word.', why: 'Asked to name a cup, the patient cannot find the word. In most people this area helps to connect sounds with meaning.' }
        : none('I hear you well. That is a cup.', 'In most people, language is on the left. Try the same place there.');
    case 'temporal':
      return { ...base, kind: 'scene', say: 'It is as if I have been here before. And I hear a tune, far away.', why: 'Most patients feel nothing here. A few of Penfield’s reported scenes and voices, many of them people with epilepsy that began in this lobe.' };
    case 'inferior-parietal':
      return { ...base, kind: 'will', part: 'hand', side: other, say: hemi === 'right' ? 'I want to move my left hand.' : 'I wanted to move my right hand. Did I?', why: 'With more current, patients even believed that they had moved, although every muscle was still.' };
    case 'parahippocampal':
      return { ...base, kind: 'scene', say: 'I see a railway station. The one where I grew up, I think.', why: 'This area is busy with places. One patient described scenes like these.' };
    case 'orbitofrontal':
      return { ...base, kind: 'taste', say: 'A strange smell. Or a taste?', why: 'Smell and taste come together here.' };
    case 'anterior-cingulate':
      return { ...base, kind: 'will', say: 'As if I drive into a storm. And I know that I will get through.', why: 'Two patients described this: a coming challenge, and the will to go on.' };
    case 'prefrontal':
      return none('No. Did you do something?', 'Large parts of the cortex are silent. That does not mean that they do nothing. They have no single muscle, no single feeling and no single place in the view.');
    default:
      return none('Nothing at all.', 'The patient notices nothing. This is the most common answer outside the primary areas.');
  }
}

export interface Task {
  text: string;
  hint: string;
  done: (a: Answer) => boolean;
}
export const TASKS: Task[] = [
  { text: 'Make the left hand move.', hint: 'Orders cross to the other side. Look in front of the central sulcus, about halfway down.', done: (a) => a.kind === 'move' && a.side === 'left' && (a.part === 'hand' || a.part === 'thumb') && a.regionId === 'motor' },
  { text: 'Make the patient see a flash on the right.', hint: 'Primary visual cortex is hidden. Look at the midline.', done: (a) => a.kind === 'see' && a.side === 'right' },
  { text: 'Make the patient feel something in the left foot.', hint: 'Touch lies behind the central sulcus. The leg hangs over the edge, into the midline.', done: (a) => a.kind === 'feel' && a.side === 'left' && (a.part === 'toes' || a.part === 'leg') },
  { text: 'Stop the counting.', hint: 'Speech, on the side that has it in most people.', done: (a) => a.kind === 'stop' },
  { text: 'Make the right corner of the mouth twitch.', hint: 'Low on the motor strip, close to the lateral fissure.', done: (a) => a.kind === 'move' && a.side === 'right' && (a.part === 'lips' || a.part === 'jaw') },
  { text: 'Make the patient hear something.', hint: 'The upper edge of the temporal lobe.', done: (a) => a.kind === 'hear' },
  { text: 'Change my face, but not my tie.', hint: 'Look at the brain from below, on the side that is better with faces.', done: (a) => a.kind === 'face' },
  { text: 'Make the patient want to move, without a movement.', hint: 'There are two places: one in front of the leg area at the midline, and one low in the parietal lobe.', done: (a) => a.kind === 'will' && a.part === 'hand' },
];
