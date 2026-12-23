/** A hand from above (the back of the hand), fingers up, about 100 units high. (0, 0) is the middle of the palm. */
export interface HandLook {
  /** 0: a fist, 1: open and spread */
  open: number;
  /** A left hand has its thumb on the right when you look at its back */
  thumb: 'left' | 'right';
  fill?: string | null;
  line?: string;
  /** Line width in units */
  width?: number;
  dash?: number[];
  nails?: string | null;
  /** Colour for one finger: 0 thumb to 4 little finger */
  lit?: Partial<Record<number, string>>;
  sleeve?: string | null;
}
interface Limb {
  a: [number, number];
  b: [number, number];
  r: number;
}
/** Ends of the five fingers. Thumb first, for a hand with the thumb on the left. */
export function limbs(open: number): Limb[] {
  const f = (base: [number, number], angle: number, len: number, r: number): Limb => {
    const a = (angle * (0.25 + 0.75 * open) * Math.PI) / 180;
    const l = len * (0.3 + 0.7 * open);
    return { a: base, b: [base[0] + Math.sin(a) * l, base[1] - Math.cos(a) * l], r };
  };
  const thumb: Limb = { a: [-17, 8], b: [-17 - (6 + 19 * open), 8 - (15 + 9 * open)], r: 6.6 };
  return [thumb, f([-14, -16], -13, 40, 5.6), f([-4.5, -19], -3, 45, 5.8), f([5.5, -18], 7, 41, 5.6), f([14.5, -13], 19, 32, 4.9)];
}
export const tipOf = (open: number, finger: number, thumb: 'left' | 'right'): [number, number] => {
  const p = limbs(open)[finger].b;
  return [thumb === 'left' ? p[0] : -p[0], p[1]];
};
export function drawHand(c: CanvasRenderingContext2D, x: number, y: number, z: number, o: HandLook): void {
  c.save();
  c.translate(x, y);
  c.scale(z * (o.thumb === 'left' ? 1 : -1), z);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const line = o.line ?? '#7d4c33';
  const lw = o.width ?? 1.6;
  const palm = new Path2D();
  palm.moveTo(-13, 44);
  palm.lineTo(-14, 26);
  palm.quadraticCurveTo(-21, 12, -20, -10);
  palm.quadraticCurveTo(-17, -22, -4, -23);
  palm.quadraticCurveTo(14, -23, 19, -12);
  palm.quadraticCurveTo(22, 10, 14, 27);
  palm.lineTo(13, 44);
  const L = limbs(o.open);
  if (o.sleeve) {
    c.fillStyle = o.sleeve;
    c.beginPath();
    c.roundRect(-18, 40, 36, 60, 6);
    c.fill();
  }
  if (o.fill) {
    // Outline first, then the skin on top, so that no lines cross inside
    c.strokeStyle = line;
    for (const l of L) seg(c, l, l.r * 2 + lw * 2);
    c.lineWidth = lw * 2;
    c.stroke(palm);
    c.fillStyle = o.fill;
    c.fill(palm);
    L.forEach((l, i) => {
      c.strokeStyle = o.lit?.[i] ?? o.fill!;
      seg(c, l, l.r * 2);
    });
    c.fill(palm);
    if (o.nails)
      L.forEach((l) => {
        const a = Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]);
        c.fillStyle = o.nails!;
        c.beginPath();
        c.ellipse(l.b[0] + Math.cos(a) * l.r * 0.25, l.b[1] + Math.sin(a) * l.r * 0.25, l.r * 0.62, l.r * 0.5, a, 0, 7);
        c.fill();
      });
    // Small folds at the knuckles
    c.strokeStyle = line;
    c.lineWidth = lw * 0.6;
    for (const l of L.slice(1)) {
      c.beginPath();
      c.arc(l.a[0], l.a[1] + 3, l.r * 0.7, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
    }
  } else {
    c.strokeStyle = line;
    c.lineWidth = lw;
    c.setLineDash(o.dash ?? []);
    c.stroke(palm);
    L.forEach((l, i) => {
      if (o.lit?.[i]) {
        c.save();
        c.setLineDash([]);
        c.strokeStyle = o.lit[i]!;
        seg(c, l, l.r * 2);
        c.restore();
      }
      const a = Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]);
      c.beginPath();
      c.moveTo(l.a[0] + Math.sin(a) * l.r, l.a[1] - Math.cos(a) * l.r);
      c.lineTo(l.b[0] + Math.sin(a) * l.r, l.b[1] - Math.cos(a) * l.r);
      c.arc(l.b[0], l.b[1], l.r, a - Math.PI / 2, a + Math.PI / 2);
      c.lineTo(l.a[0] - Math.sin(a) * l.r, l.a[1] + Math.cos(a) * l.r);
      c.stroke();
    });
  }
  c.restore();
}
function seg(c: CanvasRenderingContext2D, l: Limb, w: number) {
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(l.a[0], l.a[1]);
  c.lineTo(l.b[0], l.b[1]);
  c.stroke();
}
