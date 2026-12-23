import { SimElement } from '../shared/sim-element';
import { clamp, footer, head } from '../shared/kit';
import { fitCanvas } from '../shared/canvas';
import { click } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { chart, handleAt, pathway, PH, PW } from '../cut-the-pathway/draw';
import { look } from '../cut-the-pathway/element';
import { inField, nameOf, SITES, type Side, type Site } from '../cut-the-pathway/model';
import { answers, grid, judge, PATIENTS, pupils } from './model';

/**
 * <nc-field-test>: seven patients. Show them small lights, draw the map of what they see, and find the place of the damage.
 *
 * Attributes: preset (door | left-eye | one-eye | cupboard | dog | reading | hole), patient, lab-href.
 */
export const FIELD_PRESETS: Record<string, string> = Object.fromEntries([['start', 'door'], ...PATIENTS.map((p) => [p.id, p.id])]);
interface Mark {
  x: number;
  y: number;
  seen: boolean;
}
type Answer = Site | 'none';
/** Tests per second when the machine does it */
const FAST = 14;

export class FieldTestElement extends SimElement {
  private who = 0;
  private marks: Record<Side, Mark[]> = { L: [], R: [] };
  private flash: { eye: Side; x: number; y: number; left: number } | null = null;
  private cursor: Record<Side, [number, number]> = { L: [0, 20], R: [0, 20] };
  private queue: { eye: Side; x: number; y: number }[] = [];
  private wait = 0;
  private answer: Answer | null = null;
  private solved = new Set<string>();
  private open = false;
  private lastSaid = '';
  private light = '';

