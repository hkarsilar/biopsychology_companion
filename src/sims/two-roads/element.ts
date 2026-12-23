import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, smoothstep, withAlpha } from '../shared/canvas';
import { blur } from '../shared/blur';
import { BrainPicture } from '../shared/brain/picture';
import { idOf } from '../shared/brain/regions';
import { PLAIN } from '../shared/brain/palette';
import { arrival, blockedAt, REQUESTS, STOPS, works, type Open, type Request, type Road, type Stop } from './model';
import { ballAt, hand, KH, kitchen, KW, PLACE } from './kitchen';

/**
 * <nc-two-roads>: eight requests in a kitchen. Which road through the brain does each of them take, and what happens when it is blocked?
 *
 * Attributes: preset (start | lower | upper | later), ask, open, lab-href.
 */
interface Preset {
  open: Open;
  ask: string;
}
export const ROAD_PRESETS: Record<string, Preset> = {
  start: { open: 'both', ask: 'what' },
  lower: { open: 'upper', ask: 'what' },
  upper: { open: 'lower', ask: 'pick' },
  later: { open: 'upper', ask: 'later' },
};
const LOW = '#e39a2d';
const UP = '#3f97dc';
const COLOR: Record<Road, string> = { lower: LOW, upper: UP };
const TINT: Record<string, string> = { v1: '#a883e0', 'visual-association': '#c6aede', v4: '#eebd7a', fusiform: '#eebd7a', temporal: '#f0d0a4', mt: '#8fc4ec', 'superior-parietal': '#8fc4ec', 'inferior-parietal': '#c3def2' };
/** Where the name of a stop stands, seen from its dot */
const LABEL: Partial<Record<Stop, [number, number]>> = { lgn: [-34, 22], v2: [34, 18], v4: [14, 24], loc: [2, -24], ffa: [36, 24], memory: [-62, 26], grasp: [0, 24], premotor: [-34, 24], motor: [0, -22], reach: [30, -20], v3a: [36, -14], mt: [-34, -16] };
/** Seconds that the whole way takes on the screen */
const SHOW = 3;
const BW = 640;
const BH = 500;

export class TwoRoadsElement extends SimElement {
  private road: Open = 'both';
  private q: Request = REQUESTS[0];
  private guess: Road | null = null;
  /** ms since the light reached the eye; null: not asked yet */
  private ms: number | null = null;
  private done = new Map<string, boolean>();
  private pic: BrainPicture | null = null;
  private blurred: HTMLCanvasElement | null = null;
  private t = 0;

