/** Four small pieces of retina, as cells with places and connections. x runs from 0 to 1, y from 0 (where the light comes from) to 1. */
export type Kind = 'ganglion' | 'amacrine' | 'bipolar' | 'horizontal' | 'cone' | 'rod' | 'pigment';
export type Place = 'edge' | 'fovea' | 'blind' | 'octopus';

export interface Cell {
  kind: Kind;
  x: number;
  y: number;
  /** Indices of the cells that this cell listens to */
  from: number[];
}

export const LAYER: Record<Kind, number> = { ganglion: 0.2, amacrine: 0.33, bipolar: 0.46, horizontal: 0.57, cone: 0.76, rod: 0.76, pigment: 0.95 };

export const ABOUT: Record<Kind, { name: string; text: string }> = {
  ganglion: { name: 'Ganglion cells', text: 'The only cells that leave the eye. Their axons run across the retina to one place and form the optic nerve. There are about a million, for more than a hundred million receptors. They are also the first cells here that fire action potentials.' },
  amacrine: { name: 'Amacrine cells', text: 'They run sideways, between the bipolar and the ganglion cells. There are dozens of types. Some help to notice movement.' },
  bipolar: { name: 'Bipolar cells', text: 'The messengers in the middle: they listen to receptors and talk to ganglion cells. A bipolar cell in the fovea listens to a single cone.' },
  horizontal: { name: 'Horizontal cells', text: 'They run sideways between receptors. Through them, one receptor can quieten its neighbours. This is lateral inhibition, the topic of lesson 6.4.' },
  cone: { name: 'Cones', text: 'About five million. They need a lot of light, and they are fast and precise. Three types of them make colour vision possible.' },
  rod: { name: 'Rods', text: 'About a hundred million. A rod can answer to a single photon. All rods are of one type, so they cannot tell colours apart.' },
  pigment: { name: 'Pigment epithelium', text: 'A dark sheet behind the receptors. It swallows the light that no receptor has caught, brings food, and recycles used pigment. A cat has a mirror here.' },
};

export function build(place: Place): Cell[] {
  const c: Cell[] = [];
  const add = (kind: Kind, x: number, from: number[] = [], y = LAYER[kind]) => c.push({ kind, x, y, from }) - 1;
  if (place === 'octopus') {
    for (let i = 0; i < 22; i++) add('rod', (i + 0.5) / 22, [], 0.3);
    return c;
  }
  if (place === 'edge') {
    // Two teams of rods, each with one ganglion cell, and one lonely cone
    const team = (x0: number, n: number) => {
      const rods = Array.from({ length: n }, (_, i) => add('rod', x0 + i * 0.036));
      const mid = x0 + ((n - 1) * 0.036) / 2;
      const b = [0, 1, 2].map((k) => add('bipolar', mid + (k - 1) * 0.1, rods.slice(Math.floor((k * n) / 3), Math.floor(((k + 1) * n) / 3))));
      const a = add('amacrine', mid + 0.05, []);
      add('ganglion', mid, b);
      return a;
    };
    team(0.05, 11);
    const cone = add('cone', 0.5);
    const b = add('bipolar', 0.5, [cone]);
    add('ganglion', 0.5, [b]);
    team(0.59, 11);
    add('horizontal', 0.3);
    add('horizontal', 0.7);
    return c;
  }
  if (place === 'fovea') {
    // One cone, one bipolar, one ganglion cell. Everything that is not a cone is pushed aside.
    const n = 16;
    for (let i = 0; i < n; i++) {
      const x = 0.24 + (i / (n - 1)) * 0.52;
      const cone = add('cone', x);
      const left = i < n / 2;
      const k = left ? i : n - 1 - i;
      const bx = left ? 0.03 + k * 0.032 : 0.97 - k * 0.032;
      const b = add('bipolar', bx, [cone], LAYER.bipolar + (k % 2) * 0.05);
      add('ganglion', left ? 0.02 + k * 0.03 : 0.98 - k * 0.03, [b], LAYER.ganglion + (k % 2) * 0.07);
    }
    return c;
  }
  // The blind spot: receptors only at the sides, and all axons leave through the hole
  for (const s of [0, 1]) {
    const rods = Array.from({ length: 8 }, (_, i) => add('rod', s ? 0.7 + i * 0.038 : 0.035 + i * 0.038));
    const m = s ? 0.83 : 0.17;
    const b = [0, 1].map((k) => add('bipolar', m + (k - 0.5) * 0.13, rods.slice(k * 4, k * 4 + 4)));
    add('ganglion', m, b);
  }
  return c;
}

/** The receptor that catches a photon at x, or −1 */
export function caught(cells: Cell[], x: number): number {
  let best = -1;
  let d = 0.03;
  cells.forEach((c, i) => {
    if ((c.kind === 'rod' || c.kind === 'cone') && Math.abs(c.x - x) < d) {
      d = Math.abs(c.x - x);
      best = i;
    }
  });
  return best;
}
/** From a receptor to the ganglion cell */
export function route(cells: Cell[], receptor: number): number[] {
  const path = [receptor];
  for (;;) {
    const next = cells.findIndex((c) => c.from.includes(path[path.length - 1]));
    if (next < 0) return path;
    path.push(next);
  }
}
/** Receptors per ganglion cell */
export function sharing(cells: Cell[]): number {
  const count = (k: Kind[]) => cells.filter((c) => k.includes(c.kind)).length;
  return count(['rod', 'cone']) / Math.max(1, count(['ganglion']));
}
