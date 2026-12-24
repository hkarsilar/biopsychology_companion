import { SimElement } from '../sims/shared/sim-element';
import { head } from '../sims/shared/kit';
import { ABILITIES, abilityOf } from './abilities';
import { esc } from './examine';
import { compare, doubles, testable, type Profile } from './pairs';

/**
 * <nc-pairs base="/cases/">: choose two abilities and see which patients have one without the other. Somebody in both
 * red corners makes a double dissociation. The profiles stand as JSON in a script inside the element.
 */
const FIRST: [string, string] = ['things', 'faces'];

export class PairsElement extends SimElement {
  private all: Profile[] = [];
  private pair: [string, string] = [...FIRST];
  private base = '';

  protected build(): void {
    this.all = JSON.parse(this.querySelector('script[type="application/json"]')!.textContent!) as Profile[];
    this.base = this.getAttribute('base') ?? '';
    const ids = testable(this.all);
    const groups = [...new Set(ABILITIES.map((a) => a.group))];
    const list = groups
      .map((g) => `<optgroup label="${g}">${ABILITIES.filter((a) => a.group === g && ids.includes(a.id)).map((a) => `<option value="${a.id}">${a.name}</option>`).join('')}</optgroup>`)
      .join('');
    this.html(`
      <style>
        .pick { display: grid; grid-template-columns: 1fr auto 1fr auto; gap: 0.6rem; align-items: end; }
        .pick label { display: block; font-size: 0.9em; color: var(--text-muted); min-width: 0; }
        .pick select { display: block; width: 100%; margin-top: 0.2rem; color: var(--text); }
        .pick span { padding-bottom: 0.55rem; }
        table { width: 100%; border-collapse: separate; border-spacing: 0.4rem; margin-top: 0.9rem; table-layout: fixed; }
        col:first-child { width: 24%; }
        th { font-weight: 600; font-size: 0.92em; text-align: left; vertical-align: bottom; padding: 0.2rem; line-height: 1.3; }
        tbody th { vertical-align: middle; }
        td { height: 6rem; vertical-align: top; padding: 0.6rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--surface-2); }
        td.key { border: 2px dashed var(--border-strong); }
        td.key.full { border: 2px solid var(--accent); background: var(--accent-soft); }
        td a { color: var(--accent); font-weight: 700; }
        td small { color: var(--text-muted); }
        .v { margin-top: 0.6rem; min-height: 6.5em; }
        .v h3 { font-family: var(--font-display); font-size: 1.1em; margin: 0 0 0.25rem; }
        .v p { margin: 0; }
        @container (max-width: 640px) {
          .pick { grid-template-columns: 1fr; gap: 0.35rem; }
          .pick span { display: none; }
          table { border-spacing: 0.25rem; font-size: 0.93em; }
          td { padding: 0.45rem 0.5rem; }
        }
      </style>
      <div class="sim" part="sim">
        ${head('Put two patients next to each other', 'One can do this and not that. Is there somebody who is the opposite?')}
        <div class="pick">
          <label>Who can …<select class="a">${list}</select></label><span>and who can</span>
          <label>… or …<select class="b">${list}</select></label>
          <button type="button" class="luck">Show me a pair</button>
        </div>
        <table><colgroup><col /><col /><col /></colgroup><thead></thead><tbody></tbody></table>
        <div class="v caption" aria-live="polite"></div>
      </div>`);
    for (const [cls, i] of [['a', 0], ['b', 1]] as const)
      this.on(`.${cls}`, 'change', (e) => {
        this.pair[i] = (e.target as HTMLSelectElement).value;
        this.show();
      });
    const good = doubles(this.all);
    let next = Math.max(0, good.findIndex(([a, b]) => a === FIRST[0] && b === FIRST[1]));
    this.on('.luck', 'click', () => {
      next = (next + 1) % good.length;
      this.pair = [...good[next]];
      this.show();
    });
    this.show();
    this.setAttribute('ready', '');
  }

  private show(): void {
    const [a, b] = this.pair;
    (this.$('.a') as HTMLSelectElement).value = a;
    (this.$('.b') as HTMLSelectElement).value = b;
    const [A, B] = [abilityOf(a).name, abilityOf(b).name];
    const cell = (x: boolean, y: boolean): string => {
      const list = this.all.filter((p) => p.can[a] === x && p.can[b] === y);
      const names = list.map((p) => `<a href="${this.base}${p.id}/">${esc(p.name)}</a>`).join(', ');
      return `<td class="${x !== y ? `key${list.length ? ' full' : ''}` : ''}">${a === b ? '' : names || '<small>Nobody in these files</small>'}</td>`;
    };
    this.$('thead').innerHTML = `<tr><td style="border:0;background:none;height:auto"></td><th scope="col">Can ${B}</th><th scope="col">Cannot ${B}</th></tr>`;
    this.$('tbody').innerHTML = `<tr><th scope="row">Can ${A}</th>${cell(true, true)}${cell(true, false)}</tr><tr><th scope="row">Cannot ${A}</th>${cell(false, true)}${cell(false, false)}</tr>`;
    const v = compare(this.all, a, b);
    const who = (l: Profile[]) => l.map((p) => esc(p.name)).join(' and ');
    this.$('.v').innerHTML =
      a === b
        ? '<h3>Twice the same</h3><p>Choose two different things.</p>'
        : v.kind === 'double'
          ? `<h3>A double dissociation</h3><p>${who(v.onlyA)} can ${A}, but cannot ${B}. With ${who(v.onlyB)}, it is the other way round. So neither of the two is just the easier one. The brain needs different parts for them.</p>`
          : v.kind === 'single'
            ? `<h3>Only one side</h3><p>${v.onlyA.length ? `${who(v.onlyA)} can ${A}, but cannot ${B}` : `${who(v.onlyB)} can ${B}, but cannot ${A}`}. That is a hint and no more: perhaps what is lost was simply the harder task. Nobody in these files is the other way round.</p>`
            : `<h3>No answer from these patients</h3><p>Nobody here has lost one of the two and kept the other, or nobody has tested it.</p>`;
  }

  reset(): void {
    this.pair = [...FIRST];
    this.show();
  }
  stepOnce(): void {}
  protected tick(): void {}
  protected render(): void {}
}
if (!customElements.get('nc-pairs')) customElements.define('nc-pairs', PairsElement);
