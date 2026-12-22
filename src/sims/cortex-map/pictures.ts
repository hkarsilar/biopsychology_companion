import { capyHead } from '../shared/capy-head';
import { rng } from '../shared/canvas';

/** Pictures in degrees: x from −36 to 36, y from −24 (top) to 24. They are drawn twice: once as a whole, once very finely around the gaze. */
export type Picture = 'rings' | 'page' | 'friends' | 'letters';
export const FW = 72;
export const FH = 48;

const WORDS =
  'Look at any word on this page and it is sharp. The words beside it are already a little worse, and those at the edge are only grey lines. You never notice, because your eyes jump to the next word before you can ask. On your cortex, the word that you look at takes more room than the whole edge of the page. Try to read this line while you look at the first word above.'.split(' ');

export function paint(c: CanvasRenderingContext2D, which: Picture): void {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (which === 'rings') {
    c.fillStyle = '#1b2130';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    const cols: [number, string, string][] = [[45, '#3d4a7a', '#2b3459'], [20, '#4f86c6', '#38639a'], [10, '#4fae8c', '#357a61'], [5, '#e0a03a', '#a8752a'], [2, '#e2574c', '#a63c34'], [0.7, '#fff4c2', '#e8d68a']];
    for (const [r, up, down] of cols) {
      for (const [half, col] of [[-1, up], [1, down]] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(0, 0, r, half < 0 ? Math.PI : 0, half < 0 ? 2 * Math.PI : Math.PI);
        c.fill();
      }
    }
    c.strokeStyle = 'rgba(12, 16, 28, 0.75)';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (let r = 0.7; r < 45; r *= 1.2) {
        c.lineWidth = r * 0.03;
        c.beginPath();
        c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(a) * r * 1.21, Math.sin(a) * r * 1.21);
        c.stroke();
      }
    }
  } else if (which === 'page') {
    c.fillStyle = '#f7f3e8';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    c.fillStyle = '#20242e';
    c.textAlign = 'left';
    const size = 2.5;
    c.font = `${size}px Georgia, serif`;
    let [x, y] = [-32, -19.5];
    for (const w of WORDS) {
      const l = c.measureText(w).width;
      if (x + l > 32.5) [x, y] = [-32, y + 4.3];
      c.fillText(w, x, y);
      x += l + 0.8;
    }
  } else if (which === 'friends') {
    const g = c.createLinearGradient(0, -24, 0, 24);
    g.addColorStop(0, '#a9d3ea');
    g.addColorStop(0.42, '#dcebd2');
    g.addColorStop(0.43, '#93bd7b');
    g.addColorStop(1, '#6f9f5e');
    c.fillStyle = g;
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    const r = rng(5);
    for (let i = 0; i < 160; i++) {
      c.strokeStyle = r() < 0.5 ? '#5d8c4e' : '#7fb06a';
      c.lineWidth = 0.25;
      const [x, y] = [r() * FW - FW / 2, 0 + r() * 24];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + r() - 0.5, y - 1.2);
      c.stroke();
    }
    capyHead(c, -20, 3, 7, 'yum');
    capyHead(c, 0, 1, 7, 'calm');
    capyHead(c, 20, 4, 7, 'no');
    c.fillStyle = '#e8b53c';
    c.beginPath();
    c.arc(29, -18, 3, 0, 7);
    c.fill();
  } else {
    c.fillStyle = '#f7f3e8';
    c.fillRect(-FW / 2, -FH / 2, FW, FH);
    c.fillStyle = '#20242e';
    const letters = 'KAPYBRSNEUTOFGHLMDVW';
    let k = 0;
    [1.4, 3, 6.2, 12.5, 24.5].forEach((e, ring) => {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = ((i + (ring % 2) * 0.5) / n) * Math.PI * 2;
        const [x, y] = [e * Math.cos(a), e * Math.sin(a)];
        c.font = `700 ${0.52 * (e + 0.5)}px Arial, sans-serif`;
        c.fillText(letters[k++ % letters.length], x, y);
      }
    });
    c.beginPath();
    c.arc(0, 0, 0.12, 0, 7);
    c.fill();
  }
}
