import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas } from '../shared/canvas';
import { CRITTERS, drawCritter, inCortex, mixed, plain, type Critter } from './critters';
import { drawFigure, type Placed } from './figure';
import { between, cortical, mirror, off, PARTS, type PartId, type Sizes } from './model';

/**
 * <nc-homunculus-builder>: make every part of a body as large as its piece of S1. And whose map is this?
 *
 * Attributes: preset (start | answer | animals), lab-href.
 */
export const HOMUNCULUS_PRESETS: Record<string, { mode: 'person' | 'animals'; answer?: boolean }> = {
  start: { mode: 'person' },
  answer: { mode: 'person', answer: true },
  animals: { mode: 'animals' },
};
const FACTS: Record<PartId, string> = {
  hand: 'Your thumb alone has more cortex than your whole back.',
  lips: 'You had them long before your hands could do anything. A baby puts everything into its mouth to find out what it is.',
  tongue: 'It finds a hair in your soup with no trouble at all.',
  face: 'The face lies next to the hand in the map, although it does not in the body. This will be important in the next lesson.',
  trunk: 'More than a third of your skin, and hardly any cortex. The people who sew your shirts put the label there for a good reason.',
  arm: 'Much skin, few receptors, big receptive fields.',
  leg: 'Much skin, few receptors, big receptive fields.',
  foot: 'The foot lies at the inner side of the hemisphere, close to the midline.',
};

