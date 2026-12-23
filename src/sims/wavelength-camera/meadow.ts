import { rng } from '../shared/canvas';
import type { Thing } from './model';

/** Draws the meadow on 960 × 500 units. `c` gives the colour of every thing; `shade` is how strong the shadows are. */
export function meadow(ctx: CanvasRenderingContext2D, c: (t: Thing) => string, shade: number): void {
  const fill = (t: Thing, p: () => void) => {
    ctx.fillStyle = c(t);
    ctx.beginPath();
    p();
    ctx.fill();
  };
  const dark = (a: number, p: () => void) => {
    if (shade <= 0) return;
    ctx.fillStyle = `rgba(0, 0, 0, ${a * shade})`;
    ctx.beginPath();
    p();
    ctx.fill();
  };
  const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  const rand = rng(11);

  ctx.fillStyle = c('sky');
  ctx.fillRect(0, 0, 960, 500);
  for (const [x, y, s] of [[170, 70, 1], [620, 52, 1.25]] as const)
    fill('cloud', () => [[-46, 6, 34, 18], [0, -6, 44, 30], [46, 6, 36, 20], [0, 12, 70, 14]].forEach(([dx, dy, rx, ry]) => (ctx.moveTo(x + dx * s + rx * s, y + dy * s), oval(x + dx * s, y + dy * s, rx * s, ry * s))));
  fill('hill', () => {
    ctx.moveTo(0, 210);
    ctx.bezierCurveTo(160, 120, 300, 170, 430, 200);
    ctx.bezierCurveTo(600, 130, 800, 120, 960, 205);
    ctx.lineTo(960, 320);
    ctx.lineTo(0, 320);
  });
  fill('grass', () => {
    ctx.moveTo(0, 236);
    ctx.bezierCurveTo(300, 215, 640, 246, 960, 226);
    ctx.lineTo(960, 500);
    ctx.lineTo(0, 500);
  });
  // The pond
  fill('water', () => oval(700, 296, 190, 34));
  dark(0.25, () => {
    oval(700, 296, 190, 34);
    ctx.moveTo(884, 300);
    ctx.ellipse(700, 302, 184, 30, 0, 0, Math.PI * 2, true);
  });
  // The tree
  fill('trunk', () => {
    ctx.moveTo(86, 330);
    ctx.quadraticCurveTo(104, 250, 98, 150);
    ctx.lineTo(136, 150);
    ctx.quadraticCurveTo(134, 250, 160, 330);
  });
  dark(0.3, () => {
    ctx.moveTo(130, 330);
    ctx.quadraticCurveTo(122, 250, 122, 150);
    ctx.lineTo(136, 150);
    ctx.quadraticCurveTo(134, 250, 160, 330);
  });
  const crown: [number, number, number][] = [[60, 128, 56], [118, 84, 70], [184, 124, 58], [120, 150, 64], [30, 96, 40], [206, 88, 38]];
  fill('leaf', () => crown.forEach(([x, y, r]) => (ctx.moveTo(x + r, y), oval(x, y, r, r * 0.86))));
  for (let i = 0; i < 110; i++) {
    const [x, y, r] = crown[Math.floor(rand() * crown.length)];
    const [a, d] = [rand() * 6.283, Math.sqrt(rand()) * r * 0.9];
    dark(0.16 + 0.12 * rand(), () => oval(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.86, 9, 5, rand() * 3));
  }

  // The capybara at the pond
  const [cx, cy] = [520, 300];
  dark(0.3, () => oval(cx + 6, cy + 74, 118, 12));
  const legs = [[-66, 40], [-44, 44], [50, 42], [72, 40]];
  fill('fur', () => legs.forEach(([x, y]) => ctx.roundRect(cx + x - 11, cy + y - 16, 23, 48, 8)));
  dark(0.28, () => [1, 3].forEach((i) => ctx.roundRect(cx + legs[i][0] - 11, cy + legs[i][1] - 6, 23, 38, 8)));
  fill('fur', () => {
    ctx.moveTo(cx - 98, cy + 10);
    ctx.bezierCurveTo(cx - 100, cy - 52, cx - 30, cy - 62, cx + 34, cy - 52);
    ctx.bezierCurveTo(cx + 54, cy - 92, cx + 98, cy - 92, cx + 116, cy - 82);
    ctx.bezierCurveTo(cx + 148, cy - 78, cx + 158, cy - 56, cx + 154, cy - 38);
    ctx.bezierCurveTo(cx + 148, cy - 18, cx + 116, cy - 18, cx + 98, cy - 14);
    ctx.bezierCurveTo(cx + 96, cy + 44, cx + 40, cy + 50, cx - 10, cy + 50);
    ctx.bezierCurveTo(cx - 70, cy + 52, cx - 98, cy + 42, cx - 98, cy + 10);
  });
  dark(0.2, () => {
    ctx.moveTo(cx - 92, cy + 24);
    ctx.bezierCurveTo(cx - 40, cy + 40, cx + 50, cy + 36, cx + 97, cy + 2);
    ctx.bezierCurveTo(cx + 92, cy + 44, cx + 40, cy + 50, cx - 10, cy + 50);
    ctx.bezierCurveTo(cx - 60, cy + 52, cx - 90, cy + 44, cx - 92, cy + 24);
  });
  fill('fur', () => oval(cx + 62, cy - 86, 11, 13, 0.3));
  dark(0.35, () => oval(cx + 63, cy - 84, 6, 8, 0.3));
  // Bare skin: nose, mouth and eyelids are warmer than the fur
  fill('skin', () => {
    ctx.moveTo(cx + 134, cy - 77);
    ctx.bezierCurveTo(cx + 154, cy - 74, cx + 160, cy - 56, cx + 153, cy - 36);
    ctx.bezierCurveTo(cx + 140, cy - 40, cx + 134, cy - 58, cx + 134, cy - 77);
  });
  fill('skin', () => oval(cx + 100, cy - 66, 8, 7));
  dark(0.85, () => oval(cx + 101, cy - 66, 5, 5));
  dark(0.7, () => oval(cx + 149, cy - 64, 3, 4));

  // Grass blades behind the flowers
  const blade = (x: number, y: number, s: number, t: Thing) => {
    ctx.strokeStyle = c(t);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + s * 0.1, y - s * 0.7, x + s * (rand() - 0.35), y - s);
    ctx.stroke();
  };
  for (let i = 0; i < 260; i++) {
    const y = 340 + rand() * 165;
    const x = rand() * 960;
    if (shade > 0) {
      ctx.strokeStyle = `rgba(0, 0, 0, ${(0.1 + rand() * 0.16) * shade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y - 12, x + 10 * (rand() - 0.4), y - 14 - y * 0.03);
      ctx.stroke();
    } else rand();
  }
  // The sign, with a message in sun cream
  dark(0.25, () => oval(318, 402, 52, 8));
  fill('trunk', () => ctx.rect(300, 320, 14, 82));
  fill('sign', () => ctx.roundRect(236, 256, 142, 78, 6));
  dark(0.12, () => ctx.rect(236, 326, 142, 8));
  ctx.fillStyle = c('cream');
  ctx.font = '700 27px "Bricolage Grotesque Variable", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BEES', 307, 281);
  ctx.fillText('ONLY →', 307, 311);

  // Dry grass with a mouse in it
  const [mx, my] = [846, 424];
  fill('straw', () => oval(mx, my + 16, 78, 20));
  for (let i = 0; i < 46; i++) blade(mx - 70 + rand() * 140, my + 26, 40 + rand() * 34, 'straw');
  fill('mouse', () => {
    oval(mx - 2, my + 6, 27, 17);
    ctx.moveTo(mx + 40, my + 3);
    oval(mx + 26, my + 3, 15, 11, 0.25);
    ctx.moveTo(mx + 28, my - 9);
    oval(mx + 20, my - 9, 8, 9);
  });
  ctx.strokeStyle = c('mouse');
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx - 26, my + 12);
  ctx.bezierCurveTo(mx - 46, my + 20, mx - 50, my - 4, mx - 64, my + 8);
  ctx.stroke();
  for (let i = 0; i < 30; i++) blade(mx - 66 + rand() * 132, my + 34, 24 + rand() * 26, 'straw');
  for (let i = 0; i < 24; i++) dark(0.18, () => ctx.rect(mx - 66 + rand() * 132, my - 8 + rand() * 30, 1.6, 16));

  // Flowers
  const stem = (x: number, y: number, h: number) => {
    ctx.strokeStyle = c('leaf');
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 5, y + h / 2, x - 3, y + h);
    ctx.stroke();
  };
  const petals = (x: number, y: number, r: number, n: number, wide: number, t: Thing, off = 0) =>
    fill(t, () => {
      for (let i = 0; i < n; i++) {
        const a = off + (i * Math.PI * 2) / n;
        const [px, py] = [x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.5];
        ctx.moveTo(px, py);
        oval(px, py, r * 0.46, r * wide, a);
      }
    });
  for (const [x, y, r] of [[52, 424, 30], [142, 448, 34], [396, 452, 32], [640, 432, 27]]) {
    stem(x, y, 80);
    petals(x, y, r, 12, 0.15, 'daisy', 0.1);
    fill('guide', () => oval(x, y, r * 0.3, r * 0.26));
    dark(0.15, () => oval(x, y + 2, r * 0.3, r * 0.2));
  }
  for (const [x, y, r] of [[222, 440, 40], [486, 446, 44], [730, 452, 38]]) {
    stem(x, y, 80);
    petals(x, y, r, 8, 0.25, 'petal', 0.2);
    petals(x, y, r * 0.62, 8, 0.27, 'guide', 0.2);
    dark(0.5, () => oval(x, y, r * 0.17, r * 0.15));
  }
  for (const [x, y, r] of [[88, 392, 24], [562, 452, 30], [930, 384, 24], [318, 466, 26]]) {
    stem(x, y, 80);
    fill('poppy', () => {
      oval(x - r * 0.42, y, r * 0.66, r * 0.62);
      ctx.moveTo(x + r, y);
      oval(x + r * 0.42, y, r * 0.66, r * 0.62);
      ctx.moveTo(x, y + r * 0.7);
      oval(x, y + r * 0.28, r * 0.72, r * 0.5);
    });
    dark(0.18, () => oval(x, y + r * 0.36, r * 0.62, r * 0.36));
    dark(0.8, () => oval(x, y + r * 0.05, r * 0.2, r * 0.18));
  }
}
