import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, smoothstep, withAlpha } from '../shared/canvas';
import { average, CALM, cells, clear, GROWN, LAST, LIMIT, LINKED, MICE, test as trial, young, type Box } from './model';

/**
 * <nc-cell-nursery>: two boxes of mice, the new neurons in their hippocampus, and a test of courage.
 *
 * Attributes: preset (start | early | rays | control | wheel | stress), lab-href.
 */
type Key = keyof Box;
const KEYS: [Key, string][] = [
  ['tablets', 'SSRI every day'],
  ['wheel', 'running wheel'],
  ['stress', 'stress every day'],
  ['xray', 'X-rays on day 0'],
];
export const NURSERY_PRESETS: Record<string, { a: Partial<Box>; b: Partial<Box>; day: number }> = {
  start: { a: {}, b: { tablets: true }, day: 0 },
  early: { a: {}, b: { tablets: true }, day: 5 },
  rays: { a: { xray: true }, b: { xray: true, tablets: true }, day: 28 },
  control: { a: {}, b: { xray: true }, day: 28 },
  wheel: { a: {}, b: { wheel: true }, day: 28 },
  stress: { a: { stress: true }, b: { stress: true, tablets: true }, day: 42 },
};
const [A, B] = ['#3d8fd1', '#e08a2e'];
const [BABY, YOUNG] = ['#9adbb0', '#35b36a'];
const PAPER = '#f4f1e8';
const span = (s: number) => {
  const r = Math.round(s / 5) * 5;
  return r < 60 ? `${r} s` : `${Math.floor(r / 60)} min${r % 60 ? ` ${r % 60} s` : ''}`;
};

export class CellNurseryElement extends SimElement {
  private boxes: Box[] = [{ ...CALM }, { ...CALM }];
  private day = 0;
  /** Seconds into the test, or -1 while there is none */
  private clock = -1;
  private times: number[][] = [[], []];
  private rest = (() => {
    const r = rng(90);
    return Array.from({ length: 150 }, (_, i) => ({ x: ((i % 30) + 0.5 + (Math.floor(i / 30) % 2) * 0.5 + 0.35 * (r() - 0.5)) / 30.5, row: Math.floor(i / 30) + 0.35 * (r() - 0.5) }));
  })();

