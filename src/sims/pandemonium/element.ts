import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { FEATURES, LETTER_SHAPES, NAMES, SEGMENTS, WORDS, count, loudest, planOf, shouts, twin, type Context } from './model';

/**
 * <nc-pandemonium>: build a figure from lines. Feature demons count its lines, corners and holes,
 * letter demons shout, and the decision demon listens to the loudest.
 *
 * Attributes: preset, lines (letters a to r), context (alone | -gg | -ox), present, lab-href.
 */

interface DemonPreset {
  lines: string;
  context?: Context;
}

export const DEMON_PRESETS: Record<string, DemonPreset> = {
  start: { lines: LETTER_SHAPES.E },
  headstand: { lines: 'efij' },
  between: { lines: 'abcegh' },
  egg: { lines: 'abcegh', context: '-gg' },
  fox: { lines: 'abcegh', context: '-ox' },
  empty: { lines: '' },
};

const POS = (n: number): [number, number] => [40 + (n % 3) * 60, 40 + Math.floor(n / 3) * 60];

const demon = (id: string) => `<svg class="demon" viewBox="0 0 40 40" aria-hidden="true" data-face="${id}">
  <path class="horns" d="M9 14 Q 5 7 8 3 Q 11 9 15 10 M31 14 Q 35 7 32 3 Q 29 9 25 10" />
  <circle class="skin" cx="20" cy="22" r="14" /><circle class="eye" cx="15" cy="18.5" r="2" /><circle class="eye" cx="25" cy="18.5" r="2" />
  <ellipse class="mouth" cx="20" cy="27.5" rx="5" ry="0.8" /></svg>`;

