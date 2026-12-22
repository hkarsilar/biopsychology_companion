import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { idOf } from '../shared/brain/regions';
import { PLAIN } from '../shared/brain/palette';
import { hurt, type Drug, type Mind, type Result, type Setup, type Who } from './model';

/**
 * <nc-the-same-heat>: always the same hot plate on the arm, but the person expects something else, or takes something, or is somebody else.
 *
 * Attributes: preset (start | cream | blocked | calm | insula | channel), lab-href.
 */
const base: Setup = { heat: 48, mind: 'plain', drug: 'none', who: 'healthy' };
export const HEAT_PRESETS: Record<string, Setup> = {
  start: base,
  cream: { ...base, mind: 'cream' },
  blocked: { ...base, mind: 'cream', drug: 'naloxone' },
  calm: { ...base, mind: 'calm' },
  insula: { ...base, who: 'insula' },
  channel: { ...base, who: 'channel' },
};
const MIND: [Mind, string][] = [
  ['plain', 'Nothing special'],
  ['cream', '“This cream stops pain”'],
  ['fear', '“This one will be terrible”'],
  ['game', 'A difficult game'],
  ['calm', '“It is only a feeling”'],
];
const DRUG: [Drug, string][] = [
  ['none', 'No drug'],
  ['morphine', 'Morphine'],
  ['naloxone', 'Naloxone'],
];
const WHO: [Who, string][] = [
  ['healthy', 'Healthy'],
  ['insula', 'Damaged insula'],
  ['channel', 'Born without one sodium channel'],
];
const [W, H] = [660, 300];
const LONG = 4.2;

export class TheSameHeatElement extends SimElement {
  private s: Setup = { ...base };
  private at: number | null = null;
  private done = false;
  private rows: { key: string; html: string }[] = [];
  private side: BrainPicture | null = null;
  private mid: BrainPicture | null = null;

