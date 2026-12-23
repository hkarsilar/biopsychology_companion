/**
 * A person from the front with the two ways of touch and pain to the cortex.
 * The patient's right side is on the left of the picture, as for a doctor who stands in front of them.
 */
export type Spot = 'face' | 'hand' | 'trunk' | 'foot';
export type Side = 'R' | 'L';
export type Sense = 'touch' | 'pain';
export const SPOTS: Spot[] = ['face', 'hand', 'trunk', 'foot'];
export const FIG_W = 420;
export const FIG_H = 640;
const MID = 210;

export interface Node {
  x: number;
  y: number;
  /** Everything that can be damaged here */
  site: string;
  synapse?: boolean;
}
const other = (s: Side): Side => (s === 'R' ? 'L' : 'R');
/** Picture x for a place `d` to the side of the midline */
export const at = (side: Side, d: number): number => MID + (side === 'R' ? -d : d);

const NERVE: Record<Spot, [number, number][]> = {
  face: [[25, 122], [16, 137]],
  hand: [[158, 372], [140, 330], [112, 262], [74, 204], [30, 196]],
  trunk: [[44, 286], [30, 278]],
  foot: [[52, 618], [50, 520], [46, 440], [30, 366]],
};
export const ENTRY: Record<Spot, number> = { face: 136, hand: 196, trunk: 274, foot: 352 };
const CORTEX: Record<Spot, [number, number]> = { face: [43, 62], hand: [31, 40], trunk: [18, 30], foot: [7, 26] };
/** Where the body is touched */
export const spotAt = (spot: Spot, side: Side): [number, number] => [at(side, NERVE[spot][0][0]), NERVE[spot][0][1]];
export const MEDULLA = 160;
export const PONS = 134;
export const THALAMUS = 90;

/** All stations from the skin to the cortex. */
export function route(spot: Spot, side: Side, sense: Sense): Node[] {
  const far = other(side);
  const P = (s: Side, d: number, y: number, site: string, synapse = false): Node => ({ x: at(s, d), y, site, synapse });
  const out = NERVE[spot].map(([d, y], i) => P(side, d, y, i === 0 ? `tip-${spot}-${side}` : `nerve-${spot}-${side}`));
  const top = [P(far, 12, THALAMUS, `thalamus-${far}`, true), P(far, CORTEX[spot][0], CORTEX[spot][1], `s1-${spot}-${far}`, true)];
  const y = ENTRY[spot];
  if (spot === 'face') {
    if (sense === 'touch') return [...out, P(side, 11, PONS, `pons-${side}`, true), P(far, 5, PONS - 14, `lemniscus-${far}`), ...top];
    // Pain from the face first goes down into the medulla
    return [...out, P(side, 13, PONS + 4, `side-pons-${side}`), P(side, 13, MEDULLA + 8, `side-medulla-${side}`, true), P(far, 9, MEDULLA - 2, `cross-medulla`), P(far, 9, PONS, `up-face-${far}`), ...top];
  }
  if (sense === 'touch') {
    // Up on the same side at the back of the cord, and across in the medulla
    const up = [P(side, 4.5, y - 8, `back-${side}`), P(side, 4.5, 214, `back-neck-${side}`)].filter((n) => n.y <= y);
    return [...out, ...up, P(side, 4.5, MEDULLA + 4, `back-medulla-${side}`, true), P(far, 4.5, MEDULLA - 12, `lemniscus-${far}`), ...top];
  }
  // Across at once, and up at the side of the cord
  return [...out, P(side, 7, y - 2, `horn-${spot}-${side}`, true), P(side, 0, y - 9, `cross-${spot}`), P(far, 11, y - 18, `side-cord-${far}`), P(far, 11, MEDULLA + 6, `side-medulla-${far}`), P(far, 10, PONS, `side-pons-${far}`), ...top];
}

/** Does the news arrive? Otherwise: the index of the first broken station. */
export function broken(r: Node[], damage: (site: string) => boolean): number {
  return r.findIndex((n) => damage(n.site));
}

