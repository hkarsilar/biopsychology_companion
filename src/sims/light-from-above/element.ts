import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { GRID, lightWord, say, scene, shape, summarise, turnOver, type Axis, type Scene, type Trial } from './model';

/**
 * <nc-light-from-above>: shaded discs that are bumps or dents depending on one assumption,
 * and Ramachandran's search task to show that only the up-down difference is a shape.
 *
 * Attributes: preset, mode, axis, lab-href.
 */

type Mode = 'look' | 'find';

const LIGHT: Record<string, number> = { above: 90, below: 270, left: 180, right: 0 };

export class LightFromAboveElement extends SimElement {
  private mode: Mode = 'look';
  private lit = 90;
  private flipped = false;
  private odd: number | null = null;
  private trials: Trial[] = [];
  private current: Scene | null = null;
  private startedAt = 0;
  private seed = 1;

  protected build(): void {
    this.html(/* html */ `
      <style>
        .grid { display: grid; grid-template-columns: repeat(${GRID.columns}, 1fr); gap: 0.7rem; max-width: 34rem; margin: 0.6rem auto; transition: transform 420ms ease; }
        .grid.over { transform: rotate(180deg); }
        .disc { aspect-ratio: 1; border-radius: 50%; border: none; padding: 0; cursor: pointer; background: var(--surface-3); }
        .disc:focus-visible { outline: var(--focus); outline-offset: 3px; }
        .disc.was { box-shadow: 0 0 0 3px #d9534f; }
        .stage { background: #8a8a8a; border-radius: var(--radius); padding: 0.8rem; }
        .say { min-height: 4.4em; margin-top: 0.6rem; }
        .scores { font-family: var(--font-mono); font-size: var(--step--1); color: var(--text-muted); margin-top: 0.4rem; text-align: center; }
        .row { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
        @container (max-width: 520px) { .grid { grid-template-columns: repeat(4, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Bumps and dents', 'The same shaded disc is a bump or a dent, and nothing in the picture decides which.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="stage"><div class="grid" role="group" aria-label="A grid of shaded discs"></div></div>
        <p class="scores" aria-live="polite"></p>
        <div class="controls">
          <div>${seg('mode', 'What to do', [
            ['look', 'Look at them'],
            ['find', 'Find the odd one'],
          ])}</div>
          <div class="light">${seg('light', 'Where the light comes from', [
            ['above', 'Above'],
            ['below', 'Below'],
            ['left', 'Left'],
            ['right', 'Right'],
          ])}</div>
        </div>
        <div class="controls">
          <div class="row">
            <button class="flip" type="button" aria-pressed="false">Turn the picture over</button>
            <button class="again" type="button" hidden>Another search</button>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('mode', (v) => this.setMode(v as Mode));
    this.onRadio('light', (v) => {
      this.lit = LIGHT[v] ?? 90;
      this.flipped = false;
      this.setRadio('light', v);
      this.paint();
    });
    this.on('.flip', 'click', () => {
      this.flipped = !this.flipped;
      this.paint();
    });
    this.on('.again', 'click', () => this.nextTrial());
    const preset = this.getAttribute('preset');
    if (preset) this.applyPreset(preset);
    else this.setMode((this.getAttribute('mode') as Mode) ?? 'look');
  }

  /** The lesson's "Set it up" cards: 'above', 'side', 'one' and 'find'. */
  applyPreset(name: string): void {
    const p = name || 'above';
    if (p === 'find') {
      this.setMode('find');
      return;
    }
    this.setMode('look');
    this.lit = p === 'side' ? LIGHT.left : LIGHT.above;
    this.odd = p === 'one' ? Math.floor((GRID.columns * GRID.rows) / 2) + GRID.columns / 2 : null;
    this.setRadio('light', p === 'side' ? 'left' : 'above');
    this.paint();
  }

  reset(): void {
    this.trials = [];
    this.seed = 1;
    this.lit = 90;
    this.flipped = false;
    this.setMode('look');
  }

  stepOnce(): void {}
  protected tick(): void {}
  protected render(): void {
    this.paint();
  }

  private setMode(mode: Mode): void {
    this.mode = mode === 'find' ? 'find' : 'look';
    this.setRadio('mode', this.mode);
    (this.$('.light') as HTMLElement).hidden = this.mode === 'find';
    (this.$('.flip') as HTMLElement).hidden = this.mode === 'find';
    (this.$('.again') as HTMLElement).hidden = this.mode === 'look';
    this.setRadio('light', Object.keys(LIGHT).find((k) => LIGHT[k] === ((this.lit % 360) + 360) % 360) ?? '');
    if (this.mode === 'find') this.nextTrial();
    else {
      this.current = null;
      this.odd = null;
      this.flipped = false;
      this.paint();
    }
  }

  private nextTrial(): void {
    this.seed += 1;
    const axis: Axis = this.trials.length % 2 === 0 ? 'updown' : 'leftright';
    this.current = scene(this.seed, axis);
    this.flipped = false;
    this.paint();
    this.startedAt = performance.now();
  }

  /** The discs as buttons, so the grid can be used with a keyboard. */
  private paint(): void {
    const grid = this.$('.grid') as HTMLElement;
    grid.classList.toggle('over', this.flipped);
    const count = GRID.columns * GRID.rows;
    const lits =
      this.mode === 'find' && this.current
        ? this.current.discs.map((d) => d.lit)
        : Array.from({ length: count }, (_, i) => (i === this.odd ? this.lit + 180 : this.lit));
    for (const el of Array.from(grid.children)) el.classList.remove('was');
    if (grid.children.length !== count) {
      grid.innerHTML = Array.from({ length: count }, (_, i) => `<button class="disc d${i}" type="button"></button>`).join('');
      for (let i = 0; i < count; i++) this.on(`.d${i}`, 'click', () => this.choose(i));
    }
    lits.forEach((lit, i) => {
      const seen = (lit + (this.flipped ? 180 : 0)) % 360;
      const el = grid.children[i] as HTMLElement;
      // A smooth ramp from the lit side to the dark one, which is the classic stimulus
      const css = (((270 - seen) % 360) + 360) % 360;
      el.style.background = `linear-gradient(${css.toFixed(0)}deg, #f2f2f2 0%, #9a9a9a 50%, #3f3f3f 100%)`;
      // Left and right shading has no shape, so the label names the direction instead:
      // without it the odd disc of a left-right search would be invisible to a screen reader.
      const look = shape(seen) === 'unclear' ? `lit ${lightWord(seen)}, with no shape` : `looks like a ${shape(seen)}`;
      el.setAttribute('aria-label', `Disc ${i + 1}, ${look}`);
    });
    this.readOut();
  }

