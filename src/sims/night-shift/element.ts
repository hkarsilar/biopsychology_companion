import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, rng } from '../shared/canvas';
import { BrainVolume } from '../shared/brain/volume';
import { GRAIN, HeadSlice, LOOK, type Scan } from '../shared/brain/head-slice';
import { ANSWERS, CASES, judge, minutes, SCAN_NAME, spent, type Answer, type Verdict } from './model';

/**
 * <nc-night-shift>: six people, four kinds of scan, one clock.
 *
 * Attributes: preset, patient (1 to 6), present, lab-href.
 */

export const SHIFT_PRESETS: Record<string, { patient: number; scan?: Scan }> = {
  start: { patient: 0 },
  same: { patient: 1 },
  bike: { patient: 2 },
  slow: { patient: 3 },
  metal: { patient: 4 },
  exam: { patient: 5 },
};
const SCANS: Scan[] = ['ct', 't1', 't2', 'diffusion'];
const START = 2 * 60 + 10;
const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

interface File {
  scans: Scan[];
  shown: Scan | null;
  z: number;
  answer: Answer | null;
  verdict: Verdict | null;
  stopped: boolean;
}
const fresh = (i: number): File => ({ scans: [], shown: null, z: CASES[i].z, answer: null, verdict: null, stopped: false });

export class NightShiftElement extends SimElement {
  private vol: BrainVolume | null = null;
  private i = 0;
  private files: File[] = CASES.map((_, i) => fresh(i));
  private pic = document.createElement('canvas');
  private grain: Float32Array | null = null;
  private key = '';

