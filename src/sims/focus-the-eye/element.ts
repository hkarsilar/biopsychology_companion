import { SimElement, fmt } from '../shared/sim-element';
import { blur } from '../shared/blur';
import { footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { friend, H, PER_DEGREE, phone, town, W } from './pictures';
import { adjust, defocus, FAR, FRIEND, meeting, reserve, sharp, spot, VISITORS, type Eye, type Target } from './model';

/**
 * <nc-focus-the-eye>: a cut through one eye, the way of the light through it, and the picture that lands on the retina.
 *
 * Attributes: preset, eye (you | long | short | old), look (far | friend | phone), glasses, pupil, near (cm), present, lab-href.
 */

interface Setting {
  eye: string;
  look: Target;
  glasses?: number;
  pupil?: number;
  near?: number;
}
export const FOCUS_PRESETS: Record<string, Setting> = {
  start: { eye: 'you', look: 'far' },
  near: { eye: 'you', look: 'phone' },
  long: { eye: 'long', look: 'far' },
  short: { eye: 'short', look: 'far' },
  old: { eye: 'old', look: 'phone' },
  pinhole: { eye: 'old', look: 'phone', pupil: 1.5 },
};
const LOOKS: [Target, string][] = [['far', 'The tower, far away'], ['friend', 'The friend, 2 m'], ['phone', 'The phone']];
/** Every shift of the meeting point is drawn three times too large */
const ZOOM = 3;

export class FocusTheEyeElement extends SimElement {
  private who = 'you';
  private look: Target = 'far';
  private e: Eye = { length: 24, age: 21, pupil: 4, glasses: 0 };
  private near = 0.33;
  /** Extra power of the lens, or null if it adjusts by itself */
  private hand: number | null = null;
  private flip = false;
  private layers: Partial<Record<Target, ImageData>> = {};
  private soft = new Map<Target, { r: number; cv: HTMLCanvasElement }>();
  private size = 0;

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0.8rem; } .c-eye { aspect-ratio: 1.55; } .c-retina { aspect-ratio: ${W} / ${H}; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; }
        .pick { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; } .pick button { white-space: normal; } .say { min-height: 5.6em; margin: 0.8rem 0; }
        table { width: 100%; border-collapse: collapse; font-size: 0.92em; } th, td { text-align: left; padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); } .yes { color: var(--good); font-weight: 700; } .no { color: var(--bad); font-weight: 700; }
        .knobs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 1.2rem; } .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.4rem 1.2rem; align-items: start; }
        @container (max-width: 680px) { .main, .low, .knobs { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Focus the eye', 'Four people come to you. Two of them need glasses all day, one for reading.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="pick" role="group" aria-label="Whose eye?">${Object.entries(VISITORS).map(([k, v]) => `<button type="button" class="v-${k}">${v.who}</button>`).join('')}</div>
        <h4>Where does the eye look?</h4>
        ${seg('look', 'Where does the eye look?', LOOKS)}
        <div class="main" style="margin-top:0.8rem">
          <figure><canvas class="c-eye" role="img"></canvas><figcaption class="cap"></figcaption></figure>
          <figure><canvas class="c-retina" role="img"></canvas><figcaption class="cap2"></figcaption></figure>
        </div>
        <div class="caption say" aria-live="polite"></div>
        <div class="knobs">${slider('glasses', 'Glasses', -6, 6, 0.25)}${slider('pupil', 'Width of the pupil', 1, 8, 0.5)}${slider('near', 'Distance of the phone', 6, 60, 1)}</div>
        <div class="low">
          <div>${toggle('auto', 'The lens adjusts by itself', 'Take this away to turn the lens with your own hand')}${slider('lens', 'Extra power of the lens', 0, 14, 0.25)}${toggle('flip', 'Show it as it really lies on the retina')}</div>
          <table><caption class="visually-hidden">What this eye can see sharply when the lens does its best</caption><thead><tr><th scope="col">When it looks at …</th><th scope="col">the lens adds</th><th scope="col">picture</th></tr></thead><tbody>${LOOKS.map(([k, t]) => `<tr><th scope="row">${t}</th><td class="a-${k}"></td><td class="s-${k}"></td></tr>`).join('')}</tbody></table>
        </div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    for (const k of Object.keys(VISITORS)) this.on(`.v-${k}`, 'click', () => this.visit(k));
    this.onRadio('look', (v) => {
      this.look = v as Target;
      if (this.hand !== null) this.hand = null;
      this.sync();
    });
    this.onRange('glasses', (v) => ((this.e.glasses = v), this.sync()));
    this.onRange('pupil', (v) => ((this.e.pupil = v), this.sync()));
    this.onRange('near', (v) => ((this.near = v / 100), this.sync()));
    this.onRange('lens', (v) => ((this.hand = Math.min(v, reserve(this.e.age))), this.sync()));
    this.on('.auto', 'change', (e) => {
      this.hand = (e.target as HTMLInputElement).checked ? null : this.lens();
      this.sync();
    });
    this.on('.flip', 'change', (e) => ((this.flip = (e.target as HTMLInputElement).checked), this.sync()));
    this.on('.png', 'click', () => this.savePng([this.$('.c-eye'), this.$('.c-retina')] as HTMLCanvasElement[], 'Focus the eye', 'focus.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ eye: this.who, look: this.look, glasses: this.e.glasses, pupil: this.e.pupil, near: Math.round(this.near * 100) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const who = this.getAttribute('eye') ?? '';
    if (who in VISITORS) this.visit(who);
    const look = this.getAttribute('look') as Target;
    if (LOOKS.some(([k]) => k === look)) this.look = look;
    this.e.glasses = this.numAttr('glasses', -6, 6, this.e.glasses);
    this.e.pupil = this.numAttr('pupil', 1, 8, this.e.pupil);
    this.near = this.numAttr('near', 6, 60, this.near * 100) / 100;
    this.sync();
  }

  private visit(k: string) {
    this.who = k;
    const v = VISITORS[k];
    this.e = { length: v.length, age: v.age, pupil: 4, glasses: 0 };
    this.near = 0.33;
    this.hand = null;
    this.look = k === 'old' ? 'phone' : 'far';
    this.sync();
  }
  applyPreset(name: string): void {
    const p = FOCUS_PRESETS[name] ?? FOCUS_PRESETS.start;
    this.visit(p.eye);
    this.look = p.look;
    this.e.glasses = p.glasses ?? 0;
    this.e.pupil = p.pupil ?? 4;
    this.near = (p.near ?? 33) / 100;
    this.sync();
  }
  reset(): void {
    this.flip = false;
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private distance(t: Target): number {
    return t === 'far' ? FAR : t === 'friend' ? FRIEND : this.near;
  }
  private lens(t: Target = this.look): number {
    return this.hand ?? adjust(this.e, this.distance(t));
  }

  private sync() {
    const { e } = this;
    for (const k of Object.keys(VISITORS)) this.$(`.v-${k}`).setAttribute('aria-pressed', String(k === this.who));
    this.setRadio('look', this.look);
    const D = (v: number) => `${v > 0 ? '+' : ''}${fmt(v, 2)} D`;
    this.setRange('glasses', e.glasses, e.glasses ? D(e.glasses) : 'none');
    this.setRange('pupil', e.pupil, `${e.pupil} mm`);
    this.setRange('near', Math.round(this.near * 100), `${Math.round(this.near * 100)} cm`);
    const lens = this.lens();
    this.setChecked('auto', this.hand === null);
    this.setChecked('flip', this.flip);
    this.setRange('lens', lens, `+${fmt(lens, 1)} D`);
    (this.$('.lens') as HTMLInputElement).disabled = this.hand !== null ? false : true;
    const max = reserve(e.age);
    const can = {} as Record<Target, boolean>;
    for (const [t] of LOOKS) {
      const a = adjust(e, this.distance(t));
      can[t] = sharp(e, a, this.distance(t));
      this.text(`.a-${t}`, `+${fmt(a, 1)} of ${fmt(max, 1)} D`);
      this.text(`.s-${t}`, can[t] ? '✓ sharp' : '✗ blurred');
      this.$(`.s-${t}`).className = `s-${t} ${can[t] ? 'yes' : 'no'}`;
    }
    const d = defocus(e, lens, this.distance(this.look));
    const good = sharp(e, lens, this.distance(this.look));
    const where = Math.abs(d) < 0.12 ? 'exactly on the retina' : d > 0 ? 'in front of the retina' : 'behind the retina';
    this.text('.cap', `The rays meet ${where}. The lens adds ${fmt(lens, 1)} dioptres.`);
    this.text('.cap2', this.flip ? 'On the retina: upside down, and left and right swapped.' : 'What lands on the retina, turned round for you.');
    this.$('.c-eye').setAttribute('aria-label', `A cut through the eye. The rays meet ${where}.`);
    this.$('.c-retina').setAttribute('aria-label', `The picture on the retina: ${LOOKS.map(([t, n]) => `${n} ${sharp(e, lens, this.distance(t)) ? 'is sharp' : 'is blurred'}`).join(', ')}.`);
    const s = this.verdict(can, d, good, lens);
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  private verdict(can: Record<Target, boolean>, d: number, good: boolean, lens: number): string {
    const { e } = this;
    const all = can.far && can.friend && can.phone;
    if (this.hand !== null) return `<strong>You turn the lens.</strong> ${good ? 'Sharp. Your own ciliary muscle does this in less than half a second, all day long.' : d > 0 ? 'Too strong: the rays meet too early.' : 'Too weak: the rays have not met yet when they reach the retina.'}`;
    if (this.near < 0.12 && this.look === 'phone' && !can.phone) return `<strong>Too close.</strong> The lens gives all it has, and it is not enough. The closest distance at which you see sharply is called the near point. Find your own with one finger.`;
    if (e.pupil <= 1.5 && all) return '<strong>Sharp without any effort.</strong> Through a tiny hole, only one thin ray comes from every point, so there is nothing to blur. This is why you screw up your eyes. The price: the picture is dark, and you need bright light.';
    if (this.who === 'you') return e.glasses ? `<strong>This eye needs no glasses.</strong> ${all ? 'Its lens can make up for them, but it has to work for nothing.' : 'With these, it even gets worse.'}` : this.look === 'far' ? VISITORS.you.ask : '<strong>The lens gets round and strong.</strong> The phone is sharp now, and the tower is blurred. You never notice this, because you always look at the thing that is sharp.';
    if (this.who === 'long') {
      if (all) return `<strong>Glad to see the tower!</strong> Minus glasses spread the rays a little before they enter. ${e.glasses < -3.5 ? 'But these are stronger than necessary, so the lens has to work even for the tower. Can you do it with less?' : 'This eye is short-sighted (myopia). It is 1.3 mm too long. That is all.'}`;
      return e.glasses > 0 ? '<strong>Worse.</strong> The rays already meet too early, and these glasses bend them even more.' : e.glasses < 0 ? '<strong>Better, but not enough.</strong> The rays still meet a little in front of the retina.' : `<strong>${VISITORS.long.ask}</strong> The eye is too long, so the rays meet before they reach the retina.`;
    }
    if (this.who === 'short') {
      const work = adjust(e, FAR);
      if (!all) return e.glasses > 0 ? '<strong>Too much.</strong> Now the tower is blurred.' : '<strong>Worse.</strong> Now the lens cannot make up for it any more.';
      if (work < 0.6) return '<strong>The headache is gone.</strong> Plus glasses do the work, and the lens can rest when this eye looks far away. This eye is long-sighted (hyperopia): 1.1 mm too short.';
      return e.glasses > 0 ? `<strong>Better.</strong> But when it looks at the tower, the lens still adds ${fmt(work, 1)} dioptres. It should rest.` : `<strong>${VISITORS.short.ask}</strong> The lens adds ${fmt(lens, 1)} dioptres now.`;
    }
    if (can.phone && !can.far) return '<strong>The phone is sharp!</strong> But now the tower is not. The lens is stiff and cannot switch between them. So one needs two powers: reading glasses that you take off again, or glasses that are stronger at the bottom.';
    if (all) return '<strong>All sharp.</strong> How did you do that?';
    return `<strong>${VISITORS.old.ask}</strong> At 62, the lens can add only ${fmt(reserve(e.age), 1)} dioptres. At 21, it was 12. This happens to everybody (presbyopia).`;
  }

  protected render(): void {
    const cv = this.$('.c-eye') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawEye(cv);
    this.drawPicture();
  }

  private drawPicture() {
    const s = Math.min(1.75, Math.max(0.62, 0.33 / this.near));
    this.layers.far ??= town();
    this.layers.friend ??= friend();
    if (!this.layers.phone || Math.abs(this.size - s) > 0.02) {
      this.layers.phone = phone(s);
      this.size = s;
      this.soft.delete('phone');
    }
    const lens = this.lens();
    const cv = this.$('.c-retina') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.save();
    if (this.flip) {
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
    }
    ctx.imageSmoothingQuality = 'high';
    for (const [t] of LOOKS) {
      const deg = spot(this.e, defocus(this.e, lens, this.distance(t)));
      const r = Math.round((deg * PER_DEGREE * 2) / 2 / 0.25) * 0.25;
      let have = this.soft.get(t);
      if (!have || Math.abs(have.r - r) > 0.01) {
        const c = have?.cv ?? document.createElement('canvas');
        c.width = W;
        c.height = H;
        c.getContext('2d')!.putImageData(blur(this.layers[t]!, r), 0, 0);
        have = { r, cv: c };
        this.soft.set(t, have);
      }
      ctx.drawImage(have.cv, 0, 0, w, h);
    }
    // A small pupil lets in less light
    const dark = Math.max(0, Math.min(0.5, (3 - this.e.pupil) * 0.22));
    if (dark) {
      ctx.fillStyle = `rgba(6, 8, 16, ${dark})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  private drawEye(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border-strong', light: '--focus', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const k = w / 45;
    const X = (mm: number) => (mm + 13.5) * k;
    const Y = (mm: number) => h * 0.5 - mm * k;
    const { e } = this;
    const L = 24 + (e.length - 24) * 1.6;
    const lens = this.lens();
    const cx = 1.2 + (L - 1.2) / 2;
    const rx = (L - 1.2) / 2;
    const ry = 12;
    // Eyeball: white skin, dark skin with blood vessels, retina
    const ball = (grow: number) => {
      ctx.beginPath();
      ctx.ellipse(X(cx), Y(0), (rx + grow) * k, (ry + grow) * k, 0, Math.PI + 0.5, Math.PI - 0.5 + Math.PI * 2);
    };
    // Optic nerve, on the side of the nose, a little below the axis in this cut
    ctx.save();
    ctx.translate(X(cx + rx * 0.965), Y(-3.4));
    ctx.rotate(0.24);
    ctx.fillStyle = '#d9c39a';
    ctx.fillRect(-k, -1.5 * k, 7 * k, 3 * k);
    ctx.strokeStyle = '#a08a62';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 0.8 * k);
      ctx.lineTo(6 * k, i * 0.8 * k);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineCap = 'butt';
    ball(0.55);
    ctx.fillStyle = '#22304a';
    ctx.fill();
    ctx.lineWidth = 0.95 * k;
    ctx.strokeStyle = '#e8e4dc';
    ball(0.45);
    ctx.stroke();
    ctx.lineWidth = 0.42 * k;
    ctx.strokeStyle = '#8a3b3b';
    ball(-0.22);
    ctx.stroke();
    ctx.lineWidth = 0.55 * k;
    ctx.strokeStyle = '#e8a659';
    ctx.beginPath();
    ctx.ellipse(X(cx), Y(0), (rx - 0.62) * k, (ry - 0.62) * k, 0, -1.95, 1.95);
    ctx.stroke();
    // Fovea and blind spot
    ctx.fillStyle = '#22304a';
    ctx.beginPath();
    ctx.arc(X(L - 0.95), Y(0), 0.42 * k, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#d9c39a';
    ctx.beginPath();
    ctx.arc(X(cx + rx * 0.945), Y(-3.35), 0.95 * k, 0, 7);
    ctx.fill();
    // Cornea: the window in front, more curved than the ball
    ctx.beginPath();
    ctx.moveTo(X(2.7), Y(6.2));
    ctx.bezierCurveTo(X(0.7), Y(4.6), X(0), Y(2.2), X(0), Y(0));
    ctx.bezierCurveTo(X(0), Y(-2.2), X(0.7), Y(-4.6), X(2.7), Y(-6.2));
    ctx.fillStyle = withAlpha('#9fd3f2', 0.2);
    ctx.fill();
    ctx.strokeStyle = '#9fd3f2';
    ctx.lineWidth = 0.5 * k;
    ctx.stroke();
    // Ciliary muscle, threads, iris, lens. A strong lens is a round lens, and the muscle ring is then tight.
    const round = Math.min(1, lens / 12);
    const lx = 5.5;
    const half = 4.5 - 0.5 * round;
    const thick = 1.75 + 0.75 * round;
    for (const s of [1, -1]) {
      const my = s * (6.6 - 0.75 * round);
      ctx.strokeStyle = pal.muted;
      ctx.lineWidth = 1;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(X(5.2 + i * 0.5), Y(my - s * 0.2));
        ctx.quadraticCurveTo(X(5.4 + i * 0.4), Y(((my + s * half) / 2) * (1 - 0.03 * round) + s * 0.25 * round * i), X(lx + i * 0.55), Y(s * half * 0.97));
        ctx.stroke();
      }
      ctx.fillStyle = '#c4615c';
      ctx.beginPath();
      ctx.ellipse(X(5.1), Y(my + s * 0.75), 1.5 * k, (0.8 + 0.55 * round) * k, s * 0.25, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#5a86c4';
      ctx.beginPath();
      const inner = Math.max(0.35, e.pupil / 2);
      ctx.moveTo(X(3.1), Y(s * 6.3));
      ctx.lineTo(X(3.55), Y(s * inner));
      ctx.lineTo(X(3.95), Y(s * inner));
      ctx.lineTo(X(4.0), Y(s * 6.3));
      ctx.fill();
    }
    // Light. Slopes of the incoming rays are drawn much steeper than they are.
    const dist = this.distance(this.look);
    const meet = L + (meeting(e, lens, dist) - e.length) * ZOOM;
    const V = 1 / dist;
    const srcX = V < 0.01 ? -1e4 : -(9 + 95 / V);
    const gx = -5.4;
    const Rr = e.pupil / 2;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    for (let i = -2; i <= 2; i++) {
      const hy = (i / 2) * Rr;
      const front = hy * 1.12;
      const atGlass = front * (1 - e.glasses * 0.035);
      const start = atGlass * ((-13.5 - srcX) / (gx - srcX));
      const end = Math.min(L - 0.9, 60);
      const yAt = (x: number) => hy * ((meet - x) / (meet - lx));
      ctx.strokeStyle = pal.light;
      ctx.beginPath();
      ctx.moveTo(X(-13.5), Y(start));
      ctx.lineTo(X(gx), Y(atGlass));
      ctx.lineTo(X(0.35), Y(front));
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(X(0.35), Y(front));
      ctx.lineTo(X(lx), Y(hy));
      ctx.lineTo(X(end), Y(yAt(end)));
      ctx.stroke();
      if (meet > L + 0.3) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = withAlpha(pal.light, 0.6);
        ctx.beginPath();
        ctx.moveTo(X(end), Y(yAt(end)));
        ctx.lineTo(X(meet), Y(0));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    // The lens over the rays, see-through
    ctx.beginPath();
    ctx.ellipse(X(lx), Y(0), thick * k, half * k, 0, 0, 7);
    ctx.fillStyle = withAlpha('#ffe9b8', 0.34);
    ctx.fill();
    ctx.strokeStyle = '#ffe9b8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (Math.abs(meet - (L - 0.9)) > 0.2) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(X(meet), Y(0), 6, 0, 7);
      ctx.stroke();
    }
    // Glasses
    if (e.glasses) {
      const edge = 0.45 + Math.max(0, -e.glasses) * 0.17;
      const mid = 0.45 + Math.max(0, e.glasses) * 0.17;
      ctx.beginPath();
      ctx.moveTo(X(gx - edge), Y(6.4));
      ctx.quadraticCurveTo(X(gx - 2 * mid + edge), Y(0), X(gx - edge), Y(-6.4));
      ctx.lineTo(X(gx + edge), Y(-6.4));
      ctx.quadraticCurveTo(X(gx + 2 * mid - edge), Y(0), X(gx + edge), Y(6.4));
      ctx.closePath();
      ctx.fillStyle = withAlpha(pal.accent, 0.3);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.stroke();
    }
    // Names
    const small = w < 420;
    ctx.font = `600 ${small ? 11 : 12.5}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    const tag = (t: string, x: number, y: number, tx: number, ty: number, al: CanvasTextAlign = 'center') => {
      ctx.strokeStyle = pal.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X(x), Y(y));
      ctx.lineTo(X(tx), Y(ty));
      ctx.stroke();
      ctx.textAlign = al;
      ctx.fillStyle = pal.text;
      const m = ctx.measureText(t).width + 6;
      const left = al === 'center' ? X(tx) - m / 2 : al === 'left' ? X(tx) - 3 : X(tx) - m + 3;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(left, Y(ty) - 8, m, 16);
      ctx.fillStyle = pal.text;
      ctx.fillText(t, X(tx), Y(ty));
    };
    tag('cornea', 0.6, 3.6, -5.2, 10.2);
    tag('iris', 3.4, 5.4, -0.6, 12.6);
    tag('lens', lx, -half * 0.8, 10.5, -7.4);
    tag('ciliary muscle', 5.1, -7.4, -4.6, -11.6);
    tag('retina', cx + rx * 0.62, 8.7, 12.4, 7.2);
    tag('fovea', L - 1.1, 0.3, L - 5.4, 3.4);
    tag('optic nerve', L + 3.4, -4.6, L + 2.4, -9.6);
    if (this.e.glasses) tag('glasses', gx, -6, -9.6, -8.6);
  }
}

if (!customElements.get('nc-focus-the-eye')) customElements.define('nc-focus-the-eye', FocusTheEyeElement);