export class PandemoniumElement extends SimElement {
  private on_ = new Set<string>();
  private context: Context = 'alone';
  private tries = 1;
  private ready = false;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.ready) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .bench { display: grid; gap: var(--sim-gap); }
        @container (min-width: 520px) { .bench { grid-template-columns: 1fr 1fr; } }
        @container (min-width: 820px) { .bench { grid-template-columns: 1.05fr 0.95fr 1.25fr; } }
        h4 { margin: 0 0 0.4rem; font: 700 1em var(--font-display); }
        h4 small { display: block; font: 400 0.82em var(--font-body); color: var(--text-muted); min-height: 2.6em; }
        .pad { display: block; width: 100%; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius); }
        .pad .line { stroke: var(--border-strong); stroke-width: 5; stroke-linecap: round; opacity: 0.55; }
        .pad g[aria-pressed='true'] .line { stroke: var(--text); stroke-width: 12; opacity: 1; }
        .pad .hit { stroke: transparent; stroke-width: 22; stroke-linecap: round; cursor: pointer; }
        .pad g { outline: none; }
        .pad g:hover .line { opacity: 1; }
        .pad g:focus-visible .line { stroke: var(--accent); opacity: 1; stroke-width: 12; }
        .pad .dot { fill: var(--text-muted); }
        .word { display: flex; justify-content: center; align-items: center; gap: 0.2rem; font: 700 2.4rem/1 var(--font-body); margin: 0.6rem 0 0; min-height: 2.9rem; }
        .word svg { width: 2.6rem; height: 2.6rem; }
        .word svg line { stroke: var(--text); stroke-width: 16; stroke-linecap: round; }
        .word[hidden] { display: none; }
        .demon { width: 2.1rem; height: 2.1rem; flex: none; }
        .skin { fill: var(--accent); }
        .horns { fill: none; stroke: var(--accent); stroke-width: 3.4; stroke-linecap: round; }
        .eye, .mouth { fill: #17130c; }
        .features { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
        .features li { display: grid; grid-template-columns: 2.1rem 1fr auto; gap: 0.55rem; align-items: center; margin: 0; }
        .features b { font: 700 1.15em var(--font-mono); min-width: 2.2ch; text-align: right; }
        .features .skin { fill: var(--warn); }
        .features .horns { stroke: var(--warn); }
        .shouters { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.25rem 0.8rem; }
        .shouters div { display: grid; grid-template-columns: 2.1rem 1.2rem 1fr; gap: 0.45rem; align-items: center; }
        .shouters b { font-family: var(--font-mono); }
        .meter { height: 0.75rem; border-radius: 4px; background: var(--surface-3); overflow: hidden; }
        .meter i { display: block; height: 100%; width: 0; background: var(--accent); }
        .shouters .win { outline: 2px solid var(--text); outline-offset: 2px; border-radius: 6px; }
        .verdict { margin: 0.8rem 0 0; font: 700 1.1em var(--font-display); min-height: 2.8em; }
        .why { margin: 0.3rem 0 0; min-height: 3em; }
        .letters { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; margin-bottom: 0.7rem; }
        .letters button { min-width: 2.5rem; font-weight: 700; }
      </style>
      <div class="sim" part="sim">
        ${head('Pandemonium', 'A crowd of demons that reads', `<div class="transport"><button class="clear" type="button">Take all lines away</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>`)}
        <div class="letters" role="group" aria-label="Get a letter"><span>Build a figure, or get a letter:</span>${NAMES.map((l) => `<button type="button" data-l="${l}">${l}</button>`).join('')}</div>
        <div class="bench">
          <div>
            <h4>1. The figure <small>Click on the lines to switch them on and off</small></h4>
            <svg class="pad" viewBox="0 0 200 200" role="group" aria-label="The lines of the figure">
              ${SEGMENTS.map((s) => {
                const [x1, y1] = POS(s.a);
                const [x2, y2] = POS(s.b);
                const xy = `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`;
                return `<g role="button" tabindex="0" data-s="${s.id}" aria-pressed="false" aria-label="${s.name}"><line class="line" ${xy} /><line class="hit" ${xy} /></g>`;
              }).join('')}
              ${Array.from({ length: 9 }, (_, n) => `<circle class="dot" cx="${POS(n)[0]}" cy="${POS(n)[1]}" r="2.5" />`).join('')}
            </svg>
            <div class="word" hidden></div>
          </div>
          <div>
            <h4>2. The feature demons <small>Each of them counts one thing, and that is all it does</small></h4>
            <ul class="features">${FEATURES.map((f) => `<li>${demon(f.id)}<span>${f.name}</span><b data-f="${f.id}"></b></li>`).join('')}</ul>
          </div>
          <div>
            <h4>3. The letter demons <small>The better the numbers fit its letter, the louder a demon shouts</small></h4>
            <div class="shouters">${NAMES.map((l) => `<div data-d="${l}">${demon(l)}<b>${l}</b><span class="meter"><i></i></span></div>`).join('')}</div>
            <p class="verdict" aria-live="polite"></p>
            <p class="why"></p>
          </div>
        </div>
        <div class="row" style="align-items: center">${seg('context', 'The word around the figure', [
          ['alone', 'The figure alone'],
          ['-gg', 'In front of GG'],
          ['-ox', 'In front of OX'],
        ])}</div>
        <div class="row"><button class="flip" type="button">Turn it upside down</button><button class="twin" type="button">Another figure with the same numbers</button></div>
        ${footer([['Enter', 'on a line: switch it on or off']], { png: false })}
      </div>`);
    const p = DEMON_PRESETS[this.getAttribute('preset') ?? ''] ?? DEMON_PRESETS.start;
    this.load(p);
    const lines = this.getAttribute('lines');
    if (lines !== null && /^[a-r]*$/.test(lines)) this.on_ = new Set(lines);
    const c = this.getAttribute('context') as Context;
    if (c in WORDS) this.context = c;
    this.ready = true;
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = DEMON_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
  }

  private load(p: DemonPreset) {
    this.on_ = new Set(p.lines);
    this.context = p.context ?? 'alone';
  }

  // ---------- Contract (nothing here runs by itself) ----------

  protected tick(): void {}
  stepOnce(): void {}
  reset(): void {
    this.load(DEMON_PRESETS[this.getAttribute('preset') ?? ''] ?? DEMON_PRESETS.start);
    this.sync();
  }
  protected render(): void {}

  private wire() {
    this.wireTransport();
    this.root.querySelectorAll<SVGGElement>('[data-s]').forEach((g) => {
      const flip = () => {
        const id = g.dataset.s!;
        if (!this.on_.delete(id)) this.on_.add(id);
        this.sync();
      };
      g.addEventListener('click', flip);
      g.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        flip();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-l]').forEach((b) =>
      b.addEventListener('click', () => {
        this.on_ = new Set(LETTER_SHAPES[b.dataset.l!]);
        this.sync();
      }),
    );
    this.on('.clear', 'click', () => {
      this.on_.clear();
      this.sync();
    });
    this.on('.flip', 'click', () => {
      // Point n moves to the same column in the opposite row
      const to = (n: number) => (2 - Math.floor(n / 3)) * 3 + (n % 3);
      const next = new Set<string>();
      for (const s of SEGMENTS) {
        if (!this.on_.has(s.id)) continue;
        const [a, b] = [to(s.a), to(s.b)].sort((x, y) => x - y);
        const t = SEGMENTS.find((q) => Math.min(q.a, q.b) === a && Math.max(q.a, q.b) === b);
        if (t) next.add(t.id);
      }
      this.on_ = next;
      this.sync();
    });
    this.on('.twin', 'click', () => {
      const t = twin(this.on_, this.tries++);
      if (t) this.on_ = new Set(t);
      this.sync();
      if (!t && this.on_.size) this.text('.why', 'There is no other figure with these numbers.');
    });
    this.onRadio('context', (v) => {
      this.context = v as Context;
      this.sync();
    });
    this.on('.link', 'click', () => void this.copyLinkWith({ lines: [...this.on_].sort().join(''), context: this.context === 'alone' ? '' : this.context }));
  }

  private sync() {
    this.root.querySelectorAll('[data-s]').forEach((g) => g.setAttribute('aria-pressed', String(this.on_.has((g as SVGGElement).dataset.s!))));
    this.setRadio('context', this.context);
    const c = count(this.on_);
    for (const f of FEATURES) this.text(`[data-f="${f.id}"]`, String(c[f.id]).replace('.5', '½').replace(/^0½/, '½'));
    const s = shouts(c, this.context);
    const top = loudest(s);
    for (const l of NAMES) {
      const d = this.$(`[data-d="${l}"]`);
      (d.querySelector('i') as HTMLElement).style.width = `${Math.round(s[l] * 100)}%`;
      d.classList.toggle('win', top.includes(l));
      d.querySelector('.mouth')!.setAttribute('ry', (0.8 + s[l] * 6).toFixed(1));
      (d.querySelector('.demon') as SVGElement).style.opacity = String(0.35 + 0.65 * s[l]);
    }
    const word = this.context === 'alone' ? '' : this.context.slice(1).toUpperCase();
    const w = this.$('.word');
    w.hidden = !word;
    if (word)
      w.innerHTML = `<svg viewBox="22 22 156 156" aria-hidden="true">${SEGMENTS.filter((g) => this.on_.has(g.id))
        .map((g) => `<line x1="${POS(g.a)[0]}" y1="${POS(g.a)[1]}" x2="${POS(g.b)[0]}" y2="${POS(g.b)[1]}" />`)
        .join('')}</svg><span>${word}</span>`;
    const helped = top.length === 1 ? WORDS[this.context][top[0]] : undefined;
    this.text('.verdict', !top.length ? 'The decision demon hears nothing.' : top.length === 1 ? `The decision demon says: ${top[0]}!` : `The decision demon hears ${top.length} equally loud voices: ${top.join(' and ')}.`);
    const same = top.length === 1 && JSON.stringify(planOf(top[0])) === JSON.stringify(c);
    const drawn = top.length === 1 && [...this.on_].sort().join('') === [...LETTER_SHAPES[top[0]]].sort().join('');
    this.text(
      '.why',
      !top.length
        ? ''
        : helped
          ? `The word ${helped} helps: whoever knows it shouts along.`
          : same && !drawn
            ? `All seven numbers are exactly those of ${/[AEFHILNOX]/.test(top[0]) ? 'an' : 'a'} ${top[0]}. The demons cannot see that the figure looks wrong.`
            : same
              ? 'All seven numbers fit.'
              : 'No letter fits exactly. The loudest demon wins anyway.',
    );
  }
}

if (!customElements.get('nc-pandemonium')) customElements.define('nc-pandemonium', PandemoniumElement);
