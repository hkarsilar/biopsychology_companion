import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../shared/brain/load';
import { AXES, BOX, type View } from '../shared/brain/views';
import { codeOf } from '../shared/brain/regions';
import { bodyAt, spotAt, TASKS, touch, type Side } from './responses';

const pic = (view: View) => {
  const raw = gunzipSync(readFileSync(new URL(`../shared/brain/data/${view}.bin`, import.meta.url)));
  const { head, body } = unpack<{ w: number; h: number }>(new Uint8Array(raw));
  const [w, h] = [head.w >> 1, head.h >> 1];
  return { w, h, codes: body.subarray(0, w * h) };
};
describe('touching the cortex', () => {
  it('moves the body on the other side, foot at the top and tongue at the bottom', () => {
    expect(touch(codeOf('motor'), -10, 48, 'right', 'lateral')).toMatchObject({ kind: 'move', side: 'left', part: 'hand' });
    expect(touch(codeOf('somatosensory'), -30, 60, 'left', 'medial')).toMatchObject({ kind: 'feel', side: 'right', part: 'leg' });
    expect(bodyAt(2, false)).toBe('tongue');
    expect(bodyAt(75, false)).toBe('hip');
  });
  it('puts the upper half of the view on the lower lip of the fissure, and the other side', () => {
    expect(spotAt(-85, -6, 'left')[0]).toBeGreaterThan(0);
    expect(spotAt(-85, -6, 'left')[1]).toBeGreaterThan(0);
    expect(spotAt(-85, 12, 'right')[1]).toBeLessThan(0);
    expect(Math.hypot(...spotAt(-101, 3, 'left'))).toBeLessThan(Math.hypot(...spotAt(-70, 3, 'left')));
  });
  it('stops speech only on the left', () => {
    expect(touch(codeOf('broca'), 15, 10, 'left', 'lateral')!.kind).toBe('stop');
    expect(touch(codeOf('broca'), 15, 10, 'right', 'lateral')!.kind).toBe('none');
  });
  it('can solve every task somewhere in the three pictures', () => {
    const views = ['lateral', 'medial', 'bottom'] as const;
    const pics = Object.fromEntries(views.map((v) => [v, pic(v)]));
    for (const t of TASKS) {
      let n = 0;
      for (const v of views)
        for (const hemi of ['left', 'right'] as Side[]) {
          const p = pics[v];
          for (let q = 0; q < p.codes.length; q += 3) {
            const c = p.codes[q];
            if (!c || c > 62) continue;
            const across = 80 - ((q % p.w) / p.w) * (BOX.hi[1] - BOX.lo[1]);
            const up = 84 - (Math.floor(q / p.w) / p.h) * (BOX.hi[2] - BOX.lo[2]);
            const a = touch(c, across, v === 'bottom' ? -30 : up, hemi, v);
            if (a && t.done(a)) n++;
          }
        }
      expect(n, t.text).toBeGreaterThan(60);
    }
    expect(AXES.lateral[0][1]).toBe(-1);
  });
});