export const TOUCH = '#0068a8';
export const PAIN = '#c4500a';

/** The person, the cord and the brain. The canvas is already scaled to FIG_W × FIG_H. */
export function drawPerson(c: CanvasRenderingContext2D): void {
  const skin = '#ecd3c4';
  const limb = (pts: number[][], wide: number, col = skin) => {
    c.strokeStyle = col;
    c.lineWidth = wide;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.stroke();
  };
  for (const s of ['R', 'L'] as const) {
    limb([[at(s, 76), 214], [at(s, 112), 290], [at(s, 143), 348]], 34);
    limb([[at(s, 145), 350], [at(s, 152), 372]], 30);
    for (const [d, y] of [[143, 398], [153, 402], [163, 398]]) limb([[at(s, 152), 374], [at(s, d), y]], 9);
    limb([[at(s, 142), 354], [at(s, 131), 374]], 9);
    limb([[at(s, 38), 390], [at(s, 45), 490], [at(s, 48), 596]], 54);
    limb([[at(s, 49), 604], [at(s, 55), 618]], 40);
  }
  c.fillStyle = skin;
  c.beginPath();
  c.moveTo(MID - 88, 214);
  c.quadraticCurveTo(MID - 80, 190, MID - 28, 186);
  c.lineTo(MID + 28, 186);
  c.quadraticCurveTo(MID + 80, 190, MID + 88, 214);
  c.quadraticCurveTo(MID + 66, 300, MID + 68, 404);
  c.lineTo(MID - 68, 404);
  c.quadraticCurveTo(MID - 66, 300, MID - 88, 214);
  c.fill();
  limb([[MID, 160], [MID, 196]], 48);
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(MID, 88, 60, 78, 0, 0, 7);
  c.fill();
  // Brain, brainstem and cord
  c.fillStyle = '#fbf3df';
  c.strokeStyle = '#a99a7c';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(MID, 20);
  c.bezierCurveTo(MID + 34, 12, MID + 58, 38, MID + 52, 74);
  c.bezierCurveTo(MID + 50, 104, MID + 26, 112, MID + 18, 114);
  c.lineTo(MID + 19, 142);
  c.quadraticCurveTo(MID + 17, 168, MID + 15, 182);
  c.lineTo(MID + 14, 356);
  c.quadraticCurveTo(MID + 8, 376, MID, 380);
  c.quadraticCurveTo(MID - 8, 376, MID - 14, 356);
  c.lineTo(MID - 15, 182);
  c.quadraticCurveTo(MID - 17, 168, MID - 19, 142);
  c.lineTo(MID - 18, 114);
  c.bezierCurveTo(MID - 26, 112, MID - 50, 104, MID - 52, 74);
  c.bezierCurveTo(MID - 58, 38, MID - 34, 12, MID, 20);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(MID, 20);
  c.lineTo(MID, 62);
  c.stroke();
  // The two halves of the thalamus
  c.fillStyle = '#ead9b0';
  for (const s of ['R', 'L'] as const) {
    c.beginPath();
    c.ellipse(at(s, 12), THALAMUS, 10, 7.5, s === 'R' ? -0.5 : 0.5, 0, 7);
    c.fill();
    c.stroke();
  }
}

/** Draw a way from its first station to a point in between (`to` counts stations, 2.5 is halfway between the third and the fourth). */
export function drawRoute(c: CanvasRenderingContext2D, r: Node[], color: string, width: number, from = 0, to = r.length - 1): [number, number] {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const p = (t: number): [number, number] => {
    const i = Math.max(0, Math.min(r.length - 2, Math.floor(t)));
    const f = Math.max(0, Math.min(1, t - i));
    return [r[i].x + (r[i + 1].x - r[i].x) * f, r[i].y + (r[i + 1].y - r[i].y) * f];
  };
  c.beginPath();
  c.moveTo(...p(from));
  for (let i = Math.ceil(from); i <= Math.floor(to); i++) c.lineTo(r[i].x, r[i].y);
  const end = p(to);
  c.lineTo(...end);
  c.stroke();
  return end;
}
