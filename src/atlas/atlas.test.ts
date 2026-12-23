import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../sims/shared/brain/load';
import { readMeshes, type MeshHead } from '../sims/shared/brain/meshes';
import { BrainVolume } from '../sims/shared/brain/volume';
import { centreOf, idAt } from './cuts';
import { count, wordsOf } from './mentions';
import { ALL_IDS, atlasInfo, ATLAS_IDS, GROUPS, isCortex, lookAt, PLACES } from './places';
import { search, words, type Entry } from './search';
import { extraShapes, ROUND } from './shapes';
import { before, lost, TASKS } from './tasks';

const data = (file: string) => new Uint8Array(gunzipSync(readFileSync(new URL(`../sims/shared/brain/data/${file}`, import.meta.url))));
const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(data('volume.bin'));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));
const model = readMeshes(unpack<MeshHead>(data('meshes.bin')));
const shapes = [...model, ...extraShapes(model)];

const dir = new URL('../content/atlas/', import.meta.url);
const texts = new Map(readdirSync(dir).map((f) => [f.replace(/\.md$/, ''), readFileSync(new URL(f, dir), 'utf8')]));
const list = (text: string, key: string) =>
  (new RegExp(`^${key}: \\[(.*)\\]$`, 'm').exec(text)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
const links = (text: string, key: 'in' | 'out') => [...((new RegExp(`^${key}:\\n((?:  - .*\\n)+)`, 'm').exec(text)?.[1] ?? '').matchAll(/to: ([\w-]+)/g))].map((m) => m[1]);
const entries: Entry[] = ATLAS_IDS.map((id) => {
  const t = texts.get(id)!;
  return { id, name: atlasInfo(id).name, job: atlasInfo(id).job, also: list(t, 'also'), find: list(t, 'find'), in: links(t, 'in'), out: links(t, 'out') };
});

describe('the parts of the atlas', () => {
  it('has every part of the model once, and a page for each', () => {
    expect([...ATLAS_IDS].sort()).toEqual([...ALL_IDS].sort());
    expect(new Set(ATLAS_IDS).size).toBe(ATLAS_IDS.length);
    expect([...texts.keys()].sort()).toEqual([...ATLAS_IDS].sort());
    expect(new Set(GROUPS.map((g) => g.id)).size).toBe(GROUPS.length);
  });

  it('has a shape for every part, so that no arrow begins in the middle of nowhere', () => {
    for (const id of ATLAS_IDS) expect(shapes.some((m) => m.id === id && m.pos.length > 0), id).toBe(true);
    for (const id of Object.keys(ROUND)) expect(model.some((m) => m.id === id), id).toBe(false);
  });

  it('puts the cross of the three cuts inside the part', () => {
    for (const id of ATLAS_IDS) expect(idAt(vol, centreOf(vol, id)), id).toBe(id);
  });

  it('has spots that lie in the tissue where the cuts have them', () => {
    for (const [id, spots] of [...PLACES.map((p) => [p.id, p.spots] as const), ...Object.entries(ROUND)])
      for (const s of spots) expect(idAt(vol, [s.at[0], s.at[1], s.at[2]]), `${id} ${s.at}`).not.toBeNull();
    for (const [id, spots] of Object.entries(ROUND)) expect(spots.some((s) => idAt(vol, s.at) === id), id).toBe(true);
  });

  it('looks at every part from a possible side', () => {
    for (const id of ATLAS_IDS) {
      const [turn, tilt] = lookAt(id);
      expect(Math.abs(turn)).toBeLessThanOrEqual(180);
      expect(Math.abs(tilt)).toBeLessThan(90);
    }
  });
});

describe('the pages', () => {
  it('connect parts that exist, never a part with itself, and none twice', () => {
    for (const e of entries)
      for (const side of [e.in, e.out]) {
        for (const id of side) expect(ATLAS_IDS, `${e.id} has a connection to ${id}`).toContain(id);
        expect(side, e.id).not.toContain(e.id);
        expect(new Set(side).size, e.id).toBe(side.length);
      }
  });

  it('say what a part does and what is lost without it, in a few plain paragraphs', () => {
    for (const [id, t] of texts) {
      const text = t.split('---\n').slice(2).join('');
      expect(text, id).toContain('## What it does');
      expect(text, id).toContain('## When it is damaged');
      const size = text.split(/\s+/).length;
      expect(size, id).toBeGreaterThan(60);
      expect(size, id).toBeLessThan(330);
      expect(t, id).not.toMatch(/—|TODO|lorem/i);
      expect(list(t, 'find').length, id).toBeGreaterThan(2);
    }
  });
});

describe('finding parts in the lessons', () => {
  it('finds names in the singular and the plural, but not inside other words', () => {
    const w = wordsOf('Primary visual cortex (V1)', [], []);
    expect(count('Light reaches V1. The primary visual cortex has maps.', w)).toBe(2);
    expect(count('The amygdala. Both amygdalae.', wordsOf('Amygdala', [], ['amygdalae']))).toBe(2);
    expect(count('The response of the sponsor', wordsOf('Pons', [], []))).toBe(0);
  });
});

describe('search', () => {
  const first = (q: string) => search(q, entries)[0]?.id;
  it('finds parts by name, by another name and by the beginning of a name', () => {
    expect(first('hippocampus')).toBe('hippocampus');
    expect(first('V1')).toBe('v1');
    expect(first('amyg')).toBe('amygdala');
    expect(search('cere', entries).slice(0, 2).map((e) => e.id)).toContain('cerebellum');
    expect(first('broca’s area')).toBe('broca');
    expect(first('S2')).toBe('s2');
  });
  it('finds parts by what they do, also in whole questions', () => {
    expect(first('balance')).toBe('cerebellum');
    expect(first('fear')).toBe('amygdala');
    expect(first('Why am I hungry?')).toBe('hypothalamus');
    expect(first('heart rate')).toBe('medulla');
    expect(first('recognise faces')).toBe('fusiform');
    expect(first('recognize a face')).toBe('fusiform');
    expect(first('color')).toBe('v4');
    expect(first('smell')).toBe('olfactory-bulb');
    expect(first('breathing')).toBe('medulla');
    expect(first('remembering')).toBe('hippocampus');
    expect(first('dopamine')).toMatch(/ventral-tegmental-area|substantia-nigra/);
  });
  it('finds itself for every name and for the first word of every list', () => {
    for (const e of entries) {
      expect(first(e.name), e.name).toBe(e.id);
      expect(search(e.find[0], entries, 14).map((x) => x.id), `${e.id}: ${e.find[0]}`).toContain(e.id);
    }
  });
  it('returns nothing for nothing', () => {
    expect(search('', entries)).toEqual([]);
    expect(search('  ?! ', entries)).toEqual([]);
    expect(search('xylophone', entries)).toEqual([]);
    expect(words('Déjà vu, the colors of Broca’s area')).toEqual(['deja', 'vu', 'the', 'colours', 'of', 'broca', 'area']);
  });
});

describe('everyday tasks', () => {
  it('walk through parts that exist, each one once', () => {
    for (const t of TASKS) {
      expect(t.steps.length, t.id).toBeGreaterThan(3);
      for (const s of t.steps) {
        expect(ATLAS_IDS, t.id).toContain(s.part);
        expect(s.say.length).toBeGreaterThan(8);
        expect(s.off.length).toBeGreaterThan(8);
        expect(`${s.say}${s.off}`).not.toMatch(/—/);
      }
      expect(new Set(t.steps.map((s) => s.part)).size, t.id).toBe(t.steps.length);
      t.steps.forEach((_, i) => expect(before(t, i)).toBeLessThan(i));
    }
    expect(new Set(TASKS.map((t) => t.id)).size).toBe(TASKS.length);
  });
  it('lose only what follows from the part that is switched off', () => {
    const friend = TASKS.find((t) => t.id === 'friend')!;
    // Without the area for faces neither the name nor the warm feeling comes
    expect([...lost(friend, 2)].sort()).toEqual([2, 3, 4]);
    // Without the name the warm feeling is still there
    expect([...lost(friend, 3)]).toEqual([3]);
    const spider = TASKS.find((t) => t.id === 'spider')!;
    expect([...lost(spider, 1)].sort()).toEqual([1, 2, 3]);
  });
  it('use the outer sheet of the brain and the parts below it', () => {
    const used = new Set(TASKS.flatMap((t) => t.steps.map((s) => s.part)));
    expect(used.size).toBeGreaterThan(25);
    expect([...used].some(isCortex)).toBe(true);
  });
});
