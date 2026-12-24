import { describe, expect, it } from 'vitest';
import { compare, doubles, testable, type Profile } from './pairs';

const people: Profile[] = [
  { id: 'a', name: 'A', can: { faces: true, things: false } },
  { id: 'b', name: 'B', can: { faces: false, things: true, colour: false } },
  { id: 'c', name: 'C', can: { colour: true } },
];

describe('pairs of patients', () => {
  it('needs somebody on each side for a double dissociation', () => {
    const v = compare(people, 'faces', 'things');
    expect(v.kind).toBe('double');
    expect(v.onlyA.map((p) => p.id)).toEqual(['a']);
    expect(v.onlyB.map((p) => p.id)).toEqual(['b']);
  });
  it('calls one side a single dissociation', () => {
    const v = compare(people, 'things', 'colour');
    expect(v.kind).toBe('single');
    expect(v.onlyB).toEqual([]);
  });
  it('does not count what nobody has tested', () => {
    expect(compare(people, 'faces', 'colour').kind).toBe('none');
    expect(compare(people, 'motion', 'fear').kind).toBe('none');
  });
  it('lists the pairs and the abilities that somebody has lost', () => {
    expect(doubles(people)).toEqual([['things', 'faces']]);
    expect(testable(people)).toEqual(['colour', 'things', 'faces']);
  });
});