  protected build(): void {
    this.html(`
      <style>
        .asks { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.7rem 0; } .asks button { font-size: 0.9em; white-space: normal; text-align: left; line-height: 1.3; } .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .c-room { aspect-ratio: ${KW} / ${KH}; } .c-brain { aspect-ratio: ${BW} / ${BH}; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.7rem 0 0; align-items: center; } .low { border-color: ${LOW}; } .up { border-color: ${UP}; } .say { min-height: 8.2em; margin: 0.8rem 0 0; } h4 { margin: 0; font-size: 1.05em; } .wait { font-size: 0.9em; color: var(--text-muted); }
        @container (max-width: 700px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Two roads out of V1', 'Eight requests, two ways through the brain.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('open', 'Which road is open?', [['both', 'Both roads are open'], ['upper', 'The lower road is blocked'], ['lower', 'The upper road is blocked']])}
        <div class="asks" role="group" aria-label="Requests">${REQUESTS.map((q) => `<button type="button" data-id="${q.id}" aria-pressed="false">${q.ask}</button>`).join('')}</div>
        <div class="two">
          <div><canvas class="c-room" role="img"></canvas>
            <div class="bar"><h4 class="ask"></h4></div>
            <div class="bar"><button type="button" class="low">Take the lower road</button><button type="button" class="up">Take the upper road</button><span class="wait score"></span></div>
          </div>
          <figure><canvas class="c-brain" role="img"></canvas><figcaption>The brain from the left. The numbers are thousandths of a second after the light has reached the eye.</figcaption></figure>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['1–8', 'choose a request'], ['L', 'lower road'], ['U', 'upper road'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ l: () => this.go('lower'), u: () => this.go('upper'), ...Object.fromEntries(REQUESTS.map((q, i) => [String(i + 1), () => this.choose(q)])) });
    this.onRadio('open', (v) => {
      this.road = v as Open;
      this.done.clear();
      this.choose(this.q);
    });
    this.root.querySelectorAll<HTMLButtonElement>('.asks button').forEach((b) => b.addEventListener('click', () => this.choose(REQUESTS.find((q) => q.id === b.dataset.id)!)));
    this.on('.low', 'click', () => this.go('lower'));
    this.on('.up', 'click', () => this.go('upper'));
    this.on('.png', 'click', () => this.savePng([this.$('.c-room'), this.$('.c-brain')] as HTMLCanvasElement[], this.q.ask, 'two-roads.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ ask: this.q.id, open: this.road }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const o = this.getAttribute('open');
    if (o === 'both' || o === 'upper' || o === 'lower') this.road = o;
    const q = REQUESTS.find((v) => v.id === this.getAttribute('ask'));
    this.choose(q ?? this.q);
    void BrainPicture.load('lateral').then(
      (p) => {
        this.pic = p;
        this.render();
      },
      () => undefined,
    );
  }
  applyPreset(name: string): void {
    const p = ROAD_PRESETS[name] ?? ROAD_PRESETS.start;
    this.road = p.open;
    this.done.clear();
    this.choose(REQUESTS.find((q) => q.id === p.ask)!);
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}

  private choose(q: Request) {
    this.q = q;
    this.ms = null;
    this.guess = null;
    this.pause();
    this.sync();
  }
  private go(r: Road) {
    this.guess = r;
    if (!this.done.has(this.q.id)) this.done.set(this.q.id, r === this.q.road);
    this.ms = this.reducedMotion ? this.total : 0;
    this.t = this.reducedMotion ? 9 : 0;
    this.sync();
    if (!this.reducedMotion) this.play();
  }
  /** ms until the news is at the last stop */
  private get total(): number {
    return arrival(this.q, this.q.path.length - 1) + 30;
  }
  private get finished(): boolean {
    return this.ms !== null && this.ms >= this.total;
  }
  protected tick(dt: number): void {
    if (this.ms === null) return this.pause();
    const was = this.finished;
    this.ms = Math.min(this.total, this.ms + (dt / SHOW) * this.total);
    if (this.finished) {
      if (!was) this.sync();
      this.t += dt;
      if (this.t > 1.3) this.pause();
    }
  }

  private sync() {
    const { q } = this;
    this.setRadio('open', this.road);
    this.root.querySelectorAll<HTMLButtonElement>('.asks button').forEach((b) => {
      const r = REQUESTS.find((v) => v.id === b.dataset.id)!;
      b.setAttribute('aria-pressed', String(r === q));
      b.textContent = `${this.done.get(r.id) ? '✓ ' : ''}${r.ask}`;
    });
    this.text('.ask', `“${q.ask}”`);
    const n = [...this.done.values()].filter(Boolean).length;
    this.text('.score', this.done.size ? `${n} of ${this.done.size} right at first` : '');
    const ok = works(q, this.road);
    let s: string;
    if (this.ms === null) s = `${this.road === 'upper' ? '<strong>The lower road is blocked, as in D.F.</strong> The kitchen is now an impression of what is left for her: colours and light, but no shapes. ' : this.road === 'lower' ? '<strong>The upper road is blocked.</strong> The kitchen looks as it always does. ' : ''}Which road does the news have to take, so that this works? Decide first.`;
    else if (!this.finished) s = 'From the eye to the thalamus, and on to V1 …';
    else s = `<strong>${this.guess === q.road ? 'Yes' : 'No'}, the ${q.road} road.</strong> ${ok ? q.good : `<strong>But it is blocked.</strong> ${q.bad}`} ${q.why}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-room').setAttribute('aria-label', `A kitchen${this.road === 'upper' ? ', seen without shapes' : ''}: a red mug, two spoons and two bowls on the table, a friend at the window, a ball in the air, a cat on the floor.`);
    this.$('.c-brain').setAttribute('aria-label', `The brain from the side. ${this.finished ? `The way: ${q.path.map((p) => STOPS[p].name).join(', ')}.` : 'Two roads leave V1: one to the temporal lobe below, one to the parietal lobe above.'}`);
    this.render();
  }

  protected render(): void {
    const room = this.$('.c-room') as HTMLCanvasElement;
    if (!room.offsetWidth) return;
    this.drawRoom(room);
    this.drawBrain(this.$('.c-brain') as HTMLCanvasElement);
  }
  private drawRoom(cv: HTMLCanvasElement) {
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const { q } = this;
    const ok = works(q, this.road);
    const act = this.finished ? smoothstep(0, 0.9, this.t) : 0;
    const catching = q.id === 'catch';
    const hands = q.hand && this.finished;
    const lift = hands && ok && !catching ? smoothstep(0.75, 1.25, this.t) * 0.7 : 0;
    const o = { ball: catching ? (this.ms === null ? 0.12 : 0.12 + 0.55 * (this.ms / this.total) + (this.finished ? 0.24 * act : 0)) : 0.12, mugLift: lift, cat: true };
    c.save();
    const z = w / KW;
    if (this.road === 'upper') {
      // No shapes: only colour and light
      this.blurred ??= Object.assign(document.createElement('canvas'), { width: KW / 4, height: Math.round(KH / 4) });
      const b = this.blurred.getContext('2d', { willReadFrequently: true })!;
      b.save();
      b.scale(0.25, 0.25);
      kitchen(b, o);
      b.restore();
      b.putImageData(blur(b.getImageData(0, 0, this.blurred.width, this.blurred.height), 6), 0, 0);
      c.imageSmoothingQuality = 'high';
      c.drawImage(this.blurred, 0, 0, KW * z, KH * z);
      c.scale(z, z);
    } else {
      c.scale(z, z);
      kitchen(c, o);
    }
    if (!catching || this.ms === null) {
      const [x, y, r] = catching ? [...ballAt(0.12), 34] : PLACE[q.thing];
      c.strokeStyle = '#ffffff';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(x, y - lift * 70, r, 0, 7);
      c.stroke();
      c.strokeStyle = '#7a3ff0';
      c.lineWidth = 2.5;
      c.stroke();
    }
    if (hands) {
      const start: [number, number] = [470, 470];
      const goal: [number, number] = catching ? (ok ? ballAt(0.91) : [ballAt(0.91)[0] + 70, ballAt(0.91)[1] + 40]) : ok ? [317, 262] : q.id === 'later' ? [330, 270] : [400, 292];
      const width = ok ? (catching ? 34 : 60) : 84;
      const x = start[0] + (goal[0] - start[0]) * act;
      const y = start[1] + (goal[1] - start[1]) * act - lift * 70;
      hand(c, x, y, 20 + (width * 1.35 - 20) * Math.sin(Math.min(1, act * 1.15) * Math.PI * 0.62) - (ok ? smoothstep(0.85, 1, act) * width * 0.2 : 0));
    }
    c.restore();
  }

  private drawBrain(cv: HTMLCanvasElement) {
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', bad: '--bad' });
    c.save();
    c.scale(w / BW, w / BW);
    c.clearRect(0, 0, BW, BH);
    // The picture shows the front on the left. The eye sits in front of it.
    const bx = 42;
    const by = 26;
    const bw = 580;
    if (this.pic) {
      this.pic.paint(PLAIN, (code) => TINT[idOf(code) ?? ''] ?? null, 'roads');
      this.pic.draw(c, bx, by, bw);
    }
    const asp = this.pic?.aspect ?? 192 / 160;
    const at = (s: Stop): [number, number] => {
      const p = STOPS[s].at;
      const u = (80 - p[1]) / 192;
      const v = (84 - p[2]) / 160;
      return [bx + u * bw, by + v * (bw / asp)];
    };
    const eye: [number, number] = [44, 306];
    const font = (px: number, bold = true) => `${bold ? 700 : 400} ${Math.max(px, 10.5 * (BW / w))}px system-ui, sans-serif`;
    c.fillStyle = '#ffffff';
    c.strokeStyle = pal.text;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(eye[0], eye[1], 22, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = '#4d7f59';
    c.beginPath();
    c.arc(eye[0] - 14, eye[1], 8, 0, 7);
    c.fill();
    c.fillStyle = '#10131c';
    c.beginPath();
    c.arc(eye[0] - 17, eye[1], 4, 0, 7);
    c.fill();

    const { q } = this;
    const stop = blockedAt(q, this.road);
    const curve = (pts: [number, number][]) => {
      c.beginPath();
      c.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]];
        c.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12, b[0], b[1]);
      }
      c.stroke();
    };
    // Both roads, quietly
    c.lineCap = 'round';
    const roads: [Stop[], string, Road][] = [[['v1', 'v2', 'v4', 'loc', 'ffa', 'memory'], LOW, 'lower'], [['v1', 'v3a', 'reach', 'grasp', 'premotor', 'motor'], UP, 'upper'], [['v1', 'mt', 'reach'], UP, 'upper']];
    for (const [r, col] of roads) {
      c.strokeStyle = withAlpha('#ffffff', 0.55);
      c.lineWidth = 12;
      curve(r.map(at));
      c.strokeStyle = withAlpha(col, 0.55);
      c.lineWidth = 8;
      curve(r.map(at));
    }
    // The way of this request
    if (this.ms !== null) {
      const pts: [number, number][] = [eye, ...q.path.map(at)];
      const times = [0, ...q.path.map((_, i) => arrival(q, i))];
      const end = stop >= 0 ? stop + 1 : pts.length - 1;
      const k = times.findIndex((v, i) => i <= end && v > this.ms!);
      const reached = k < 0 ? end : k - 1;
      const head: [number, number][] = pts.slice(0, reached + 1);
      let tip: [number, number] | null = null;
      if (reached < end) {
        const f = (this.ms - times[reached]) / (times[reached + 1] - times[reached]);
        const lim = stop >= 0 && reached + 1 === end ? Math.min(f, 0.5) : f;
        tip = [pts[reached][0] + (pts[reached + 1][0] - pts[reached][0]) * lim, pts[reached][1] + (pts[reached + 1][1] - pts[reached][1]) * lim];
      }
      const show = stop >= 0 && reached >= end ? pts.slice(0, end) : head;
      c.strokeStyle = '#10131c';
      c.lineWidth = 8;
      if (show.length > 1) curve(show);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 4;
      if (show.length > 1) curve(show);
      if (tip) {
        const g = c.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], 18);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, '#ffe27a');
        g.addColorStop(1, 'rgba(255, 226, 122, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(tip[0], tip[1], 18, 0, 7);
        c.fill();
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      q.path.forEach((s, i) => {
        if (i + 1 > (stop >= 0 ? Math.min(reached, end - 1) : reached)) return;
        const [x, y] = at(s);
        const r = STOPS[s].road;
        c.beginPath();
        c.arc(x, y, 8, 0, 7);
        c.fillStyle = r ? COLOR[r] : '#a883e0';
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.stroke();
        c.font = font(13);
        const label = `${STOPS[s].name} ${arrival(q, i)}`;
        const wide = c.measureText(label).width / 2 + 6;
        const [ox, oy] = LABEL[s] ?? [0, -22];
        const lx = Math.min(BW - wide, Math.max(wide, x + ox));
        const ly = y + oy;
        c.lineWidth = 4;
        c.strokeStyle = 'rgba(16, 19, 28, 0.85)';
        c.strokeText(label, lx, ly);
        c.fillStyle = '#ffffff';
        c.fillText(label, lx, ly);
      });
    }
    // Barriers
    const block = this.road === 'upper' ? [at('v4')] : this.road === 'lower' ? [at('reach')] : [];
    for (const [x, y] of block) {
      const [dx, dy] = this.road === 'upper' ? [12, -14] : [34, 22];
      c.save();
      c.translate(x + dx, y + dy);
      c.rotate(this.road === 'upper' ? -0.9 : 0.75);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#ffffff' : pal.bad;
        c.fillRect(-36 + i * 12, -7, 12, 14);
      }
      c.strokeStyle = '#10131c';
      c.lineWidth = 1.5;
      c.strokeRect(-36, -7, 72, 14);
      c.restore();
    }
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = font(15);
    c.fillStyle = pal.text;
    c.fillText('the upper road: how, and where', 8, 20);
    c.fillText('the lower road: what', 8, BH - 10);
    c.fillStyle = UP;
    c.fillRect(8, 26, 120, 4);
    c.fillStyle = LOW;
    c.fillRect(8, BH - 30, 120, 4);
    if (this.ms !== null) {
      c.textAlign = 'right';
      c.font = `700 ${Math.max(17, 12 * (BW / w))}px ui-monospace, monospace`;
      c.fillStyle = pal.text;
      c.fillText(`${Math.round(this.ms)} ms`, BW - 8, BH - 10);
    }
    c.restore();
  }
}

if (!customElements.get('nc-two-roads')) customElements.define('nc-two-roads', TwoRoadsElement);
