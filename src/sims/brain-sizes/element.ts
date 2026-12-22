import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { ANIMALS, MEASURES, ranked, value, write, type Measure } from './data';

/**
 * <nc-brain-sizes>: thirteen animals, five ways to say whose brain is the biggest.
 *
 * Attributes: preset, by (brain | share | expected | neurons | cortex), present, lab-href.
 */

export const SIZE_PRESETS: Record<string, { by: Measure; even?: boolean }> = {
  start: { by: 'brain' },
  share: { by: 'share' },
  expected: { by: 'expected' },
  neurons: { by: 'neurons' },
  cortex: { by: 'cortex' },
};
const IDS = Object.keys(MEASURES) as Measure[];

export class BrainSizesElement extends SimElement {
  private by: Measure = 'brain';
  private log = false;
  private guess = '';
  private open = new Set<Measure>();

  protected build(): void {
    this.html(`
      <style>
        ol { list-style: none; margin: 0; padding: 0; position: relative; }
        li { display: grid; grid-template-columns: minmax(7.5rem, 13rem) 1fr; gap: 0.2rem 0.8rem; align-items: center; padding: 0.22rem 0; }
        li b { font-weight: 600; }
        li[data-me] b::after { content: ' (you)'; font-weight: 400; color: var(--text-muted); }
        .track { display: flex; align-items: center; gap: 0.6rem; min-width: 0; }
        .fill { height: 1.15rem; border-radius: 0 6px 6px 0; background: var(--ion-k); min-width: 2px; flex: none; transition: width 0.5s; }
        li[data-me] .fill { background: var(--accent); }
        li[data-pet] .fill { background: var(--excite); }
        .num { font-family: var(--font-mono); font-size: 0.88em; white-space: nowrap; }
        .none .num { color: var(--text-muted); }
        .ask { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin: var(--sim-gap) 0; padding: 0.75rem 0.9rem; border-radius: var(--radius); background: var(--surface-2); }
        .hidden-rows .fill { width: 0 !important; }
        .why { min-height: 3em; margin: 0.8rem 0; }
        @media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
        @container (max-width: 480px) { li { grid-template-columns: 1fr; padding: 0.35rem 0; } }
      </style>
      <div class="sim" part="sim">
        ${head('Whose brain is biggest?', 'It depends on what you count')}
        ${seg('by', 'What to compare', IDS.map((m) => [m, MEASURES[m].short]))}
        <div class="ask"><label>Before you look: who will be on top?
          <select class="guess"><option value="">…</option>${ANIMALS.map((a) => `<option value="${a.id}">${a.name}</option>`).join('')}</select></label>
          <button class="show primary" type="button">Show me</button></div>
        <p class="why" aria-live="polite"></p>
        <ol class="list"></ol>
        <div class="log-row">${toggle('log', 'Squeeze the scale', 'Every step to the right means ten times more')}</div>
        ${footer([], { png: false })}
      </div>`);
    const p = SIZE_PRESETS[this.getAttribute('preset') ?? ''] ?? SIZE_PRESETS.start;
    const by = this.getAttribute('by') as Measure;
    this.by = by in MEASURES ? by : p.by;
    this.onRadio('by', (v) => {
      this.by = v as Measure;
      this.guess = '';
      this.sync();
    });
    this.on('.show', 'click', () => {
      this.guess = (this.$('.guess') as HTMLSelectElement).value;
      this.open.add(this.by);
      this.sync();
    });
    this.on('.log', 'change', (e) => {
      this.log = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.link', 'click', () => void this.copyLinkWith({ by: this.by }));
    this.sync();
  }

  applyPreset(name: string): void {
    const p = SIZE_PRESETS[name];
    if (!p) return;
    this.by = p.by;
    this.guess = '';
    this.sync();
  }

  private sync() {
    this.setRadio('by', this.by);
    this.setChecked('log', this.log);
    const open = this.open.has(this.by);
    const list = ranked(this.by);
    this.$('.ask').hidden = open;
    if (!open) (this.$('.guess') as HTMLSelectElement).value = '';
    this.$('.log-row').hidden = !open;
    const m = MEASURES[this.by];
    const right = this.guess === list[0].id;
    this.$('.why').innerHTML = open ? `<strong>${m.name}.</strong> ${this.guess ? (right ? 'You were right. ' : `You guessed: ${ANIMALS.find((a) => a.id === this.guess)!.name.replace(/ \(.*/, '')}. `) : ''}${m.explain}` : `<strong>${m.name}.</strong> Make a guess first.`;
    const values = list.map((a) => value(a, this.by));
    const max = values[0]!;
    const low = Math.min(...values.filter((v): v is number => v !== null && v > 0));
    const width = (v: number | null) => (!v ? 0 : this.log ? 0.03 + (0.97 * Math.log(v / low)) / Math.log(max / low) : v / max);
    // Before the answer, the animals stand in the order of the alphabet and tell nothing.
    const rows = open ? list : [...ANIMALS].sort((a, b) => a.name.localeCompare(b.name));
    this.$('.list').innerHTML = rows
      .map((a) => {
        const v = value(a, this.by);
        return `<li class="${v ? '' : 'none'}"${a.id === 'human' ? ' data-me' : ''}${a.id === 'capybara' ? ' data-pet' : ''}><b>${a.name}</b><span class="track">${open ? `<span class="fill"${v ? '' : ' hidden'} style="width: ${(width(v) * 68).toFixed(1)}%"></span><span class="num">${write(v, this.by)}</span>` : '<span class="num">?</span>'}</span></li>`;
      })
      .join('');
  }

  protected tick(): void {}
  stepOnce(): void {}
  reset(): void {
    this.open.clear();
    this.sync();
  }
  protected render(): void {}
}

if (!customElements.get('nc-brain-sizes')) customElements.define('nc-brain-sizes', BrainSizesElement);
