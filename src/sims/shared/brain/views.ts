/** The six fixed pictures of the model brain, and how millimetres become picture positions. */

export type View = 'lateral' | 'medial' | 'top' | 'bottom' | 'front' | 'back';

/** For each view: which direction points right in the picture, which up, and which towards you. x is right, y forwards, z up. */
export const AXES: Record<View, [number, number, number][]> = {
  // The left hemisphere from outside: the front is on the left.
  lateral: [[0, -1, 0], [0, 0, 1], [1, 0, 0]],
  // The right hemisphere from the midline: again the front is on the left.
  medial: [[0, -1, 0], [0, 0, 1], [-1, 0, 0]],
  // From above, with your own left on the left.
  top: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  bottom: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
  front: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  back: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
};

/** The block of space that the pictures show, in mm. */
export const BOX = { lo: [-80, -112, -76], hi: [80, 80, 84] };

const dot = (a: readonly number[], p: readonly number[]) => a[0] * p[0] + a[1] * p[1] + a[2] * p[2];

function range(a: readonly number[]): [number, number] {
  const e = [dot(a, BOX.lo), dot(a, BOX.hi)];
  return [Math.min(...e), Math.max(...e)];
}

/** Width and height of a view in mm. */
export function sizeOf(view: View): [number, number] {
  const [r, u] = [range(AXES[view][0]), range(AXES[view][1])];
  return [r[1] - r[0], u[1] - u[0]];
}

/** Where a point of the brain lies in a view: 0 to 1 from left to right, and from top to bottom. */
export function place(view: View, p: readonly number[]): [number, number] {
  const [R, U] = AXES[view];
  const [r, u] = [range(R), range(U)];
  return [(dot(R, p) - r[0]) / (r[1] - r[0]), (u[1] - dot(U, p)) / (u[1] - u[0])];
}
