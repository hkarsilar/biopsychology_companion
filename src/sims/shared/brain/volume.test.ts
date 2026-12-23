import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { hint, hit, nearest, TARGETS, ways, address, type Point } from '../../brain-slicer/model';
import { unpack } from './load';
import { colorOf } from './palette';
import { codeOf, idOf, infoOf, PARTS, REGIONS, WHITE } from './regions';
import { BrainVolume, pointIn, WINDOW } from './volume';

const raw = gunzipSync(readFileSync(new URL('./data/volume.bin', import.meta.url)));
const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(new Uint8Array(raw));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));

describe('the model brain', () => {
  it('has a name, a job and a colour for every part', () => {
    for (const id of [...REGIONS.map((r) => r.id), ...PARTS]) {
      const code = codeOf(id);
      expect(idOf(code)).toBe(id);
      expect(infoOf(code)?.job.length).toBeGreaterThan(10);
      expect(colorOf(code)).toMatch(/^#/);
    }
    expect(infoOf(WHITE)?.name).toBe('White matter');
    expect(codeOf(infoOf(WHITE)!.id)).toBe(WHITE);
    expect(infoOf(0)).toBeNull();
  });

  it('is empty outside, and has fluid, grey and white matter inside', () => {
    expect(vol.toneAt(0, 0, 120)).toBe(0);
    expect(vol.toneAt(30, -20, 30)).toBeGreaterThan(200);
    expect(vol.toneAt(8, -16, 8)).toBeGreaterThan(80);
    expect(vol.toneAt(8, -16, 8)).toBeLessThan(200);
  });

  it('puts the big landmarks where an atlas has them', () => {
    const where: [string, Point][] = [
      ['thalamus', [10, -18, 8]],
      ['thalamus', [-10, -18, 8]],
      ['cerebellum', [25, -62, -35]],
      ['pons', [4, -26, -32]],
      ['caudate', [13, 14, 10]],
      ['putamen', [26, 4, 4]],
      ['hippocampus', [27, -22, -14]],
      ['amygdala', [23, -4, -18]],
    ];
    for (const [id, p] of where) expect(nearest(vol, p, id).distance, id).toBeLessThan(5);
  });

  it('turns a place in a slice into a point: your left is the left of the brain', () => {
    expect(pointIn('coronal', -20, 0, 0)).toEqual([WINDOW.coronal[0], -20, WINDOW.coronal[3]]);
    expect(pointIn('sagittal', 5, 0, 1)).toEqual([5, 80, -76]);
  });
});

describe('finding your way', () => {
  it('names directions from the point where you are', () => {
    expect(ways([0, 0, 0], [30, 10, -5]).map((w) => w.word)).toEqual(['lateral', 'anterior', 'ventral']);
    expect(ways([-40, 0, 0], [-10, 0, 0])).toEqual([{ word: 'medial', mm: 30 }]);
    expect(hint([0, 0, 0], [0, -60, 6])).toBe('Go much more posterior, and a little more dorsal.');
    expect(hint([1, 1, 1], [1, 2, 1])).toBe('You are nearly touching it.');
  });

  it('gives an address', () => {
    expect(address([-24, -18, -16])).toBe('24 mm lateral, on the left · 18 mm posterior · 16 mm ventral');
    expect(address([1, 0, 30])).toBe('on the midline · 30 mm dorsal');
  });

  it('can always lead you to the target', () => {
    for (const t of TARGETS)
      for (const start of [[40, 20, 20], [-30, -50, 0]] as Point[]) {
        const { at, distance } = nearest(vol, start, t.id);
        expect(distance).toBeLessThan(160);
        expect(hit(vol, at, t.id), t.id).toBe(true);
      }
  });
});