  private choose(i: number): void {
    if (this.mode === 'look') {
      this.odd = this.odd === i ? null : i;
      this.paint();
      return;
    }
    if (!this.current) return;
    const ms = performance.now() - this.startedAt;
    const right = i === this.current.oddIndex;
    this.trials = [...this.trials, { axis: this.current.axis, ms, right }];
    if (!right) (this.$(`.d${this.current.oddIndex}`) as HTMLElement).classList.add('was');
    this.readOut(right ? ms : null);
    this.current = null;
  }

  private readOut(found?: number | null): void {
    if (this.mode === 'look') {
      const base = this.current ?? scene(1, 'updown');
      const shown: Scene = { ...base, discs: base.discs.map((d, i) => ({ ...d, lit: i === this.odd ? this.lit + 180 : this.lit, odd: i === this.odd })), oddIndex: this.odd ?? base.oddIndex };
      const which = this.flipped ? turnOver(shown) : shown;
      const rest = shape(which.discs[0]?.lit ?? 90);
      this.text(
        '.say',
        this.odd === null
          ? `Every disc is lit the same way, and they all look like ${rest === 'bump' ? 'bumps' : rest === 'dent' ? 'dents' : 'discs with no shape, because the light is coming from the side'}. ${rest === 'unclear' ? 'The assumption that settles bumps and dents is about up and down.' : 'Turn the picture over and every one of them changes.'} Click a disc to light it the other way.`
          : say(which, this.flipped),
      );
      this.text('.scores', this.flipped ? 'The picture has been turned over.' : '');
      return;
    }
    const s = summarise(this.trials);
    const done = this.trials.length;
    const counted = `Counted so far: ${s.n.updown} up against down, ${s.n.leftright} left against right.`;
    this.text(
      '.scores',
      done === 0
        ? 'Click the disc that is lit differently, as fast as you can.'
        : found
          ? `Found in ${(found / 1000).toFixed(1)} seconds. ${counted}`
          : found === null
            ? `That was the wrong disc, so it does not count; the right one is ringed. ${counted}`
            : counted,
    );
    this.text('.say', s.text);
    this.announce(s.text);
  }
}

if (!customElements.get('nc-light-from-above')) customElements.define('nc-light-from-above', LightFromAboveElement);
