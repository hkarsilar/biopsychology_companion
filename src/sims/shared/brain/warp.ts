/**
 * The model has one hemisphere, and the other is its mirror image. No real brain is that
 * even: the right frontal lobe usually reaches a little further forwards, the left occipital
 * lobe further back, and the folds differ. This small bend gives the left side its own shape.
 */
export function leftBend(x: number, y: number, z: number): [number, number] {
  // x is the distance from the midline. Nothing may move there, because the halves are joined.
  const t = Math.min(1, Math.max(0, (x - 5) / 26));
  const s = t * t * (3 - 2 * t);
  return [y - s * (2.6 + 1.7 * Math.sin(z / 12 + 0.7)), z + s * (1.8 * Math.sin(y / 15 + 1.1) - 0.4)];
}