  protected build(): void {
    this.html(`
      <style>
        .people { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.4rem; } .people button { min-width: 2.9rem; } .card { min-height: 6.2em; margin: 0.8rem 0; } .card q { font-size: 1.1em; font-style: italic; } .charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8rem; } .charts canvas { aspect-ratio: 184 / 124; cursor: crosshair; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.7rem 0; align-items: center; }
        .said { min-height: 3.2em; margin: 0 0 0.4rem; } .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: start; margin-top: 0.9rem; } .c-path { aspect-ratio: ${PW} / ${PH}; cursor: pointer; } h4 { margin: 0 0 0.4rem; font-size: 1em; } .sites { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.35rem; } .sites button { white-space: normal; font-size: 0.82em; line-height: 1.2; min-height: 2.6rem; padding: 0.3rem 0.6rem; border-radius: 10px; } .sites .wide { grid-column: 1 / -1; } .end { min-height: 9em; margin: 0.8rem 0 0; } .check { margin-top: 0.7rem; }
        @container (max-width: 700px) { .low { grid-template-columns: minmax(0, 1fr); } }
        @container (max-width: 520px) { .charts { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Where is the damage?', 'Seven patients, one small light, and your head.', '<div class="transport"><button class="next" type="button">Next patient</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="people" role="group" aria-label="Patients">${PATIENTS.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="false" aria-label="${i + 1}: ${p.who}">${i + 1}</button>`).join('')}</div>
        <div class="caption card" aria-live="polite"></div>
        <div class="charts">
          <figure><canvas class="c-L" tabindex="0" role="application"></canvas><figcaption><b>Left eye</b>, the right one is covered</figcaption></figure>
          <figure><canvas class="c-R" tabindex="0" role="application"></canvas><figcaption><b>Right eye</b>, the left one is covered</figcaption></figure>
        </div>
        <div class="bar"><button type="button" class="auto primary">Let the machine test both eyes</button><button type="button" class="pupil">Test the pupils</button><button type="button" class="wipe">Wipe the maps</button></div>
        <p class="said" aria-live="polite"></p>
        <div class="low">
          <figure><canvas class="c-path" role="img"></canvas></figure>
          <div><h4>Where is the damage?</h4>
            <div class="sites">${SITES.map((s) => `<button type="button" data-id="${s.id}"${s.id === 'chiasm' ? ' class="wide"' : ''} aria-pressed="false">${s.name}</button>`).join('')}<button type="button" class="wide" data-id="none" aria-pressed="false">Nowhere. This person is fine.</button></div>
            <button type="button" class="check primary" disabled>This is my diagnosis</button>
            <div class="caption end" aria-live="polite"></div>
          </div>
        </div>
        ${footer([['N', 'next patient'], ['M', 'let the machine test'], ['P', 'pupils'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ n: () => this.meet((this.who + 1) % PATIENTS.length), m: () => this.machine(), p: () => this.testPupils() });
    this.root.querySelectorAll<HTMLButtonElement>('.people button').forEach((b) => b.addEventListener('click', () => this.meet(Number(b.dataset.i))));
    this.on('.next', 'click', () => this.meet((this.who + 1) % PATIENTS.length));
    this.on('.auto', 'click', () => this.machine());
    this.on('.pupil', 'click', () => this.testPupils());
    this.on('.wipe', 'click', () => ((this.marks = { L: [], R: [] }), (this.queue = []), (this.lastSaid = ''), this.sync()));
    this.root.querySelectorAll<HTMLButtonElement>('.sites button').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.id as Answer)));
    this.on('.check', 'click', () => this.check());
    this.on('.png', 'click', () => this.savePng([this.$('.c-L'), this.$('.c-R')] as HTMLCanvasElement[], PATIENTS[this.who].who, 'visual-field.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: PATIENTS[this.who].id }));
    this.on('.c-path', 'click', (e) => {
      const r = this.$('.c-path').getBoundingClientRect();
      const m = e as MouseEvent;
      const id = handleAt(((m.clientX - r.left) / r.width) * PW, ((m.clientY - r.top) / r.width) * PW, 28);
      if (id) this.choose(id);
    });
    for (const eye of ['L', 'R'] as Side[]) {
      const cv = this.$(`.c-${eye}`) as HTMLCanvasElement;
      cv.addEventListener('pointerdown', (e) => {
        const r = cv.getBoundingClientRect();
        this.cursor[eye] = [((e.clientX - r.left) / r.width) * 184 - 92, 58 - ((e.clientY - r.top) / r.height) * 124];
        this.show(eye, ...this.cursor[eye]);
      });
      cv.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
        const c = this.cursor[eye];
        if (d) {
          this.cursor[eye] = [clamp(c[0] + d[0], -88, 88), clamp(c[1] + d[1], -64, 54)];
          this.sync();
        } else if (e.key === 'Enter' || e.key === ' ') this.show(eye, ...c);
        else return;
        e.preventDefault();
        e.stopPropagation();
      });
      for (const n of ['focus', 'blur']) cv.addEventListener(n, () => this.render());
    }
    this.applyPreset(this.getAttribute('patient') ?? this.getAttribute('preset') ?? 'start');
  }

  applyPreset(name: string): void {
    this.meet(Math.max(0, PATIENTS.findIndex((p) => p.id === (FIELD_PRESETS[name] ?? 'door'))));
  }
  reset(): void {
    this.solved.clear();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  private meet(i: number) {
    this.who = i;
    this.marks = { L: [], R: [] };
    this.queue = [];
    this.flash = null;
    this.answer = null;
    this.open = false;
    this.lastSaid = '';
    this.light = '';
    this.pause();
    this.sync();
  }

  /** One light at one place in front of one eye */
  private show(eye: Side, x: number, y: number, quiet = false) {
    if (!inField(eye, x, y)) {
      this.lastSaid = Math.abs(x) > 45 && (eye === 'L') === x > 0 ? 'The nose is in the way there. Nobody sees a light at this place with this eye.' : 'Too far out. No eye reaches this place.';
      return this.sync();
    }
    const seen = answers(PATIENTS[this.who], eye, x, y);
    this.marks[eye] = [...this.marks[eye].filter((m) => Math.hypot(m.x - x, m.y - y) > 2.5), { x, y, seen }];
    this.flash = { eye, x, y, left: quiet ? 0.07 : 0.35 };
    if (seen && soundOn()) click(1.5, quiet ? 0.1 : 0.25);
    this.lastSaid = seen ? 'The patient presses the button: <strong>“Yes!”</strong>' : '… <strong>nothing.</strong> The patient has not seen it.';
    if (this.open) this.lastSaid = '';
    this.play();
    this.sync();
  }
  private machine() {
    this.queue = (['L', 'R'] as Side[]).flatMap((eye) => grid(eye).map(([x, y]) => ({ eye, x, y })));
    this.marks = { L: [], R: [] };
    if (this.reducedMotion) {
      const p = PATIENTS[this.who];
      for (const q of this.queue) this.marks[q.eye].push({ x: q.x, y: q.y, seen: answers(p, q.eye, q.x, q.y) });
      this.queue = [];
      this.lastSaid = this.count();
      return this.sync();
    }
    this.play();
  }
  private count(): string {
    const [a, b] = (['L', 'R'] as Side[]).map((e) => this.marks[e].filter((m) => !m.seen).length);
    return `Done. Missed with the left eye: ${a} of ${this.marks.L.length} lights. Missed with the right eye: ${b} of ${this.marks.R.length}.`;
  }
  private testPupils() {
    const p = pupils(PATIENTS[this.who]);
    this.light = p.left && p.right ? 'You shine a small light from the left and then from the right. <strong>The pupils get small both times.</strong>' : `You shine a small light from the left and then from the right. <strong>When it comes from the ${p.left ? 'right' : 'left'}, the pupils stay wide.</strong>`;
    this.lastSaid = '';
    this.sync();
  }
  private choose(a: Answer) {
    if (this.open) return;
    this.answer = this.answer === a ? null : a;
    this.sync();
  }
  private check() {
    if (!this.answer) return;
    const p = PATIENTS[this.who];
    if (judge(p, this.answer === 'none' ? null : this.answer) === 'right') {
      this.solved.add(p.id);
      this.open = true;
      this.lastSaid = '';
    }
    this.tried = this.answer;
    this.sync();
  }
  private tried: Answer | null = null;

  protected tick(dt: number): void {
    if (this.queue.length) {
      this.wait -= dt;
      while (this.wait <= 0 && this.queue.length) {
        this.wait += 1 / FAST;
        const q = this.queue.shift()!;
        this.show(q.eye, q.x, q.y, true);
      }
      if (!this.queue.length) {
        this.lastSaid = this.count();
        this.sync();
      }
      return;
    }
    if (this.flash) {
      this.flash.left -= dt;
      if (this.flash.left <= 0) this.flash = null;
    } else this.pause();
  }

  private sync() {
    const p = PATIENTS[this.who];
    this.root.querySelectorAll<HTMLButtonElement>('.people button').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === this.who));
      b.textContent = this.solved.has(PATIENTS[i].id) ? `${i + 1} ✓` : String(i + 1);
    });
    this.root.querySelectorAll<HTMLButtonElement>('.sites button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === this.answer)));
    (this.$('.check') as HTMLButtonElement).disabled = !this.answer || this.open;
    const put = (sel: string, s: string) => {
      const el = this.$(sel);
      if (el.innerHTML !== s) el.innerHTML = s;
    };
    put('.card', `<strong>${p.who}.</strong><br><q>${p.says}</q>`);
    put('.said', this.lastSaid || this.light || (this.marks.L.length + this.marks.R.length ? '' : 'The patient looks at the white dot in the middle. Click anywhere on a map to show a light there.'));
    put('.end', this.verdict());
    for (const e of ['L', 'R'] as Side[]) {
      const m = this.marks[e];
      this.$(`.c-${e}`).setAttribute('aria-label', `Map of the ${e === 'L' ? 'left' : 'right'} eye. ${m.length} lights shown, ${m.filter((q) => q.seen).length} seen. Arrow keys choose a place, Enter shows a light there.`);
    }
    this.$('.c-path').setAttribute('aria-label', `The pathway from above. ${this.answer && this.answer !== 'none' ? `Your answer: ${SITES.find((s) => s.id === this.answer)!.name}.` : 'Nothing is chosen.'}`);
    this.render();
  }
  private verdict(): string {
    const p = PATIENTS[this.who];
    if (this.open) return `<strong>Yes.</strong> ${p.site ? `<em>${nameOf(new Set([p.site])).word[0].toUpperCase()}${nameOf(new Set([p.site])).word.slice(1)}.</em> ` : ''}${p.why}${this.solved.size === PATIENTS.length ? ' <strong>That was the last one. All seven are right.</strong>' : ''}`;
    if (!this.answer) return 'Click a circle or a button. First ask yourself: one eye or both? The same half, or different halves?';
    if (this.tried !== this.answer) return this.answer === 'none' ? 'Nothing is wrong? Then every light should be seen. Or nearly every light.' : `If this place were damaged, what would the two maps look like?`;
    const a = this.answer === 'none' ? null : this.answer;
    if (judge(p, a) === 'close') return a && (a.startsWith('tract') || a.startsWith('v1')) ? '<strong>Nearly.</strong> The missing half is right, and the side of the brain too. But is the damage before the thalamus or in the cortex? Test some lights very close to the centre, and test the pupils.' : '<strong>Nearly.</strong> The missing part fits, but the place does not.';
    if (!a) return '<strong>No.</strong> There is more missing here than a healthy person would miss.';
    return `<strong>No.</strong> With damage there, this would be the result: ${nameOf(new Set([a])).plain.toLowerCase()}. Compare this with the maps.`;
  }

  protected render(): void {
    const l = look(this);
    const p = PATIENTS[this.who];
    if (!(this.$('.c-L') as HTMLCanvasElement).offsetWidth) return;
    for (const e of ['L', 'R'] as Side[]) {
      const cv = this.$(`.c-${e}`) as HTMLCanvasElement;
      const { w, h } = fitCanvas(cv);
      const c = cv.getContext('2d')!;
      c.clearRect(0, 0, w, h);
      const f = this.flash?.eye === e ? this.flash : null;
      chart(c, w, h, l, e, this.open ? new Set(p.site ? [p.site] : []) : null, f ? [f.x, f.y] : null, this.marks[e]);
      if (this.root.activeElement === cv && cv.matches(':focus-visible')) {
        const [x, y] = [w / 2 + (this.cursor[e][0] * w) / 184, h * (58 / 124) - (this.cursor[e][1] * w) / 184];
        c.strokeStyle = l.text;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x, y, 9, 0, 7);
        c.stroke();
      }
    }
    const cv = this.$('.c-path') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const site = this.answer && this.answer !== 'none' ? this.answer : null;
    pathway(c, w, l, { cuts: new Set(this.open && p.site ? [p.site] : []), light: null, open: ['L', 'R'], t: null, pupils: 0, handles: true, mark: site, labels: true });
  }
}

if (!customElements.get('nc-field-test')) customElements.define('nc-field-test', FieldTestElement);
