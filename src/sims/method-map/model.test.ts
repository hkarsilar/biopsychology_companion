import { describe, expect, it } from 'vitest';
import { duration, EVENTS, fits, size } from './model';

const ids = (id: string, f = { healthy: false, cause: false }) => {
  const e = EVENTS.find((x) => x.id === id)!;
  return fits(e.t, e.s, f).map((m) => m.id);
};
describe('the map of methods', () => {
  it('finds the right methods for each event', () => {
    expect(ids('spike')).toEqual(['cell']);
    expect(ids('column')).toEqual([]);
    expect(ids('face')).toEqual(['meg', 'tms']);
    expect(ids('surprise')).toEqual(['eeg', 'meg']);
    expect(ids('words')).toEqual(['meg', 'fmri', 'ct', 'tms']);
    expect(ids('dose')).toContain('pet');
    expect(ids('juggle')).toEqual(['mri', 'lesion']);
    expect(ids('grow')).toEqual(['mri', 'lesion']);
    for (const e of EVENTS) for (const y of e.yes) expect(ids(e.id)).toContain(y);
  });
  it('has a hole: fast and small, in healthy people', () => {
    expect(fits(0.05, 1, { healthy: true, cause: false })).toEqual([]);
  });
  it('speaks plainly', () => {
    expect(duration(0.001)).toBe('1 millisecond');
    expect(duration(7200)).toBe('2 hours');
    expect(size(0.02)).toBe('20 thousandths of a millimetre');
    expect(size(12)).toBe('1.2 centimetres');
  });
});