  protected build(): void {
    this.html(`
      <style>
        .c-brain { aspect-ratio: ${W} / ${H}; border-radius: 12px; } .set { display: grid; gap: 0.5rem; margin-bottom: 0.8rem; } .two { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 0.9rem; margin-top: 0.8rem; } .say { min-height: 6em; } .m { display: grid; grid-template-columns: 8.2em 1fr 2.6em; gap: 0.6rem; align-items: center; margin: 0.5rem 0; } .track { height: 1.1rem; border-radius: 9px; background: var(--surface-2); border: 1px solid var(--border-strong); overflow: hidden; } .track i { display: block; height: 100%; width: 0; } .strong i { background: #e69f00; } .bad i { background: var(--bad, #ff6b6b); } table { width: 100%; border-collapse: collapse; font-size: 0.88em; } th, td { text-align: left; padding: 0.25rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 400; } thead th { color: var(--text-muted); } .go { width: 100%; }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The same heat', 'A hot plate touches the arm for four seconds. How much does it hurt?', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="set">${seg('mind', 'What is in the person’s mind?', MIND)}${seg('drug', 'Drug', DRUG)}${seg('who', 'Who is it?', WHO)}</div>
        <canvas class="c-brain" role="img"></canvas>
        <div class="two"><div>
          ${slider('heat', 'The plate', 40, 50, 1)}
          <button type="button" class="go primary">Touch the arm with the plate</button>
          <div class="m"><span>How strong?</span><span class="track strong"><i></i></span><output class="o-strong"></output></div>
          <div class="m"><span>How bad?</span><span class="track bad"><i></i></span><output class="o-bad"></output></div>
        </div><div>
          <div class="caption say" aria-live="polite"></div>
          <table><thead><tr><th scope="col">What you tried</th><th scope="col">Strong</th><th scope="col">Bad</th></tr></thead><tbody></tbody></table>
        </div></div>
        ${footer([['H', 'the hot plate'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ h: () => this.go() });
    this.onRadio('mind', (v) => this.change({ mind: v as Mind }));
    this.onRadio('drug', (v) => this.change({ drug: v as Drug }));
    this.onRadio('who', (v) => this.change({ who: v as Who }));
    this.onRange('heat', (v) => this.change({ heat: v }));
    this.on('.go', 'click', () => this.go());
    this.on('.png', 'click', () => this.savePng([this.$('.c-brain') as HTMLCanvasElement], this.title2(), 'the-same-heat.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(HEAT_PRESETS).find((k) => (['mind', 'drug', 'who'] as const).every((q) => HEAT_PRESETS[k][q] === this.s[q])) ?? 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    void Promise.all([BrainPicture.load('lateral'), BrainPicture.load('medial')]).then(
      ([a, b]) => {
        this.side = a;
        this.mid = b;
        this.render();
      },
      () => undefined,
    );
  }
  applyPreset(name: string): void {
    this.change({ ...(HEAT_PRESETS[name] ?? base) });
  }
  reset(): void {
    this.rows = [];
    this.change({ ...base });
  }
  stepOnce(): void {}
  private change(p: Partial<Setup>) {
    this.pause();
    this.s = { ...this.s, ...p };
    this.at = null;
    this.done = false;
    this.sync();
  }
  private title2(): string {
    const bits = [this.s.who !== 'healthy' ? WHO.find((q) => q[0] === this.s.who)![1] : '', this.s.mind !== 'plain' ? MIND.find((q) => q[0] === this.s.mind)![1] : '', this.s.drug !== 'none' ? DRUG.find((q) => q[0] === this.s.drug)![1].toLowerCase() : ''].filter(Boolean);
    return `${this.s.heat} °C, ${bits.join(', ') || 'nothing special'}`;
  }
  private go() {
    this.at = this.reducedMotion ? LONG * 0.6 : 0;
    this.done = false;
    if (this.reducedMotion) this.finish();
    else {
      this.play();
      this.sync();
    }
  }
  private finish() {
    this.pause();
    this.done = true;
    const r = hurt(this.s);
    const key = this.title2();
    this.rows = [{ key, html: `<tr><td>${key}</td><td>${r.strong.toFixed(0)}</td><td>${r.bad.toFixed(0)}</td></tr>` }, ...this.rows.filter((q) => q.key !== key)].slice(0, 6);
    this.sync();
  }
  protected tick(dt: number): void {
    if (this.at === null) return this.pause();
    this.at += dt;
    this.meters();
    if (this.at >= LONG) this.finish();
  }
  /** Rises, stays, and falls a little. After the pulse, the picture keeps the middle of it. */
  private get level(): number {
    if (this.done) return 1;
    if (this.at === null) return 0;
    return Math.min(1, this.at / 1.1);
  }
  private get r(): Result {
    const f = this.level;
    const q = hurt(this.s);
    const pag = this.at === null && !this.done ? 0 : q.pag;
    return { nerve: q.nerve * f, pag, s1: q.s1 * f, insula: q.insula * f, acc: q.acc * f, strong: q.strong * f, bad: q.bad * f };
  }
  private meters() {
    const r = this.r;
    const idle = this.at === null && !this.done;
    for (const k of ['strong', 'bad'] as const) {
      (this.$(`.${k} i`) as HTMLElement).style.width = `${r[k] * 10}%`;
      this.text(`.o-${k}`, idle ? '' : r[k].toFixed(0));
    }
  }

  private words(): string {
    const { mind, drug, who, heat } = this.s;
    const q = hurt(this.s);
    if (!this.done) {
      if (this.at !== null) return '<strong>Four seconds.</strong> Watch the brain and the two bars.';
      if (who === 'channel') return '<strong>This person has no working Nav1.7.</strong> Pain fibres need this sodium channel to make spikes. Touch fibres do not. What will the hot plate do?';
      if (who === 'insula') return '<strong>The insula of this person is damaged.</strong> Skin, nerves and S1 are healthy.';
      if (mind === 'cream' && drug === 'naloxone') return '<strong>The cream is still only cream.</strong> But now there is naloxone in the blood. It sits on the receptors for opioids and blocks them. Nobody has given any opioid. So nothing should change. Or?';
      if (mind === 'cream') return '<strong>The doctor puts a cream on the arm and says that it stops pain.</strong> There is nothing in it. What will the person feel?';
      if (mind === 'fear') return '<strong>The person is told that this one will be the worst.</strong> It is the same as always.';
      if (mind === 'game') return '<strong>The person has to remember three letters back in a fast list.</strong> The plate comes in the middle of it.';
      if (mind === 'calm') return '<strong>The person has been told in deep relaxation: you will feel it, and it will not bother you.</strong>';
      if (drug === 'morphine') return '<strong>Morphine acts on the cord, on the brainstem and on the cortex.</strong> Which bar will it change?';
      if (drug === 'naloxone') return '<strong>Naloxone blocks the receptors for opioids.</strong> What does it do if nobody has taken any?';
      return '<strong>First a normal test.</strong> Touch the arm with the plate, and remember the two numbers. Then change one thing after the other.';
    }
    if (who === 'channel') return '<strong>“You can take it away now, I think it is warm.”</strong> Not a single spike in the pain fibres. It sounds like a gift. But children with this condition bite their tongue and walk on broken legs, and many do not grow old.';
    if (heat < 44) return `<strong>${heat} °C is only warm.</strong> The pain fibres begin at about 43 to 45 degrees. Take a hotter plate.`;
    if (who === 'insula') return '<strong>“Yes, this is a strong pain”, says the person, and smiles.</strong> The how strong is there, the how bad is not. The arm stays where it is. This is called pain asymbolia.';
    if (mind === 'cream' && drug === 'naloxone') return '<strong>The effect of the cream is gone!</strong> So it was real chemistry. The belief had set free the body’s own opioids, and naloxone has locked their door.';
    if (mind === 'cream') return '<strong>The cream works, although it is empty.</strong> And not only in the report: less arrives in S1. The brainstem has turned the message down in the spinal cord. Now try the same with naloxone.';
    if (mind === 'fear') return '<strong>The same heat hurts more.</strong> This is a nocebo, the dark brother of the placebo. Words of a doctor can do this too.';
    if (mind === 'game') return `<strong>Less pain, and nobody has helped but a game.</strong> ${drug === 'naloxone' ? 'Naloxone takes a part of the effect, but not all of it.' : 'Attention is needed elsewhere, and the brain turns the message down already in the cord.'}`;
    if (mind === 'calm') return '<strong>Just as strong, and only half as bad.</strong> S1 has not changed at all. The anterior cingulate cortex has. So these are two different things.';
    if (drug === 'morphine') return '<strong>Less strong, and even less bad.</strong> Many patients say: “It still hurts a little, but I do not care any more.”';
    if (drug === 'naloxone') return '<strong>No change.</strong> Without opioids, there is nothing to block. Now add the cream.';
    return `<strong>${q.strong.toFixed(0)} and ${q.bad.toFixed(0)}.</strong> S1 is busy, and so are the insula and the anterior cingulate cortex. Now change only what the person thinks.`;
  }
  private sync() {
    this.setRadio('mind', this.s.mind);
    this.setRadio('drug', this.s.drug);
    this.setRadio('who', this.s.who);
    this.setRange('heat', this.s.heat, `${this.s.heat} °C`);
    this.meters();
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const body = this.rows.map((q) => q.html).join('') || '<tr><td colspan="3">Your tests will stand here.</td></tr>';
    if (this.$('tbody').innerHTML !== body) this.$('tbody').innerHTML = body;
    const r = this.r;
    const pc = (v: number) => `${Math.round(v * 100)}%`;
    this.$('.c-brain').setAttribute('aria-label', `The brain from the side and cut in the middle. Activity: S1 ${pc(r.s1)}, insula ${this.s.who === 'insula' ? 'damaged' : pc(r.insula)}, anterior cingulate cortex ${pc(r.acc)}, order to the spinal cord from the periaqueductal grey ${pc(r.pag * 2)}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted' });
    const z = w / W;
    c.save();
    c.scale(z, z);
    c.clearRect(0, 0, W, H);
    if (!this.side || !this.mid) {
      c.restore();
      return;
    }
    const r = this.r;
    const q = (v: number) => Math.round(v * 12) / 12;
    const hot = (v: number) => (v < 0.04 ? null : blend(PLAIN, '#e0201b', 0.15 + 0.85 * v));
    const [s1, acc, pag] = [q(r.s1), q(r.acc), q(r.pag * 2)];
    this.side.paint(PLAIN, (code) => (idOf(code) === 'somatosensory' ? hot(s1) : null), `s${s1}`);
    this.mid.paint(PLAIN, (code) => {
      const id = idOf(code);
      return id === 'anterior-cingulate' ? hot(acc) : id === 'somatosensory' ? hot(s1) : id === 'thalamus' ? hot(q(r.s1 * 0.8)) : id === 'periaqueductal-grey' ? (pag > 0.04 ? '#7b3ff2' : null) : null;
    }, `m${acc} ${s1} ${pag > 0.04}`);
    const bw = 300;
    const y = 30;
    this.side.draw(c, 14, y, bw);
    this.mid.draw(c, 346, y, bw);
    const h1 = bw / this.side.aspect;
    const on = (p: BrainPicture, x0: number, at: [number, number, number]): [number, number] => {
      const [u, v] = p.place(at);
      return [x0 + u * bw, y + v * (bw / p.aspect)];
    };
    // The insula is hidden behind the temporal lobe: drawn as if one could look through
    const [ix, iy] = on(this.side, 14, [-38, 6, 2]);
    c.save();
    c.translate(ix, iy);
    c.rotate(-0.25);
    c.beginPath();
    c.ellipse(0, 0, 34, 20, 0, 0, 7);
    c.fillStyle = this.s.who === 'insula' ? '#3a3f4b' : withAlpha('#e0201b', 0.12 + 0.8 * r.insula);
    c.fill();
    c.setLineDash([5, 4]);
    c.lineWidth = 2;
    c.strokeStyle = '#20242e';
    c.stroke();
    c.setLineDash([]);
    if (this.s.who === 'insula') {
      c.strokeStyle = '#fff';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-9, -8);
      c.lineTo(9, 8);
      c.moveTo(9, -8);
      c.lineTo(-9, 8);
      c.stroke();
    }
    c.restore();
    const [px, py] = on(this.mid, 346, [0, -32, -10]);
    if (pag > 0.04) {
      // The order that goes down to the cord
      c.strokeStyle = '#7b3ff2';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px, py);
      const end: [number, number] = [px + 14, y + h1 + 4];
      c.quadraticCurveTo(px + 4, (py + end[1]) / 2, end[0], end[1]);
      c.stroke();
      c.beginPath();
      c.moveTo(end[0] - 9, end[1] - 6);
      c.lineTo(end[0] + 1, end[1] + 7);
      c.lineTo(end[0] + 8, end[1] - 8);
      c.stroke();
    }
    const fs = Math.max(14, 11.5 / z);
    c.font = `600 ${fs}px system-ui, sans-serif`;
    const tag = (t: string, tx: number, ty: number, x: number, yy: number) => {
      const tw = c.measureText(t).width;
      c.strokeStyle = pal.muted;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(tx + (x > tx + tw ? tw + 3 : x < tx ? -3 : tw / 2), ty + (yy > ty + 10 ? 5 : yy < ty - 14 ? -fs : -4));
      c.lineTo(x, yy);
      c.stroke();
      c.fillStyle = pal.text;
      c.fillText(t, tx, ty);
    };
    const sc = this.side.centre('somatosensory');
    if (sc) tag('S1', 210, 20, 14 + sc[0] * bw, y + sc[1] * h1);
    tag('insula (hidden)', 14, H - 8, ix - 6, iy + 20);
    const ac = this.mid.centre('anterior-cingulate');
    if (ac) tag('anterior cingulate', 346, 20, 346 + ac[0] * bw, y + ac[1] * (bw / this.mid.aspect));
    tag('periaqueductal grey', 346, H - 8, px - 3, py + 3);
    const order = '“quiet!”';
    if (pag > 0.04 && px + 32 + c.measureText(order).width < W) c.fillText(order, px + 32, H - 8);
    c.restore();
  }
}
function blend(a: string, b: string, f: number): string {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

if (!customElements.get('nc-the-same-heat')) customElements.define('nc-the-same-heat', TheSameHeatElement);