  protected build(): void {
    this.html(`
      <style>
        .who { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.8rem; } .who button { min-height: 2.2rem; padding: 0.2rem 0.75rem; }
        .main { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); gap: 1.1rem; align-items: start; }
        .c-scan { aspect-ratio: 184 / 222; cursor: ns-resize; } .card { border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); padding: 0.8rem 0.95rem; } .card h3 { margin: 0 0 0.3rem; font-family: var(--font-display); font-size: 1.1em; } .card p { margin: 0; }
        .side h4 { margin: 0.9rem 0 0; font-size: 0.95em; } .order { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; margin-top: 0.4rem; } .order button { flex-direction: column; gap: 0; min-height: 3.1rem; padding: 0.3rem 0.5rem; border-radius: var(--radius-s); } .order small { font-weight: 400; font-size: 0.8em; color: var(--text-muted); }
        .answers { gap: 0.35rem; margin-top: 0.4rem; } .answers button { min-height: 2.2rem; padding: 0.2rem 0.75rem; } .answers button.right { border-color: var(--good); background: color-mix(in srgb, var(--good) 15%, transparent); } .answers button.wrong { border-color: var(--bad); }
        .clock { font-family: var(--font-mono); font-size: 0.95em; margin: 0; } .say { min-height: 9em; margin-top: 0.8rem; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 620px) { .main { grid-template-columns: minmax(0, 1fr); } .side { order: -1; } }
      </style>
      <div class="sim" part="sim">
        ${head('Night shift', 'Six people. Order as many scans as you like, but look at the clock.', '<p class="clock"></p>')}
        <p class="wait">Loading the heads…</p>
        <div class="main" hidden>
          <div>
            <div class="shown">${seg('scan', 'Which picture do you look at?', SCANS.map((s) => [s, SCAN_NAME[s]]))}</div>
            <figure style="margin-top:0.6rem"><canvas class="c-scan" tabindex="0" role="application" aria-label="The scan. Arrow up and down move the slice."></canvas><figcaption>You look from the feet: the right side of the person is on the left. Drag up and down to move the slice.</figcaption></figure>
            ${slider('z', 'Slice, from the bottom to the top of the head', -26, 60, 2)}
          </div>
          <div class="side">
            <div class="who" role="group" aria-label="The six people"></div>
            <div class="card"><h3></h3><p></p></div>
            <h4>Order a scan</h4>
            <div class="order">${SCANS.map((s) => `<button type="button" class="s-${s}">${SCAN_NAME[s]}<small></small></button>`).join('')}</div>
            <h4>What is it?</h4>
            <div class="row answers">${ANSWERS.map(([k, t]) => `<button type="button" data-a="${k}">${t}</button>`).join('')}</div>
            <div class="caption say" aria-live="polite"></div>
            <div class="row"><button type="button" class="next">Next person</button><button type="button" class="reset">Start this person again</button></div>
          </div>
        </div>
        ${footer([['↑ ↓', 'move the slice'], ['R', 'start this person again']])}
      </div>`);
    this.$('.who').innerHTML = CASES.map((c, i) => `<button type="button" data-i="${i}" aria-pressed="false">${c.who.split(',')[0]}</button>`).join('');
    this.root.querySelectorAll<HTMLButtonElement>('.who button').forEach((b) => b.addEventListener('click', () => this.go(Number(b.dataset.i))));
    this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b) => b.addEventListener('click', () => this.decide(b.dataset.a as Answer)));
    for (const s of SCANS) this.on(`.s-${s}`, 'click', () => this.order(s));
    this.onRadio('scan', (v) => {
      this.f.shown = v as Scan;
      this.sync();
    });
    this.onRange('z', (v) => this.move(v));
    this.on('.next', 'click', () => this.go((this.i + 1) % CASES.length));
    this.wireTransport();
    const cv = this.$('.c-scan') as HTMLCanvasElement;
    let from: [number, number] | null = null;
    cv.style.touchAction = 'pan-x';
    cv.addEventListener('pointerdown', (e) => {
      from = [e.clientY, this.f.z];
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (from) this.move(from[1] + Math.round((from[0] - e.clientY) / 6) * 2);
    });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (from = null));
    cv.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      this.move(this.f.z + (e.key === 'ArrowUp' ? 2 : -2));
    });
    this.on('.png', 'click', () => this.savePng([cv], `${CASES[this.i].who}, ${this.f.shown ? SCAN_NAME[this.f.shown] : 'no scan'}`, 'scan.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ patient: this.i + 1 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('patient')) this.go(Math.round(this.numAttr('patient', 1, CASES.length, 1)) - 1);
    void BrainVolume.load().then(
      (v) => {
        this.vol = v;
        this.$('.wait').hidden = true;
        this.$('.main').hidden = false;
        this.sync();
      },
      () => this.text('.wait', 'The heads could not be loaded. Check your connection and reload the page.'),
    );
  }

  private get f(): File {
    return this.files[this.i];
  }
  applyPreset(name: string): void {
    this.go((SHIFT_PRESETS[name] ?? SHIFT_PRESETS.start).patient);
  }
  reset(): void {
    this.files[this.i] = fresh(this.i);
    this.sync();
  }
  stepOnce(): void {}
  protected tick(): void {}

  private go(i: number) {
    this.i = i;
    this.sync();
  }
  private move(z: number) {
    this.f.z = clamp(z, -26, 60);
    this.sync();
  }
  private order(s: Scan) {
    const f = this.f;
    if (s !== 'ct' && CASES[this.i].metal) f.stopped = true;
    else if (!f.scans.includes(s)) {
      f.scans.push(s);
      f.shown = s;
      f.stopped = false;
    } else f.shown = s;
    this.sync();
  }
  private decide(a: Answer) {
    const f = this.f;
    if (f.verdict?.ok) return;
    f.answer = a;
    f.stopped = false;
    f.verdict = judge(CASES[this.i], a, f.scans);
    this.sync();
  }

  private sync() {
    const c = CASES[this.i];
    const f = this.f;
    this.text('.clock', `Arrived ${clock(START)} · now ${clock(START + spent(f.scans))}`);
    this.text('.card h3', c.who);
    this.text('.card p', c.story);
    this.root.querySelectorAll('.who button').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === this.i));
      const t = CASES[i].who.split(',')[0] + (this.files[i].verdict?.ok ? ' ✓' : '');
      if (b.textContent !== t) b.textContent = t;
    });
    for (const s of SCANS) {
      const has = f.scans.includes(s);
      this.$(`.s-${s}`).setAttribute('aria-pressed', String(has));
      this.text(`.s-${s} small`, has ? 'done' : `${minutes(s, f.scans)} minutes${s === 'ct' ? ', X-rays' : ''}`);
      (this.$(`input[name="scan"][value="${s}"]`) as HTMLInputElement).disabled = !has;
    }
    if (f.shown) this.setRadio('scan', f.shown);
    else this.root.querySelectorAll<HTMLInputElement>('input[name="scan"]').forEach((r) => (r.checked = false));
    this.setRange('z', f.z, `${f.z} mm`);
    (this.$('.z') as HTMLInputElement).disabled = !f.shown;
    this.root.querySelectorAll<HTMLElement>('.answers button').forEach((b) => {
      const mine = b.dataset.a === f.answer;
      b.classList.toggle('right', mine && !!f.verdict?.ok);
      b.classList.toggle('wrong', mine && !f.verdict?.ok);
    });
    const LOOKING: Record<Scan, string> = {
      ct: '<strong>CT.</strong> Bone is white, fluid is dark. Fresh blood is brighter than the brain, swelling is darker.',
      t1: '<strong>T1.</strong> White matter is white, fluid is black. Good for the shape of things.',
      t2: '<strong>T2.</strong> Fluid is white, and so is everything that holds too much water.',
      diffusion: '<strong>Diffusion.</strong> Bright where water can hardly move. That happens within minutes when cells die and swell.',
    };
    let s: string;
    if (f.stopped) s = `<strong>Stop!</strong> ${c.metal}`;
    else if (f.verdict) s = `<strong>${f.verdict.ok ? 'Right.' : 'No.'}</strong> ${f.verdict.ok || c.right === 'nothing' ? f.verdict.text : 'Look again. Move through all slices, or order another scan.'}`;
    else if (f.shown) s = `${LOOKING[f.shown]} Move through the slices, then decide.`;
    else s = 'Read the story. What do you want to know first, and which scan tells you?';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const solved = this.files.filter((x) => x.verdict?.ok).length;
    this.text('.next', solved === CASES.length ? 'All six done. Good morning!' : 'Next person');
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-scan') as HTMLCanvasElement;
    if (!this.vol || !cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const f = this.f;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c9d1e2';
    ctx.textBaseline = 'middle';
    const font = getComputedStyle(this).getPropertyValue('--font-body') || 'sans-serif';
    if (!f.shown) {
      ctx.font = `600 15px ${font}`;
      ctx.textAlign = 'center';
      ctx.fillText('No picture yet', w / 2, h / 2);
      return;
    }
    const key = `${this.i} ${f.shown} ${f.z}`;
    if (key !== this.key) {
      this.key = key;
      const c = CASES[this.i];
      const near = c.crack && Math.abs(f.z - c.spots[0].at[2]) < 22 ? c.crack : undefined;
      const s = new HeadSlice(this.vol, f.z, c.spots, near);
      const v = s.look(LOOK[f.shown]);
      if (!this.grain) {
        const r = rng(17);
        this.grain = Float32Array.from({ length: s.w * s.h }, () => (r() + r() + r() - 1.5) * 1.6);
      }
      this.pic.width = s.w;
      this.pic.height = s.h;
      const pc = this.pic.getContext('2d')!;
      const im = pc.createImageData(s.w, s.h);
      const g = GRAIN[f.shown];
      const shift = (f.z * 7919) % 5000;
      for (let q = 0; q < v.length; q++) {
        const air = s.a[q] === 255;
        const x = clamp(air ? Math.abs(this.grain[q]) * 4 : v[q] + this.grain[(q + shift + 5000) % v.length] * g, 0, 255);
        im.data[q * 4] = im.data[q * 4 + 1] = im.data[q * 4 + 2] = x;
        im.data[q * 4 + 3] = 255;
      }
      pc.putImageData(im, 0, 0);
    }
    ctx.imageSmoothingQuality = 'high';
    // Diffusion pictures are coarse
    if (f.shown === 'diffusion') ctx.filter = `blur(${(w / 184) * 0.9}px)`;
    ctx.drawImage(this.pic, 0, 0, w, h);
    ctx.filter = 'none';
    ctx.font = `600 12px ${font}`;
    ctx.fillStyle = '#e8edf8';
    ctx.textAlign = 'left';
    ctx.fillText('R', 12, h / 2);
    ctx.textAlign = 'right';
    ctx.fillText('L', w - 12, h / 2);
    ctx.textAlign = 'left';
    ctx.fillText(SCAN_NAME[f.shown], 12, 18);
  }
}

if (!customElements.get('nc-night-shift')) customElements.define('nc-night-shift', NightShiftElement);
