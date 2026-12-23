import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { EXAMS, FAULTS, PATIENTS, values, verdict, type Exam, type Fault } from './model';

const seen = Object.fromEntries(PATIENTS.map((p, i) => [p.fault, Object.fromEntries(EXAMS.map(([e]) => [e, verdict(e, values(i)[e])]))])) as Record<Fault, Record<Exam, string>>;

describe('broken loop', () => {
  it('has one patient for every fault', () => {
    expect(new Set(PATIENTS.map((p) => p.fault)).size).toBe(FAULTS.length);
    if (process.env.OUT) writeFileSync(process.env.OUT, PATIENTS.map((p, i) => `${p.fault} ${JSON.stringify(values(i))} ${JSON.stringify(seen[p.fault])}`).join('\n'));
  });
  it('shows the pattern that doctors know', () => {
    expect(seen.none).toEqual({ morning: 'normal', acth: 'normal', midnight: 'normal', tablet: 'normal' });
    expect(seen['pituitary-much']).toMatchObject({ midnight: 'high', tablet: 'high' });
    expect(seen['pituitary-much'].acth).not.toBe('low');
    expect(seen['adrenal-much']).toMatchObject({ acth: 'low', midnight: 'high', tablet: 'high' });
    expect(seen.medicine).toMatchObject({ morning: 'low', acth: 'low' });
    expect(seen['adrenal-little']).toMatchObject({ morning: 'low', acth: 'high' });
    expect(seen['pituitary-little']).toMatchObject({ morning: 'low', acth: 'low' });
  });
});