export class HomunculusBuilderElement extends SimElement {
  private mode: 'person' | 'animals' = 'person';
  private mine: Sizes = mirror();
  private shown: Sizes = mirror();
  private from: Sizes = mirror();
  private goal: Sizes = mirror();
  private f = 1;
  private revealed = false;
  private checked = false;
  private picked: PartId | null = null;
  private at: Placed[] = [];
  private who: Critter = CRITTERS[0];
  private queue: Critter[] = [];
  private known = false;
  private wrong = new Set<string>();
  private look = 0;
  private score = { right: 0, first: 0 };

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; } .c-body { aspect-ratio: 1 / 1.08; border-radius: 12px; cursor: pointer; } .animals .two { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); } .animals .c-body { aspect-ratio: 1.35; cursor: default; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin-bottom: 0.7rem; align-items: center; } .say { min-height: 6.2em; } .parts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1rem; } .parts .slider { margin-top: 0.35rem; } .parts .slider output { display: none; } .parts .slider input { grid-column: 1 / -1; } .sim .num { font-size: 0.86em; } .acts { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.7rem; } .who { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem; } .who .no { text-decoration: line-through; } .who .yes { border-color: var(--good); } .tally { color: var(--text-muted); font-size: 0.92em; }
        @container (max-width: 680px) { .two, .animals .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The homunculus builder', 'A body as the cortex sees it.', '<div class="transport"><button class="reset" type="button" aria-label="Back to the mirror" title="Back to the mirror">↺</button></div>')}
        <div class="bar">${seg('mode', 'Whose body?', [['person', 'Build a person'], ['animals', 'Whose map is it?']])}<span class="tally"></span></div>
        <div class="two"><canvas class="c-body" role="img"></canvas><div class="side">
          <div class="caption say" aria-live="polite"></div>
          <div class="p-person"><div class="parts">${PARTS.map((p) => slider(`z-${p.id}`, `${p.name} <span class="num n-${p.id}"></span>`, -1.75, 2.8, 0.05)).join('')}</div>
            <div class="acts"><button type="button" class="check">Check my person</button><button type="button" class="real">Show the real one</button></div></div>
          <div class="p-animals"><div class="who" role="group" aria-label="Whose map is it?">${CRITTERS.map((k) => `<button type="button" data-who="${k.id}">${k.name}</button>`).join('')}</div>
            <div class="acts"><button type="button" class="hint">Give me a hint</button><button type="button" class="next">Next animal</button></div></div>
        </div></div>
        ${footer([['R', 'back to the mirror']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('mode', (v) => this.enter({ mode: v as 'person' }));
    for (const p of PARTS) {
      this.onRange(`z-${p.id}`, (v) => {
        this.mine = { ...(this.revealed ? this.goal : this.mine), [p.id]: 2 ** v };
        this.revealed = this.checked = false;
        this.picked = p.id;
        this.jump(this.mine);
      });
      this.on(`.z-${p.id}`, 'focus', () => {
        this.picked = p.id;
        this.sync();
      });
    }
    this.on('.c-body', 'click', (e) => {
      if (this.mode !== 'person') return;
      const ev = e as MouseEvent;
      const r = this.$('.c-body').getBoundingClientRect();
      const near = this.at.map((p) => ({ p, d: Math.hypot(p.x - ev.clientX + r.left, p.y - ev.clientY + r.top) / p.r })).sort((a, b) => a.d - b.d)[0];
      this.picked = near && near.d < 1.6 ? near.p.id : null;
      this.sync();
    });
    this.on('.check', 'click', () => {
      this.checked = true;
      this.picked = null;
      this.sync();
    });
    this.on('.real', 'click', () => this.reveal());
    this.root.querySelectorAll<HTMLElement>('[data-who]').forEach((b) => b.addEventListener('click', () => this.guess(b.dataset.who!)));
    this.on('.hint', 'click', () => {
      this.$('.say').innerHTML = `<strong>A hint:</strong> ${this.who.hint}`;
    });
    this.on('.next', 'click', () => {
      this.deal();
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-body') as HTMLCanvasElement], this.mode === 'person' ? 'A body as the cortex sees it' : this.known ? this.who.name : 'Whose map is it?', 'homunculus.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'animals' ? 'animals' : this.revealed ? 'answer' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.enter(HOMUNCULUS_PRESETS[name] ?? HOMUNCULUS_PRESETS.start);
  }
  reset(): void {
    this.enter({ mode: this.mode });
  }
  stepOnce(): void {}
  private enter(p: { mode: 'person' | 'animals'; answer?: boolean }) {
    this.mode = p.mode;
    this.picked = null;
    this.mine = mirror();
    this.revealed = this.checked = false;
    this.jump(this.mine);
    if (p.mode === 'animals') this.deal();
    if (p.answer) this.reveal();
    this.sync();
  }
  private jump(s: Sizes) {
    this.pause();
    this.f = 1;
    this.shown = s;
    this.goal = s;
    this.sync();
  }
  private reveal() {
    this.revealed = true;
    this.checked = false;
    this.picked = null;
    this.from = this.shown;
    this.goal = cortical();
    this.start();
  }
  private start() {
    this.f = this.reducedMotion ? 1 : 0;
    this.sync();
    if (this.f < 1) this.play();
    else this.tick(9);
  }
  private deal() {
    if (!this.queue.length) this.queue = [...CRITTERS].sort(() => Math.random() - 0.5);
    this.who = this.queue.pop()!;
    this.known = false;
    this.look = 0;
    this.wrong.clear();
  }
  private guess(id: string) {
    if (this.known) return;
    if (id === this.who.id) {
      this.known = true;
      this.score.right++;
      if (!this.wrong.size) this.score.first++;
      this.start();
    } else this.wrong.add(id);
    this.sync();
  }
  protected tick(dt: number): void {
    this.f = Math.min(1, this.f + dt / 1.6);
    const e = this.f * this.f * (3 - 2 * this.f);
    if (this.mode === 'person') this.shown = between(this.from, this.goal, e);
    else this.look = this.known ? e : 0;
    if (this.f >= 1) {
      this.pause();
      this.sync();
    }
  }

  private words(): string {
    if (this.mode === 'animals') {
      if (this.known) return `<strong>Yes, a ${this.who.name.toLowerCase()}!</strong> ${this.who.fact}`;
      if (this.wrong.size) return '<strong>No.</strong> Which part is the biggest? Who would need to feel so well there?';
      return '<strong>One of six animals, as its own cortex sees it.</strong> The largest part has the most space in S1. Who is it?';
    }
    const p = PARTS.find((q) => q.id === this.picked);
    if (this.checked) {
      const o = off(this.mine);
      const w = PARTS.find((q) => q.id === o.worst)!;
      if (o.mean < 1.18) return `<strong>Very good.</strong> On average, your parts are only ${o.mean.toFixed(1)} times too big or too small. Now compare it with the real one.`;
      return `<strong>On average, your parts are ${o.mean.toFixed(1)} times too big or too small.</strong> The furthest away: ${w.name.toLowerCase()}, ${o.tooBig ? 'much too big' : 'much too small'} compared to the rest.`;
    }
    if (p && this.revealed) return `<strong>${p.name}: ${p.skin}% of the skin, and about ${p.cortex}% of S1.</strong> ${FACTS[p.id]}`;
    if (this.revealed) return '<strong>This is you, as S1 sees you.</strong> The parts are now as large as their piece of cortex. The skin counts for nothing, only the number of neurons. Tap a part.';
    if (p) return `<strong>${p.name}: ${p.skin}% of the skin.</strong> How much of the cortex? Think of what you feel best with.`;
    return '<strong>This is how you look in the mirror.</strong> But S1 has never seen a mirror. Make every part as big as its piece of the cortex, and then check.';
  }
  private sync() {
    const person = this.mode === 'person';
    this.setRadio('mode', this.mode);
    this.$('.sim').classList.toggle('animals', !person);
    this.$('.p-person').style.display = person ? '' : 'none';
    this.$('.p-animals').style.display = person ? 'none' : '';
    this.text('.tally', !person && this.score.right ? `${this.score.right} found, ${this.score.first} at first try` : '');
    for (const p of PARTS) {
      const s = this.goal[p.id];
      const input = this.$(`.z-${p.id}`) as HTMLInputElement;
      input.value = String(Number(Math.log2(s).toFixed(2)));
      input.setAttribute('aria-valuetext', `${s.toFixed(1)} times as long as in the mirror`);
      this.text(`.n-${p.id}`, this.revealed ? `${p.skin}% skin, ${p.cortex}% S1` : `${p.skin}% skin`);
    }
    (this.$('.check') as HTMLButtonElement).disabled = this.revealed;
    (this.$('.hint') as HTMLButtonElement).disabled = this.known;
    this.$('.next').classList.toggle('primary', this.known);
    this.root.querySelectorAll<HTMLButtonElement>('[data-who]').forEach((b) => {
      const id = b.dataset.who!;
      b.className = this.wrong.has(id) ? 'no' : this.known && id === this.who.id ? 'yes' : '';
      b.disabled = this.wrong.has(id) || (this.known && id !== this.who.id);
    });
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const big = PARTS.filter((p) => this.goal[p.id] > 1.4).map((p) => p.name.toLowerCase());
    this.$('.c-body').setAttribute(
      'aria-label',
      person
        ? `A person from the front. ${big.length ? `Drawn larger than in the mirror: ${big.join(', ')}.` : 'All parts have their usual size.'}`
        : this.known
          ? `A ${this.who.name.toLowerCase()} with its usual proportions.`
          : `An unknown animal, drawn as large as its cortex. The largest parts: ${this.largest()}.`,
    );
    this.render();
  }
  private largest(): string {
    const names = { body: 'the body', front: 'the front paws', hind: 'the hind paws', head: 'the head', mouth: 'the lips', special: { whiskers: 'the whiskers', teeth: 'the front teeth', star: 'a ring of soft fingers around the nose', bill: 'a long flat bill', snout: 'a round snout', none: '' }[this.who.special], tail: 'the tail' };
    return (Object.keys(names) as (keyof typeof names)[]).sort((a, b) => this.who.share[b][1] - this.who.share[a][1]).slice(0, 2).map((b) => names[b]).join(' and ');
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#e3e9ec';
    c.fillRect(0, 0, w, h);
    if (this.mode === 'person') this.at = drawFigure(c, this.shown, w, h, this.picked);
    else drawCritter(c, this.who, mixed(inCortex(this.who), plain(), this.look), w, h, this.look);
  }
}

if (!customElements.get('nc-homunculus-builder')) customElements.define('nc-homunculus-builder', HomunculusBuilderElement);