  protected build(): void {
    const card = (i: number, n: string) => `
      <section class="box b${i}" aria-label="Box ${n}"><h4><i></i>Box ${n}</h4>
        <div class="set">${KEYS.map(([k, t]) => `<label class="toggle"><input type="checkbox" data-b="${i}" data-k="${k}"><span>${t}</span></label>`).join('')}</div>
        <canvas class="c-n${i}" role="img"></canvas><p class="n n${i}"></p></section>`;
    this.html(`
      <style>
        .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; } .box h4 { margin: 0 0 0.2rem; font-size: 1rem; display: flex; align-items: center; gap: 0.45rem; } .box h4 i { width: 0.8em; height: 0.8em; border-radius: 3px; } .b0 h4 i { background: ${A}; } .b1 h4 i { background: ${B}; } .set { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 0.8rem; margin-bottom: 0.6rem; } .set .toggle { margin-top: 0.3rem; font-size: 0.94em; line-height: 1.3; } .box canvas { height: 200px; } .n { margin: 0.35rem 0 0; font-size: 0.92em; } .legend { margin-top: 0.5rem; } .legend i { border-radius: 50%; } .bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.3rem 1.2rem; align-items: end; margin: 0.3rem 0 0.8rem; } .bar .try { white-space: normal; } .c-test { height: 330px; } .say { margin: 0.7rem 0 0; min-height: 6.4em; } .say p { margin: 0 0 0.45rem; }
        @container (max-width: 560px) { .pair { gap: 0.7rem; } .set { grid-template-columns: minmax(0, 1fr); } .box canvas { height: 170px; } .c-test { height: 300px; } .bar { grid-template-columns: minmax(0, 1fr); } .say { min-height: 11em; } }
      </style>
      <div class="sim" part="sim">
        ${head('A nursery for neurons', 'The dentate gyrus of two groups of mice, and what they dare to do', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="step" type="button">One week</button><button class="reset" type="button" aria-label="Back to day 0" title="Back to day 0">↺</button></div>')}
        <div class="pair">${card(0, 'A')}${card(1, 'B')}</div>
        <div class="legend"><span><i style="background:${BABY}"></i>born less than two weeks ago</span><span><i style="background:${YOUNG}"></i>young and connected</span><span><i style="background:#8d99ae"></i>grown up</span></div>
        <div class="bar">${slider('day', 'Day', 0, LAST, 1)}<button class="try" type="button">Test the mice today</button></div>
        <canvas class="c-test" role="img"></canvas>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['.', 'one week'], ['T', 'test the mice'], ['R', 'back to day 0']])}
      </div>`);
    this.wireTransport({ t: () => this.examine() });
    this.root.querySelectorAll<HTMLInputElement>('.set input').forEach((q) =>
      q.addEventListener('change', () => {
        this.boxes[Number(q.dataset.b)][q.dataset.k as Key] = q.checked;
        this.leave();
      }),
    );
    this.onRange('day', (v) => {
      this.day = v;
      this.leave();
    });
    this.on('.try', 'click', () => this.examine());
    this.on('.png', 'click', () => this.savePng(['.c-n0', '.c-n1', '.c-test'].map((s) => this.$(s) as HTMLCanvasElement), 'A nursery for neurons', 'cell-nursery.png'));
    this.on('.link', 'click', () => {
      const same = (o: Partial<Box>, b: Box) => KEYS.every(([k]) => !!o[k] === b[k]);
      const k = Object.keys(NURSERY_PRESETS).find((n) => same(NURSERY_PRESETS[n].a, this.boxes[0]) && same(NURSERY_PRESETS[n].b, this.boxes[1]) && NURSERY_PRESETS[n].day === Math.round(this.day));
      void this.copyLinkWith({ preset: k ?? 'start' });
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = NURSERY_PRESETS[name] ?? NURSERY_PRESETS.start;
    this.boxes = [{ ...CALM, ...p.a }, { ...CALM, ...p.b }];
    this.day = p.day;
    this.root.querySelectorAll<HTMLInputElement>('.set input').forEach((q) => (q.checked = this.boxes[Number(q.dataset.b)][q.dataset.k as Key]));
    this.leave();
  }
  /** Something has changed, so an old test does not count any more */
  private leave() {
    this.clock = -1;
    this.pause();
    this.sync();
  }
  reset(): void {
    this.day = 0;
    this.leave();
  }
  stepOnce(): void {
    this.day = this.day >= LAST ? 0 : Math.min(LAST, (Math.floor(this.day / 7 + 0.001) + 1) * 7);
    this.leave();
  }
  private examine() {
    const d = Math.round(this.day);
    this.day = d;
    this.times = this.boxes.map((b, i) => trial(b, d, 1013 + d * 31 + i * 7919));
    this.clock = 0;
    if (this.reducedMotion) {
      this.clock = LIMIT;
      this.pause();
      this.sync();
    } else this.play();
  }
  protected onPlayState(): void {
    if (this.playing) {
      if (this.clock >= LIMIT) this.clock = -1;
      if (this.clock < 0 && this.day >= LAST) this.day = 0;
      if (this.reducedMotion && this.clock < 0) {
        this.day = LAST;
        this.playing = false;
      }
    }
    super.onPlayState();
    this.sync();
  }
  protected tick(dt: number): void {
    if (this.clock >= 0) {
      this.clock = Math.min(LIMIT, this.clock + dt * 70);
      if (this.clock >= LIMIT) {
        this.pause();
        this.sync();
      } else this.render();
      return;
    }
    const old = Math.floor(this.day);
    this.day = Math.min(LAST, this.day + dt * 4);
    if (this.day >= LAST) {
      this.pause();
      this.sync();
    } else if (Math.floor(this.day) !== old) this.sync();
    else this.render();
  }

  private words(): string {
    const d = Math.floor(this.day);
    const [a, b] = this.boxes;
    const diff = KEYS.filter(([k]) => a[k] !== b[k]).map(([k]) => k);
    const [ya, yb] = this.boxes.map((x) => Math.round(young(x, this.day) * 100));
    if (this.clock < 0) {
      if (d === 0) return '<p><strong>Day 0.</strong> Until today, both boxes were the same. In the lowest row of cells, new neurons are born every day, and about half of them die within two weeks. Press “Play”, or go to a day and test the mice.</p>';
      if (!diff.length) return `<p><strong>Day ${d}.</strong> Nothing is different between the boxes. Give one of them something that the other one does not have.</p>`;
      return `<p><strong>Day ${d}.</strong> Young, connected neurons: ${ya}% in box A and ${yb}% in box B, compared with normal mice. ${d < 14 && diff.includes('tablets') && !a.xray && !b.xray ? 'More cells are being born with the SSRI, but they are not connected yet.' : 'Do the mice behave differently? Test them.'}</p>`;
    }
    if (this.clock < LIMIT) return '<p><strong>The test.</strong> The mice are hungry, and there is food in the middle. But the middle is open and brightly lit, and mice are afraid of such places. How long does it take until they dare?</p>';
    const [ma, mb] = this.times.map(average);
    const sure = clear(this.times[0], this.times[1]);
    const first = `<p><strong>Day ${d}: box A needed ${span(ma)} on average, box B ${span(mb)}.</strong> ${sure ? 'This is more than chance.' : Math.abs(ma - mb) < 12 ? 'That is the same.' : 'Such a difference can easily be chance.'}</p>`;
    let then: string;
    if (!diff.length) then = 'Both boxes were treated in the same way. What you see is how much twelve mice differ from twelve other mice.';
    else if (diff.length > 1) then = `Careful: ${diff.length === 2 ? 'two things' : `${diff.length} things`} are different between the boxes. Whatever you find, you will not know which of them was the reason. Change only one.`;
    else if (diff[0] === 'tablets') {
      if (a.xray) then = 'The same tablets, for the same time, but no new neurons, and here the tablets do nothing. In this test, the new neurons are needed for the effect.';
      else if (sure) then = `${a.stress ? 'The tablets take away what the stress has done.' : 'The mice with the SSRI are braver, now that more new neurons are connected.'} But are the neurons the reason, or do the two only go together? Tick “X-rays” in <em>both</em> boxes.`;
      else then = d < 14 ? `The SSRI has blocked its transporters for ${d === 1 ? 'one day' : `${d} days`}, and still there is nothing to see. The additional cells are babies. Try again on day 28.` : 'The additional neurons are only just getting connected. Wait another week.';
    } else if (diff[0] === 'xray') then = a.tablets ? 'Both boxes had the SSRI. Without new neurons, its effect is lost.' : 'X-rays alone change nothing in this test. This is an important control: the mice are not simply ill from the rays.';
    else if (diff[0] === 'wheel') then = a.xray ? 'Without new neurons, the wheel does not help in this test.' : sure ? 'Running works without any tablet. It brings about more births, and more of the cells survive.' : 'The new cells of the running mice are not connected yet.';
    else then = sure ? 'Stress makes the mice more careful, and there are fewer new neurons. But the X-rays also took the neurons away without making the mice careful. So the missing neurons are not the reason, or not the only one.' : 'So far, the stress shows little effect.';
    return `${first}<p>${then}</p>`;
  }
  private sync() {
    this.setRange('day', Math.floor(this.day), `day ${Math.floor(this.day)}`);
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.boxes.forEach((b, i) => {
      const y = Math.round(young(b, this.day) * 100);
      this.text(`.n${i}`, `Young, connected neurons: ${y}%`);
      const list = cells(b, this.day);
      this.$(`.c-n${i}`).setAttribute('aria-label', `The nursery of box ${'AB'[i]} on day ${Math.floor(this.day)}: ${list.filter((c) => c.gone < 0 && c.age < LINKED).length} cells younger than two weeks, ${list.filter((c) => c.gone < 0 && c.age >= LINKED && c.age < GROWN).length} young and connected.`);
    });
    const done = this.clock >= LIMIT;
    this.$('.c-test').setAttribute('aria-label', done ? `Result of the test. Average time until a mouse ate: box A ${span(average(this.times[0]))}, box B ${span(average(this.times[1]))}.` : 'Two bright, open fields with food in the middle, one for each box. No test has been finished on this day.');
    this.render();
  }

  protected render(): void {
    this.nursery(0);
    this.nursery(1);
    this.arena();
  }
  private nursery(i: number) {
    const cv = this.$(`.c-n${i}`) as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', bg: '--bg', soft: '--surface-2' });
    c.clearRect(0, 0, w, h);
    const r = clamp(w / 70, 3, 5.4);
    const bend = (x: number) => 16 * (1 - (2 * x - 1) ** 2);
    const base = h - 34;
    const top = base - Math.min(74, h * 0.38);
    const Y = (x: number, v: number) => base - v * (base - top) - bend(x);
    // The layer of grown-up cells
    c.fillStyle = withAlpha(pal.soft, 0.9);
    c.beginPath();
    for (let q = 0; q <= 20; q++) c.lineTo((q / 20) * w, Y(q / 20, 1.1));
    for (let q = 20; q >= 0; q--) c.lineTo((q / 20) * w, Y(q / 20, -0.16));
    c.fill();
    c.fillStyle = withAlpha('#8d99ae', 0.38);
    for (const g of this.rest) {
      c.beginPath();
      c.arc(g.x * w, Y(g.x, 0.16 + g.row * 0.19), r, 0, 7);
      c.fill();
    }
    // A narrow picture shows every second cell, the same ones in both boxes
    const list = cells(this.boxes[i], this.day).filter((g) => w > 240 || g.id % 2);
    const tree = (x: number, y: number, len: number, tip: number, col: string, lw: number, side: number) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      const fork = Math.max(tip, y - len * 0.45);
      const end = Math.max(tip, y - len);
      c.moveTo(x, y);
      c.lineTo(x + side * 2, fork);
      if (len > 26) {
        c.lineTo(x + side * 2 - 7, end);
        c.moveTo(x + side * 2, fork);
        c.lineTo(x + side * 2 + 7, end + 5);
      }
      c.stroke();
    };
    for (const kind of [2, 1, 0]) {
      for (const g of list) {
        const k = g.age < LINKED ? 0 : g.age < GROWN ? 1 : 2;
        if (k !== kind) continue;
        const x = 6 + g.x * (w - 12);
        const y = Y(g.x, -0.02 + (0.12 + 0.38 * g.up) * smoothstep(3, 24, g.age));
        if (g.gone >= 0) {
          c.strokeStyle = withAlpha(BABY, 0.9 * (1 - g.gone / 2.6));
          c.lineWidth = 1.2;
          c.beginPath();
          c.arc(x, y, r * (0.8 + g.gone * 0.5), 0, 7);
          c.stroke();
          continue;
        }
        const col = [BABY, YOUNG, '#8d99ae'][k];
        const len = smoothstep(7, 26, g.age) * (base - 14);
        if (len > 3) tree(x, y - r * 0.6, len, 26 + 14 * g.up, withAlpha(col, k === 2 ? 0.28 : 0.75), k === 2 ? 1 : 1.5, g.up > 0.5 ? 1 : -1);
        c.fillStyle = k === 2 ? withAlpha(col, 0.8) : col;
        c.beginPath();
        c.arc(x, y, r * (k ? 1 : 0.7), 0, 7);
        c.fill();
      }
    }
    c.fillStyle = pal.text;
    c.font = '600 12.5px system-ui, sans-serif';
    c.fillText(`day ${Math.floor(this.day)}`, 8, 17);
    c.fillStyle = pal.muted;
    c.font = '12.5px system-ui, sans-serif';
    c.fillText('new cells are born here', 8, h - 8);
    if (this.boxes[i].xray) {
      c.textAlign = 'right';
      c.fillText('hardly any births', w - 8, 17);
      c.textAlign = 'left';
    }
  }
  private mouse(c: CanvasRenderingContext2D, x: number, y: number, a: number, s: number, col: string) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s, s);
    c.strokeStyle = '#c98f8f';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-8, 0);
    c.quadraticCurveTo(-14, 5, -19, 0);
    c.stroke();
    c.fillStyle = '#6d6a72';
    c.beginPath();
    c.ellipse(0, 0, 9, 5.6, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(5, -4.4);
    c.lineTo(14, 0);
    c.lineTo(5, 4.4);
    c.fill();
    c.fillStyle = '#d9a3a3';
    for (const q of [-1, 1]) {
      c.beginPath();
      c.arc(5.5, 4.3 * q, 2.6, 0, 7);
      c.fill();
    }
    c.fillStyle = col;
    c.beginPath();
    c.arc(-2, 0, 2.7, 0, 7);
    c.fill();
    c.restore();
  }
  private arena() {
    const cv = this.$('.c-test') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border' });
    c.clearRect(0, 0, w, h);
    const small = w < 560;
    const t = this.clock;
    const line = small ? 100 : 104;
    const ah = h - line - 34;
    const aw = (w - 36) / 2;
    c.textAlign = 'center';
    [A, B].forEach((col, i) => {
      const x0 = 12 + i * (aw + 12);
      const y0 = 28;
      const [cx, cy] = [x0 + aw / 2, y0 + ah / 2];
      c.fillStyle = PAPER;
      roundRect(c, x0, y0, aw, ah, 14);
      c.fill();
      const g = c.createRadialGradient(cx, cy, 4, cx, cy, Math.min(aw, ah) * 0.62);
      g.addColorStop(0, 'rgba(255, 236, 150, 0.95)');
      g.addColorStop(1, 'rgba(255, 236, 150, 0)');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#a8763e';
      c.beginPath();
      c.arc(cx, cy, 7, 0, 7);
      c.fill();
      const s = small ? 0.8 : 1.05;
      const eaten = t < 0 ? 0 : this.times[i].filter((q) => q <= t && q < LIMIT).length;
      for (let m = 0; m < MICE; m++) {
        const a = ((m + 0.5) / MICE) * Math.PI * 2;
        const [ex, ey] = [clamp(cx + Math.cos(a) * aw * 0.62, x0 + 17, x0 + aw - 17), clamp(cy + Math.sin(a) * ah * 0.66, y0 + 16, y0 + ah - 16)];
        const [fx, fy] = [cx + Math.cos(a) * 24 * s, cy + Math.sin(a) * 21 * s];
        const q = t < 0 ? 0 : t >= LIMIT && this.times[i][m] >= LIMIT ? 0 : smoothstep(this.times[i][m] - 26, this.times[i][m], t);
        const fidget = q > 0 || this.reducedMotion || t < 0 ? 0 : 0.35 * Math.sin(t * 0.09 + m * 2.3);
        // Along the wall until it dares, then straight to the food
        this.mouse(c, ex + (fx - ex) * q, ey + (fy - ey) * q, q > 0 ? a + Math.PI : a + Math.PI / 2 + fidget, s, col);
      }
      c.fillStyle = pal.text;
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(t < 0 ? `Box ${'AB'[i]}` : small ? `${'AB'[i]}: ${eaten} of ${MICE} have eaten` : `Box ${'AB'[i]}: ${eaten} of ${MICE} have eaten`, cx, 18);
    });
    // The time line
    const [L, R] = [22, w - 22];
    const X = (s: number) => L + (s / LIMIT) * (R - L);
    const y = h - 24;
    c.strokeStyle = pal.border;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(L, y);
    c.lineTo(R, y);
    c.stroke();
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    for (let m = 0; m <= 8; m += small ? 2 : 1) {
      c.fillRect(X(m * 60) - 0.5, y, 1, 5);
      c.fillText(m === 8 ? '8 min' : String(m), X(m * 60), y + 18);
    }
    if (t < 0) {
      c.fillText('time until each mouse eats: not tested yet', w / 2, y - 26);
      c.textAlign = 'left';
      return;
    }
    [A, B].forEach((col, i) => {
      const yy = y - 48 + i * 28;
      c.fillStyle = withAlpha(col, 0.85);
      this.times[i].forEach((q) => {
        if (q > t) return;
        c.beginPath();
        c.arc(X(q), yy, 5, 0, 7);
        c.fill();
      });
      if (t >= LIMIT) {
        c.fillStyle = pal.text;
        c.fillRect(X(average(this.times[i])) - 1.5, yy - 11, 3, 22);
      }
    });
    if (t < LIMIT) {
      c.strokeStyle = pal.text;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(X(t), y - 62);
      c.lineTo(X(t), y);
      c.stroke();
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-cell-nursery')) customElements.define('nc-cell-nursery', CellNurseryElement);
