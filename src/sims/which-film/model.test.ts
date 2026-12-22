import { expect, it } from 'vitest';
import { canTell, contrast, type Camera, type Pair } from './model';

it('each method has its own blind spot', () => {
  const cams: Camera[] = ['eeg', 'fmri', 'pet', 'wire'];
  const row = (p: Pair) => cams.map((c) => canTell(p, c));
  const numbers = (['order', 'near', 'far'] as Pair[]).map((p) => cams.map((c) => contrast(p, c).toFixed(2)).join(' ')).join(' | ');
  expect(row('order'), numbers).toEqual([true, false, false, true]);
  expect(row('near'), numbers).toEqual([false, true, true, true]);
  expect(row('far'), numbers).toEqual([true, true, true, false]);
});
