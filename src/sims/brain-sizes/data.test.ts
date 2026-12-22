import { describe, expect, it } from 'vitest';
import { ANIMALS, ranked, value, write, type Measure } from './data';

describe('brain sizes', () => {
  const top = (m: Measure) => ranked(m)[0].id;
  it('every measure has its own winner', () => {
    expect(top('brain')).toBe('whale');
    expect(top('share')).toBe('goldcrest');
    expect(top('expected')).toBe('human');
    expect(top('neurons')).toBe('elephant');
    expect(top('cortex')).toBe('human');
  });
  it('gives the usual quotient for people', () => {
    expect(value(ANIMALS.find((a) => a.id === 'human')!, 'expected')).toBeGreaterThan(6);
    expect(value(ANIMALS.find((a) => a.id === 'human')!, 'expected')).toBeLessThan(8);
  });
  it('writes numbers for people', () => {
    expect(write(7800, 'brain')).toBe('7.8 kg');
    expect(write(0.001, 'brain')).toBe('1 mg');
    expect(write(0.02, 'share')).toBe('2%');
    expect(write(86e9, 'neurons')).toBe('86 billion');
    expect(write(null, 'neurons')).toBe('not counted');
    expect(write(0, 'cortex')).toBe('has none');
  });
});
