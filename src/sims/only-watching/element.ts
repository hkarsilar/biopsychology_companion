import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { LETTERS, run, truth, VERDICT, wire, type Result, type Verdict, type Wiring } from './model';

/**
 * <nc-only-watching>: five areas light up during a task. Disturb them one by one and find out which of them do the job.
 *
 * Attributes: preset, seed, twins, present, lab-href.
 */

export const WATCH_PRESETS: Record<string, { seed: number; twins: boolean }> = {
  start: { seed: 2, twins: false },
  twins: { seed: 4, twins: true },
};
/** Where the areas lie on the picture of the brain */
const SPOTS: [number, number][] = [[0.17, 0.42], [0.35, 0.18], [0.36, 0.55], [0.57, 0.36], [0.66, 0.13], [0.8, 0.36]];
const IN: [number, number] = [1.06, 0.62];
const OUT: [number, number] = [0.02, 0.1];
const VERDICTS = Object.keys(VERDICT) as Verdict[];

export class OnlyWatchingElement extends SimElement {
  private seed = 2;
  private twins = false;
  private wiring: Wiring = wire(2, false);
  private luck = rng(1);
  private aim: number[] = [];
  private log: Result[] = [];
  private verdicts: (Verdict | null)[] = [];
  private open = false;
  private t = 0;
  private pic: BrainPicture | null = null;
  private box = { x: 0, y: 0, w: 1, h: 1 };

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 1rem; } .c-main { aspect-ratio: 1.22; cursor: pointer; }
        .aims { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; margin: 0.7rem 0 0; } .aims button { min-width: 2.6rem; padding: 0.25rem 0.6rem; } .go { margin-top: 0.7rem; }
        h4 { margin: 0 0 0.35rem; font-size: 1em; } .book { width: 100%; border-collapse: collapse; font-size: 0.93em; } .book th, .book td { text-align: left; padding: 0.22rem 0.5rem 0.22rem 0; border-bottom: 1px solid var(--border); } .book .bad { color: var(--bad); font-weight: 700; } .book .slow { color: var(--warn); font-weight: 700; }
        .roll { max-height: 11.5rem; overflow: auto; } .judge { display: grid; gap: 0.3rem; margin-top: 1rem; } .judge > div { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; } .judge b { width: 1.4em; } .judge button { padding: 0.15rem 0.6rem; font-size: 0.86em; min-height: 1.9rem; } .judge .mark { font-weight: 700; } .judge .truth { outline: 2.5px solid var(--good); outline-offset: 1px; }
        .row2 { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.8rem; } .say { min-height: 5em; margin-top: 0.9rem; }
        @container (max-width: 640px) { .main { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Needed, or only watching?', 'An invented brain decides whether a photo shows a cat or a dog. Bright areas are busy. Which ones does it need?', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="main">
          <div>
            <canvas class="c-main" role="img" aria-label="A brain from the left side with six areas, A to F"></canvas>
            <div class="aims" role="group" aria-label="Where to hold the coil"><span>Coil on:</span>${LETTERS.map((l, i) => `<button type="button" class="aim${i}">${l}</button>`).join('')}</div>
            <button type="button" class="go step primary">Run 40 trials</button>
          </div>
          <div>
            <h4>Your notebook</h4>
            <div class="roll" tabindex="0" role="region" aria-label="Your notebook"><table class="book"><thead><tr><th>Coil on</th><th>Right</th><th>Time</th></tr></thead><tbody></tbody></table></div>
            <div class="judge" role="group" aria-label="Your verdict"></div>
            <div class="row2"><button type="button" class="check">Check my verdict</button><button type="button" class="fresh">Another brain</button></div>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['→', 'run 40 trials'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    LETTERS.forEach((_, i) => this.on(`.aim${i}`, 'click', () => this.point(i)));
    const cv = this.$('.c-main') as HTMLCanvasElement;
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const [x, y] = [e.clientX - r.left, e.clientY - r.top];
      let [hit, near] = [-1, 34];
      SPOTS.forEach((s, i) => {
        const d = Math.hypot(this.box.x + s[0] * this.box.w - x, this.box.y + s[1] * this.box.h - y);
        if (d < near) [hit, near] = [i, d];
      });
      if (hit >= 0) this.point(hit);
    });
    this.$('.judge').innerHTML = LETTERS.map((l, i) => `<div><b>${l}</b>${VERDICTS.map((v) => `<button type="button" class="j-${i}-${v}" aria-label="${VERDICT[v]}: area ${l}">${VERDICT[v]}</button>`).join('')}<span class="mark m${i}"></span></div>`).join('');
    LETTERS.forEach((_, i) =>
      VERDICTS.forEach((v) =>
        this.on(`.j-${i}-${v}`, 'click', () => {
          if (this.open) return;
          this.verdicts[i] = this.verdicts[i] === v ? null : v;
          this.sync();
        }),
      ),
    );
    this.on('.check', 'click', () => {
      this.open = true;
      if (!this.reducedMotion) this.play();
      this.sync();
    });
    this.on('.fresh', 'click', () => {
      this.seed = 1 + Math.floor(Math.random() * 9999);
      this.setup();
    });
    this.on('.png', 'click', () => this.savePng([cv], 'Needed, or only watching?', 'only-watching.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ seed: this.seed, twins: this.twins ? 1 : 0 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('seed')) this.seed = Math.round(this.numAttr('seed', 1, 99999, this.seed));
    if (this.hasAttribute('twins')) this.twins = this.getAttribute('twins') !== '0';
    this.setup();
    void BrainPicture.load('lateral').then(
      (p) => {
        this.pic = p;
        this.render();
      },
      () => {},
    );
  }

  applyPreset(name: string): void {
    const p = WATCH_PRESETS[name] ?? WATCH_PRESETS.start;
    this.seed = p.seed;
    this.twins = p.twins;
    this.setup();
  }
  reset(): void {
    this.setup();
  }
  stepOnce(): void {
    if (this.open) return;
    if (this.log.length < 40) this.log.push(run(this.wiring, this.aim, this.luck));
    this.sync();
    const roll = this.$('.roll');
    roll.scrollTop = roll.scrollHeight;
  }
  protected tick(dt: number): void {
    this.t += dt;
  }

  private setup() {
    this.pause();
    this.wiring = wire(this.seed, this.twins);
    this.luck = rng(this.seed + 77);
    this.aim = [];
    this.verdicts = LETTERS.map(() => null);
    this.open = false;
    this.t = 0;
    this.log = [run(this.wiring, [], this.luck)];
    this.sync();
  }
  /** One coil, or two at the same time */
  private point(i: number) {
    if (this.open) return;
    this.aim = this.aim.includes(i) ? this.aim.filter((k) => k !== i) : [...this.aim, i].slice(-2);
    this.sync();
  }

  private sync() {
    LETTERS.forEach((_, i) => {
      this.$(`.aim${i}`).setAttribute('aria-pressed', String(this.aim.includes(i)));
      const right = this.verdicts[i] === truth(this.wiring.roles[i]);
      this.text(`.m${i}`, this.open ? (right ? '✓' : '✗') : '');
      VERDICTS.forEach((v) => {
        const b = this.$(`.j-${i}-${v}`);
        b.setAttribute('aria-pressed', String(this.verdicts[i] === v));
        b.classList.toggle('truth', this.open && truth(this.wiring.roles[i]) === v);
      });
    });
    this.$('.book tbody').innerHTML = this.log
      .map((r) => `<tr><td>${r.off.length ? r.off.map((i) => LETTERS[i]).join(' + ') : 'nowhere'}</td><td${r.right < 80 ? ' class="bad"' : ''}>${r.right}%</td><td${r.ms > 520 && r.right >= 80 ? ' class="slow"' : ''}>${r.ms} ms</td></tr>`)
      .join('');
    (this.$('.go') as HTMLButtonElement).disabled = this.open;
    (this.$('.check') as HTMLButtonElement).disabled = this.open || this.verdicts.some((v) => !v);
    const roles = this.wiring.roles;
    const single = new Set(this.log.filter((r) => r.off.length === 1).map((r) => r.off[0]));
    const last = this.log[this.log.length - 1];
    const wrong = roles.filter((r, i) => truth(r) !== this.verdicts[i]).length;
    let s: string;
    if (this.open) {
      s = wrong ? `<strong>${6 - wrong} of 6.</strong> Green marks the truth, and the picture shows the wiring. ` : '<strong>All six are right.</strong> ';
      s += this.twins
        ? 'Two areas can stand in for each other. With one coil you see almost nothing, only a little delay. You need two coils to prove that they matter.'
        : 'In the scanner, the watchers look just as busy as the others. They get the signal too, but nobody waits for what they say.';
    } else if (this.log.length === 1) s = 'Without a coil, the answers are nearly always right. Five of the six areas are busy. <strong>Can you already say which ones matter?</strong> Hold the coil to one of them and run 40 trials.';
    else if (last.off.length === 2 && last.right < 80 && last.off.every((i) => this.log.some((r) => r.off.length === 1 && r.off[0] === i && r.right >= 80))) s = `<strong>That is new.</strong> Without ${LETTERS[last.off[0]]} it works, and without ${LETTERS[last.off[1]]} too. Without both it does not. Each of them can do the job of the other.`;
    else if (last.right < 80) s = `<strong>${last.right} percent, nearly the same as guessing.</strong> Without ${last.off.map((i) => LETTERS[i]).join(' and ')}, the answer does not get through.`;
    else if (last.off.length && last.ms > 520) s = `<strong>Still right, but slower.</strong> The brain found another way. Which area is standing in? You can hold two coils at the same time.`;
    else if (last.off.length) s = `<strong>Nothing happens.</strong> ${last.off.every((i) => roles[i] === 'idle') ? 'It was not busy anyway.' : `${last.off.map((i) => LETTERS[i]).join(' and ')} may be as bright as the others, but the task works without.`}`;
    else s = 'No coil, and no change.';
    if (!this.open && single.size === 6) s += ' <strong>Time for your verdict.</strong>';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', accent: '--accent', good: '--good', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const wide = Math.min(w * 0.88, h * 1.06);
    const tall = wide / 1.2;
    const box = (this.box = { x: (w - wide) / 2 - w * 0.01, y: (h - tall) / 2 + h * 0.03, w: wide, h: tall });
    if (this.pic) {
      this.pic.paint('#8d8b98', () => null, 'plain');
      ctx.globalAlpha = 0.55;
      this.pic.draw(ctx, box.x, box.y, wide);
      ctx.globalAlpha = 1;
    }
    const at = ([u, v]: [number, number]): [number, number] => [box.x + u * wide, box.y + v * tall];
    const R = Math.max(15, wide * 0.045);
    const roles = this.wiring.roles;
    const spot = (i: number) => (i === -1 ? at(IN) : i === 6 ? at(OUT) : at(SPOTS[i]));
    if (this.open) {
      for (const [a, b] of this.wiring.arrows) {
        const [p, q] = [spot(a), spot(b)];
        const main = b === 6 || roles[b] !== 'watcher';
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const m = [(p[0] + q[0]) / 2 - ((q[1] - p[1]) / d) * d * 0.16, (p[1] + q[1]) / 2 + ((q[0] - p[0]) / d) * d * 0.16];
        const on = (t: number): [number, number] => [(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * m[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * m[1] + t * t * q[1]];
        const [t0, t1] = [a === -1 ? 0.12 : (R + 3) / d, b === 6 ? 0.8 : 1 - (R + 9) / d];
        ctx.strokeStyle = main ? pal.good : pal.muted;
        ctx.lineWidth = main ? 4 : 2.5;
        ctx.setLineDash(main ? [] : [6, 5]);
        ctx.beginPath();
        for (let k = 0; k <= 24; k++) ctx.lineTo(...on(t0 + ((t1 - t0) * k) / 24));
        ctx.stroke();
        ctx.setLineDash([]);
        const [e, f] = [on(t1), on(t1 - 0.04)];
        const g = Math.atan2(e[1] - f[1], e[0] - f[0]);
        ctx.fillStyle = main ? pal.good : pal.muted;
        ctx.beginPath();
        ctx.moveTo(e[0] + Math.cos(g) * 9, e[1] + Math.sin(g) * 9);
        ctx.lineTo(e[0] + Math.cos(g + 2.3) * 8, e[1] + Math.sin(g + 2.3) * 8);
        ctx.lineTo(e[0] + Math.cos(g - 2.3) * 8, e[1] + Math.sin(g - 2.3) * 8);
        ctx.fill();
        if (this.playing) {
          const [x, y] = on(t0 + (t1 - t0) * ((this.t * 0.7) % 1));
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.font = `600 ${Math.max(12, wide / 38)}px ${pal.font}`;
      ctx.fillStyle = pal.text;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillText('photo', Math.min(w - 8, at(IN)[0] + 8), at(IN)[1] + 12);
      ctx.textAlign = 'left';
      ctx.fillText('answer', Math.max(8, at(OUT)[0] - 20), at(OUT)[1] - 12);
    }
    SPOTS.forEach((s, i) => {
      const [x, y] = at(s);
      const busy = roles[i] !== 'idle';
      if (busy) {
        const g = ctx.createRadialGradient(x, y, R * 0.6, x, y, R * 2.1);
        g.addColorStop(0, 'rgba(255, 150, 40, 0.75)');
        g.addColorStop(1, 'rgba(255, 150, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, R * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.fillStyle = busy ? '#ffb347' : '#c9c7d2';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1b1030';
      ctx.stroke();
      ctx.fillStyle = '#1b1030';
      ctx.font = `700 ${R * 1.05}px ${pal.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(LETTERS[i], x, y + 1);
      if (this.aim.includes(i) && !this.open) {
        // The coil, a small eight
        for (const side of [-1, 1]) {
          for (const [lw, c] of [[9, '#2d3350'], [4.5, '#a9b2ff']] as const) {
            ctx.strokeStyle = c;
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.arc(x + side * R * 1.3, y, R * 1.25, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    });
  }
}

if (!customElements.get('nc-only-watching')) customElements.define('nc-only-watching', OnlyWatchingElement);
