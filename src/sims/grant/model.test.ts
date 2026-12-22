import { expect, it } from 'vitest';
import { fine, QUESTIONS, review, TOOLS, type Tool } from './model';

it('every question has one or two good methods, and one good comparison', () => {
  expect(QUESTIONS.map((q) => fine(q).join(' '))).toEqual(['eeg', 'pet', 'ct', 'tms lesion', 'fmri', 'dti', 'lesion']);
  for (const q of QUESTIONS) expect(q.compare.filter((c) => c.ok)).toHaveLength(1);
});
it('says what is missing', () => {
  const q = QUESTIONS[0];
  for (const t of Object.keys(TOOLS) as Tool[]) expect(review(q, t, 0).ok).toBe(t === 'eeg');
  expect(review(q, 'fmri', 0).method.join(' ')).toContain('far too slow');
  expect(review(q, 'eeg', 1).ok).toBe(false);
});
