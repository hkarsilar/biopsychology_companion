/** Divides the cortex into areas: every area grows from its seeds and prefers to stop at a furrow. */
import { REGIONS } from '../../src/sims/shared/brain/regions.ts';
import { SULCI, type Folds } from './folds.ts';
import { neighbours, type Mesh } from './mesh.ts';
import { inHole } from './structures.ts';

const WALLS: Record<string, number> = { central: 90, 'parieto-occipital': 60, lateral: 60, 'lateral, front': 90, calcarine: 0, precentral: 30, 'precentral, lower': 30, postcentral: 30, cingulate: 40, 'superior temporal': 14, callosal: 90 };

export interface Areas {
  /** Index into REGIONS, or -1 in the middle, where there is no cortex */
  region: Int16Array;
  /** 0 anterior, 1 middle, 2 posterior cerebral artery */
  artery: Uint8Array;
}

export function areas(m: Mesh, f: Folds): Areas {
  const { start, list } = neighbours(m);
  const region = new Int16Array(m.n).fill(-1);
  const cost = new Float64Array(m.n).fill(Infinity);
  const wall = SULCI.map((s) => WALLS[s.name] ?? 8);
  const heap: [number, number][] = [];
  const push = (c: number, i: number) => {
    heap.push([c, i]);
    let k = heap.length - 1;
    while (k) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[k][0] <= heap[c][0]) break;
        [heap[c], heap[k]] = [heap[k], heap[c]];
        k = c;
      }
    }
    return top;
  };
  REGIONS.forEach((r, k) => {
    for (const s of r.seeds) {
      let best = -1;
      let score = Infinity;
      for (let i = 0; i < m.n; i++) {
        const d = Math.hypot(m.pos[i * 3] - s[0], m.pos[i * 3 + 1] - s[1], m.pos[i * 3 + 2] - s[2]) + Math.max(0, -f.height[i]) * 3;
        if (d < score) {
          score = d;
          best = i;
        }
      }
      if (score > 14) console.warn(`${r.id}: seed ${s} lies ${score.toFixed(1)} mm from the surface`);
      cost[best] = 0;
      region[best] = k;
      push(0, best);
    }
  });
  while (heap.length) {
    const [c, i] = pop();
    if (c > cost[i]) continue;
    for (let q = start[i]; q < start[i + 1]; q++) {
      const j = list[q];
      const d = Math.hypot(m.pos[i * 3] - m.pos[j * 3], m.pos[i * 3 + 1] - m.pos[j * 3 + 1], m.pos[i * 3 + 2] - m.pos[j * 3 + 2]);
      const w = f.major[j] >= 0 ? wall[f.major[j]] : 0;
      const e = c + d * (1 + 5 * Math.exp(-((f.aside[j] / 1.7) ** 2)) + w);
      if (e < cost[j]) {
        cost[j] = e;
        region[j] = region[i];
        push(e, j);
      }
    }
  }
  const artery = new Uint8Array(m.n);
  for (let i = 0; i < m.n; i++) {
    const [x, y, z] = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
    if (m.nor[i * 3] < -0.5 && x < 9 && inHole(y, z)) region[i] = -1;
    const wobble = 2.5 * Math.sin(y / 7) + 2 * Math.sin(z / 5 + y / 11);
    const r = region[i] < 0 ? '' : REGIONS[region[i]].id;
    // Behind the parieto-occipital furrow, and along the underside of the temporal lobe
    const behind = y < -74 - 0.55 * z * (z > 0 ? -0.35 : 0) + wobble * 0.6 && x < 30 + wobble;
    const under = z < -4 && m.nor[i * 3 + 2] < -0.35 && y < -4 && x < 47 + wobble;
    if (r === 'v1' || r === 'v4' || behind || under || r === 'fusiform' || (r === 'parahippocampal' && y < -8) || (z < 0 && y < -45 && x < 40)) artery[i] = 2;
    else if ((x < 19 + wobble && z > 20) || (m.nor[i * 3] < -0.4 && x < 10) || (x < 14 + wobble * 0.5 && y > 30)) artery[i] = 0;
    else artery[i] = 1;
  }
  return { region, artery };
}
