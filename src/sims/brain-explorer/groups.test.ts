import { describe, expect, it } from 'vitest';
import { codeOf } from '../shared/brain/regions';
import { belongs, CHOICES, divisionOf, QUESTS } from './groups';

describe('brain explorer', () => {
  it('has every quiz question in the list', () => {
    for (const q of QUESTS) expect(CHOICES.has(q), q).toBe(true);
    expect(new Set(QUESTS).size).toBe(QUESTS.length);
  });
  it('knows what belongs to a lobe, a division and a region', () => {
    expect(belongs('lobe:occipital', 'cortex', codeOf('v1'))).toBe(true);
    expect(belongs('lobe:occipital', 'cortex', codeOf('motor'))).toBe(false);
    expect(belongs('lobe:occipital', 'cerebellum', null)).toBe(false);
    expect(belongs('division:diencephalon', 'thalamus', null)).toBe(true);
    expect(belongs('motor', 'cortex', codeOf('motor'))).toBe(true);
    expect(divisionOf('cortex')).toBe('telencephalon');
    expect(divisionOf('cerebellum')).toBe('metencephalon');
  });
});
