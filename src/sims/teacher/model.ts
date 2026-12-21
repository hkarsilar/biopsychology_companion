/** Teach a detector: a neuron with 49 inputs learns to tell small pictures apart. */

import { rng } from '../shared/canvas';
import { countWrong, learn, type Lesson } from '../shared/learn';
import type { Unit } from '../shared/unit';

export const N = 7;
export const CELLS = N * N;

export type CourseId = 'letters' | 'photos' | 'anywhere';

export interface Picture {
  inputs: number[];
  want: 0 | 1;
}

export interface Course {
  id: CourseId;
  name: string;
  yes: string;
  no: string;
  story: string;
}

export const COURSES: Course[] = [
  { id: 'letters', name: 'T or L', yes: 'T', no: 'L', story: 'Fire for a T, stay silent for an L. Some points of light are wrong in every picture.' },
  { id: 'photos', name: 'Bad photos', yes: 'capybara', no: 'no capybara', story: 'Fire if there is a capybara in the photo. The photos are dark and grainy, and some carry a mark in the corner.' },
  { id: 'anywhere', name: 'A bar anywhere', yes: 'standing bar', no: 'lying bar', story: 'Fire for a standing bar, wherever it is. Stay silent for a lying bar, wherever it is.' },
];

const shape = (rows: string[]): number[] => rows.join('').split('').map((c) => (c === '#' ? 1 : 0));

export const SHAPES = {
  T: shape(['.......', '.#####.', '...#...', '...#...', '...#...', '...#...', '.......']),
  L: shape(['.......', '.#.....', '.#.....', '.#.....', '.#.....', '.#####.', '.......']),
  // From the side: blunt head on the left, long body, short legs
  capybara: shape(['.......', '.#.....', '######.', '######.', '..####.', '..#..#.', '.......']),
  // A bush
  bush: shape(['.......', '..###..', '.#####.', '.#####.', '..###..', '...#...', '.......']),
};

/** The three points in the lower right corner that carry the photographer's mark. */
export const MARK = [CELLS - 1, CELLS - 2, CELLS - N - 1];

export function bar(standing: boolean, k: number): number[] {
  return Array.from({ length: CELLS }, (_, i) => ((standing ? i % N : Math.floor(i / N)) === k ? 1 : 0));
}

/** `mark`: 'yes' photos of capybaras carry it, 'none' nobody does, 'swap' only photos without a capybara do. */
export type MarkRule = 'yes' | 'none' | 'swap';

export function makePictures(course: CourseId, n: number, seed: number, mark: MarkRule = 'none'): Picture[] {
  if (course === 'anywhere') {
    // All fourteen bars, in an order that jumps around
    return Array.from({ length: 2 * N }, (_, i) => (i * 5) % (2 * N)).map((i) => ({ inputs: bar(i % 2 === 0, Math.floor(i / 2)), want: (i % 2 === 0 ? 1 : 0) as 0 | 1 }));
  }
  const r = rng(seed * 15485863 + course.length * 17 + 5);
  for (let i = 0; i < 4; i++) r();
  return Array.from({ length: n }, (_, i) => {
    const want = (i % 2 === 0 ? 1 : 0) as 0 | 1;
    const base = course === 'letters' ? (want ? SHAPES.T : SHAPES.L) : want ? SHAPES.capybara : SHAPES.bush;
    // Letters: 1 in 12 points is wrong. Photos: many points of the shape are missing.
    const inputs = base.map((x) => (course === 'letters' ? (r() < 0.08 ? 1 - x : x) : x ? (r() < 0.62 ? 1 : 0) : r() < 0.18 ? 1 : 0));
    if (course === 'photos') {
      const marked = mark === 'yes' ? want === 1 : mark === 'swap' ? want === 0 : false;
      for (const c of MARK) inputs[c] = marked ? 1 : 0;
    }
    return { inputs, want };
  });
}

export function blank(): Unit {
  return { weights: new Array(CELLS).fill(0), threshold: 0.5 };
}

export class Training {
  unit = blank();
  at = 0;
  seen = 0;
  rounds: number[] = [];
  private mistakes = 0;
  last: (Lesson & { index: number }) | null = null;
  constructor(
    public pictures: Picture[],
    public rate = 0.1,
  ) {}

  next(): Lesson & { index: number } {
    const p = this.pictures[this.at];
    const l = learn(this.unit, p.inputs, p.want, this.rate);
    this.unit = l.after;
    this.last = { ...l, index: this.at };
    this.seen++;
    if (l.error) this.mistakes++;
    this.at++;
    if (this.at >= this.pictures.length) {
      this.rounds.push(this.mistakes);
      this.mistakes = 0;
      this.at = 0;
    }
    return this.last;
  }

  round(): void {
    do this.next();
    while (this.at !== 0);
  }

  get right(): number {
    return this.pictures.length - countWrong(this.unit, this.pictures);
  }

  /** The last round had no mistakes: nothing will change any more. */
  get done(): boolean {
    return this.rounds.length > 0 && this.rounds[this.rounds.length - 1] === 0;
  }
}

/** Share of new pictures that the neuron gets right. */
export function exam(u: Unit, course: CourseId, mark: MarkRule, n = 200, seed = 99): number {
  const ps = makePictures(course, n, seed, mark);
  return 1 - countWrong(u, ps) / ps.length;
}

