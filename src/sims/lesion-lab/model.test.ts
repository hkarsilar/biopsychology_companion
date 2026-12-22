import { describe, expect, it } from 'vitest';
import { PART_INFO, type Part } from '../shared/brain/regions';
import { differs, LESIONS, PARTS_OF, run, TESTS } from './model';

describe('lesion lab', () => {
  it('a healthy patient passes everything', () => {
    for (const t of TESTS) expect(differs(t, 'none')).toBe(false);
  });
  it('each structure is needed for its own tests and not for the others', () => {
    const table = Object.fromEntries(LESIONS.map((l) => [l, TESTS.filter((t) => differs(t, l))]));
    expect(table).toEqual({ hippocampus: ['words'], amygdala: ['fear'], basal: ['skill', 'walk'], accumbens: ['climb'], thalamus: ['touch'], hypothalamus: ['room'] });
  });
  it('hippocampus and amygdala: knowing and fearing come apart', () => {
    expect(run('fear', 'hippocampus').note).toContain('What about it');
    expect(run('fear', 'amygdala').note).toContain('comes the horn');
  });
  it('without the thermostat the body follows the room, but slowly', () => {
    const r = run('room', 'hypothalamus');
    if (r.kind !== 'lines') throw new Error();
    expect(Math.max(...r.patient)).toBeGreaterThan(39);
    expect(Math.min(...r.patient)).toBeLessThan(35.5);
    expect(Math.max(...r.healthy)).toBeLessThan(37.6);
    for (const v of r.patient) expect(v > r.lo && v < r.hi).toBe(true);
  });
  it('names parts that exist in the model brain', () => {
    for (const l of LESIONS) for (const p of PARTS_OF[l]) expect(PART_INFO[p as Part]).toBeDefined();
  });
});
