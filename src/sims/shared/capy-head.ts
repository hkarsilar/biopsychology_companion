/** A small capybara head for canvases, in four moods. Same shapes as the site's mascot. */

export type Mood = 'calm' | 'yum' | 'sick' | 'no';

const FUR = '#a8724e';
const FUR_DARK = '#8a5a3b';
const INK = '#2b1d16';

let headPath: Path2D | null = null;

/** Draw the head with its centre at (x, y); `s` is the full width. It looks to the left. */
export function capyHead(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, mood: Mood): void {
  headPath ??= new Path2D('M40 18 C 34 12, 18 12, 12 20 C 7 27, 7 37, 11 42 C 15 47, 25 49, 33 47 C 42 45, 48 39, 48 31 C 48 25, 45 21, 40 18 Z');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 42, s / 42);
  ctx.translate(-28, -30);
  ctx.lineCap = 'round';
  ctx.fillStyle = mood === 'sick' ? '#8f9a4c' : FUR;
  ctx.fill(headPath);
  ctx.fillStyle = mood === 'sick' ? '#6f7a37' : FUR_DARK;
  const dot = (cx: number, cy: number, rx: number, ry = rx) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(40, 17, 4.2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  const line = (d: string) => ctx.stroke(new Path2D(d));
  if (mood === 'yum') line('M26 25 q 3 -4 6 0');
  else if (mood === 'sick') {
    line('M26.5 21.5 l 5 5');
    line('M31.5 21.5 l -5 5');
  } else {
    ctx.fillStyle = INK;
    dot(29, 24, 2.6);
    ctx.fillStyle = '#fff';
    dot(29.8, 23.2, 0.8);
  }
  ctx.fillStyle = INK;
  dot(12.5, 28, 1.6, 1.1);
  if (mood === 'yum') line('M12 37 q 5 6 11 0');
  else if (mood === 'sick') line('M12 41 q 2.5 -4 5 0 q 2.5 3 5 -1');
  else if (mood === 'no') line('M13 40 l 9 0');
  else line('M13 40 q 4 2.6 8 0.4');
  ctx.restore();
}
