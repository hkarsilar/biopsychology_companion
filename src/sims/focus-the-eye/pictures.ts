import { capyHead } from '../shared/capy-head';

/** What this eye looks at, in three layers. W × H pixels; 14 pixels are one degree of the visual field. */
export const W = 460;
export const H = 330;
export const PER_DEGREE = 14;

function layer(draw: (c: CanvasRenderingContext2D) => void): ImageData {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  draw(c);
  return c.getImageData(0, 0, W, H);
}

/** A town in the evening, far away */
export const town = (): ImageData =>
  layer((c) => {
    const g = c.createLinearGradient(0, 0, 0, 230);
    g.addColorStop(0, '#7fb4dc');
    g.addColorStop(1, '#f6dcb4');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#8fa8a0';
    c.beginPath();
    c.moveTo(0, 214);
    c.bezierCurveTo(120, 196, 300, 204, W, 190);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
    // The tower: four storeys, each narrower than the one below
    const tier = (x: number, w: number, top: number, bottom: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(x - w / 2, top, w, bottom - top);
      c.fillStyle = 'rgba(40, 24, 30, 0.22)';
      c.fillRect(x + w * 0.12, top, w * 0.38, bottom - top);
      c.fillStyle = '#3d3440';
      const n = w > 30 ? 3 : 2;
      for (let i = 0; i < n; i++) c.fillRect(x - w / 2 + (w * (i + 0.5)) / n - 2, top + 7, 4, Math.min(14, bottom - top - 11));
      c.fillStyle = '#efe3cd';
      c.fillRect(x - w / 2 - 2, top - 2, w + 4, 3);
    };
    tier(118, 48, 146, 214, '#b98a68');
    tier(118, 38, 104, 146, '#c39673');
    tier(118, 28, 72, 104, '#cda07d');
    tier(118, 16, 52, 72, '#d8ae8b');
    c.fillStyle = '#51707a';
    c.beginPath();
    c.moveTo(108, 51);
    c.quadraticCurveTo(116, 40, 118, 18);
    c.quadraticCurveTo(120, 40, 128, 51);
    c.fill();
    c.fillStyle = '#ffd166';
    c.fillRect(115, 14, 8, 3);
    c.beginPath();
    c.arc(118, 88, 6, 0, 7);
    c.fill();
    // Houses with stepped gables
    const cols = ['#a5563f', '#d3b58f', '#7d5a50', '#c98d5b', '#8f4a3c', '#e0cba8'];
    let x = 2;
    for (let i = 0; x < W; i++) {
      const w = 22 + ((i * 7) % 11);
      const h = 30 + ((i * 13) % 19);
      if (x + w < 90 || x > 146) {
        c.fillStyle = cols[i % 6];
        c.fillRect(x, 214 - h, w, h);
        for (let k = 0; k < 4; k++) c.fillRect(x + (k * w) / 9, 214 - h - 4 * (k + 1), w - (2 * k * w) / 9, 4);
        c.fillStyle = i % 3 ? '#39323c' : '#ffdf8e';
        for (let r = 0; r < Math.floor(h / 13); r++) for (let k = 0; k < 2; k++) c.fillRect(x + w * (0.2 + 0.36 * k), 218 - h + r * 13, w * 0.2, 7);
      }
      x += w + 1;
    }
    c.fillStyle = '#6f9b62';
    c.beginPath();
    c.moveTo(0, 212);
    c.bezierCurveTo(140, 208, 320, 218, W, 210);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
  });

/** A friend, two metres away */
export const friend = (): ImageData =>
  layer((c) => {
    c.fillStyle = '#4b6ea8';
    c.beginPath();
    c.roundRect(196, 268, 118, 90, 34);
    c.fill();
    c.fillStyle = '#e9edf5';
    for (let i = 0; i < 4; i++) c.fillRect(196, 286 + i * 12, 118, 4);
    capyHead(c, 250, 216, 128, 'calm');
    c.strokeStyle = 'rgba(30, 20, 20, 0.65)';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(212, 226 + i * 4);
      c.lineTo(180, 218 + i * 9);
      c.stroke();
    }
  });

/** A phone in the hand; `s` is its size */
export const phone = (s: number): ImageData =>
  layer((c) => {
    c.translate(384, H - 6);
    c.scale(s, s);
    c.fillStyle = '#c98f6b';
    c.beginPath();
    c.roundRect(-34, -50, 82, 74, 22);
    c.fill();
    c.fillStyle = '#14161f';
    c.beginPath();
    c.roundRect(-46, -164, 92, 152, 11);
    c.fill();
    c.fillStyle = '#f7f7fb';
    c.beginPath();
    c.roundRect(-41, -157, 82, 138, 6);
    c.fill();
    c.fillStyle = '#6b46d9';
    c.fillRect(-41, -151, 82, 17);
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.font = '700 10px sans-serif';
    c.fillText('Today', 0, -139);
    c.textAlign = 'left';
    c.fillStyle = '#1b2233';
    c.font = '600 9.5px sans-serif';
    ['11:00 Vision', 'Bring your', 'own eyes.', '', '13:00 Lunch', 'with the', 'capybaras'].forEach((t, i) => c.fillText(t, -35, -120 + i * 13));
    c.fillStyle = '#d8a07a';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.roundRect(34, -88 + i * 17, 22, 13, 6);
      c.fill();
    }
    c.beginPath();
    c.roundRect(-58, -72, 20, 50, 9);
    c.fill();
  });
