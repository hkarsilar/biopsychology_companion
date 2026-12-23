/** After the loss of a hand: which touch is felt where? A strip of S1 with fixed labels and moving inputs. */
export type Site = 'forehead' | 'lip' | 'chin' | 'cheek' | 'chest' | 'shoulder' | 'stump' | 'other';
export const FINGER = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger'];
export interface Place {
  id: Site;
  name: string;
  /** On the drawing, 360 by 340 */
  x: number;
  y: number;
  /** Own place on the strip, 0 to 1 */
  own: number;
  /** Finger that this place reaches in the empty part, and after how many weeks */
  into?: number;
  after?: number;
}
/** Parts of the strip: [name, from, to]. The label belongs to the cortex and does not change. */
export const STRIP: { id: 'face' | 'hand' | 'arm' | 'trunk'; name: string; from: number; to: number }[] = [
  { id: 'face', name: 'face', from: 0, to: 0.32 },
  { id: 'hand', name: 'hand', from: 0.32, to: 0.68 },
  { id: 'arm', name: 'arm', from: 0.68, to: 0.87 },
  { id: 'trunk', name: 'trunk', from: 0.87, to: 1 },
];
export const PLACES: Place[] = [
  { id: 'forehead', name: 'Forehead', x: 165, y: 54, own: 0.06 },
  { id: 'lip', name: 'Lip', x: 165, y: 127, own: 0.29, into: 0, after: 1 },
  { id: 'chin', name: 'Chin', x: 165, y: 150, own: 0.24, into: 1, after: 3 },
  { id: 'cheek', name: 'Cheek', x: 196, y: 108, own: 0.18, into: 2, after: 8 },
  { id: 'shoulder', name: 'Shoulder', x: 254, y: 205, own: 0.8, into: 3, after: 6 },
  { id: 'stump', name: 'Upper arm', x: 279, y: 258, own: 0.72, into: 4, after: 2 },
  { id: 'chest', name: 'Chest', x: 165, y: 262, own: 0.94 },
  { id: 'other', name: 'Right hand', x: 28, y: 316, own: 0 },
];
/** Middle of each finger's piece of the strip */
export const fingerAt = (f: number): number => 0.32 + ((f + 0.5) / 5) * 0.36;
/** How far have the neighbours moved in? Parts of the strip, from the face and from the arm. */
export function moved(weeks: number): { face: number; arm: number } {
  const g = (after: number) => Math.max(0, Math.min(1, weeks / after));
  const step = 0.36 / 5;
  return { face: step * (g(1) + Math.max(0, Math.min(1, (weeks - 1) / 2)) + Math.max(0, Math.min(1, (weeks - 3) / 5))), arm: step * (g(2) + Math.max(0, Math.min(1, (weeks - 2) / 4))) };
}
export function felt(p: Place, weeks: number): number | null {
  return p.into !== undefined && weeks >= p.after! ? p.into : null;
}

/** The mirror box: how open is the hand that is not there, and how much does it hurt (0 to 10)? */
export class Phantom {
  open = 0.05;
  step(dt: number, seen: number | null): void {
    // It follows what the eyes see. Without a picture, it slowly closes again.
    const goal = seen ?? 0.05;
    this.open += (goal - this.open) * (1 - Math.exp(-dt / (seen === null ? 2.6 : 0.35)));
  }
  get pain(): number {
    return 1.5 + 6.5 * (1 - this.open) ** 1.6;
  }
}
