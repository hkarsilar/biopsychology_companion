import { SimElement } from '../sims/shared/sim-element';
import { head } from '../sims/shared/kit';

/**
 * <nc-examine who="H.M.">: the examination in a case file. You guess for every test whether the person can do it,
 * then you see what happened. Everything that was found out so far stands in two lists: this pattern is the point.
 * The tests stand as JSON in a script inside the element.
 */
export interface Test {
  ask: string;
  short: string;
  works: boolean;
  say: string;
}
export interface Examination {
  who: string;
  /** Heading, when there is nobody to examine */
  title?: string;
  words: [string, string];
  tests: Test[];
}

export class ExamineElement extends SimElement {
  private x!: Examination;
  private guess: (boolean | null)[] = [];

  protected build(): void {
    this.x = JSON.parse(this.querySelector('script[type="application/json"]')!.textContent!) as Examination;
    const { tests, words } = this.x;
    this.guess = tests.map(() => null);
    this.html(`
      <style>
        ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
        li.t { border: 1px solid var(--border); border-left: 5px solid var(--border-strong); border-radius: var(--radius); padding: 0.7rem 0.95rem; background: var(--surface-2); }
        li.t.yes { border-left-color: var(--good); }
        li.t.no { border-left-color: var(--bad); }
        .q { margin: 0; font-weight: 600; text-wrap: pretty; }
        .go { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.55rem; }
        .go button { min-height: 2.2rem; padding: 0.2rem 1rem; }
        .r { margin: 0.45rem 0 0; }
        .r b { margin-right: 0.35em; }
        .yes .r b { color: var(--good); }
        .no .r b { color: var(--bad); }
        .r small { display: block; margin-top: 0.2rem; color: var(--text-muted); font-size: 0.88em; }
        .board { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; margin-top: 1rem; }
        .board section { border-top: 4px solid var(--c); padding-top: 0.5rem; min-height: 4.5rem; }
        .board h3 { font-family: var(--font-display); font-size: 1.05em; margin: 0 0 0.3rem; }
        .board ul { margin: 0; padding-left: 1.1rem; }
        .board p { margin: 0; color: var(--text-muted); }
        .sum { margin: 0.9rem 0 0; font-weight: 600; }
        .row.end { justify-content: space-between; }
        @container (max-width: 420px) { .board { gap: 0.9rem; font-size: 0.95em; } }
      </style>
      <div class="sim" part="sim">
        ${head(esc(this.x.title ?? `Examine ${this.x.who}`), 'Guess before you look. The two lists below show the pattern')}
        <ol>${tests
          .map(
            (t, i) => `<li class="t" data-i="${i}"><p class="q" id="q${i}">${esc(t.ask)}</p>
          <div class="go" role="group" aria-labelledby="q${i}"><button type="button" data-g="1">${esc(words[0])}</button><button type="button" data-g="0">${esc(words[1])}</button></div>
          <p class="r" tabindex="-1" hidden></p></li>`,
          )
          .join('')}</ol>
        <div class="board">
          <section class="can" style="--c: var(--good)"><h3>${esc(words[0])}</h3><p>Nothing yet</p><ul hidden></ul></section>
          <section class="cannot" style="--c: var(--bad)"><h3>${esc(words[1])}</h3><p>Nothing yet</p><ul hidden></ul></section>
        </div>
        <p class="sum" aria-live="polite"></p>
        <div class="row end"><button type="button" class="all">Show all results</button><button type="button" class="again" hidden>Start again</button></div>
      </div>`);
    this.root.querySelectorAll<HTMLButtonElement>('.go button').forEach((b) =>
      b.addEventListener('click', () => {
        const li = b.closest('li')!;
        this.guess[Number(li.dataset.i)] = b.dataset.g === '1';
        this.show(li);
        (li.querySelector('.r') as HTMLElement).focus({ preventScroll: true });
        this.board();
      }),
    );
    this.on('.all', 'click', () => {
      this.root.querySelectorAll<HTMLElement>('li.t').forEach((li) => this.show(li));
      this.board();
    });
    this.on('.again', 'click', () => this.reset());
    this.setAttribute('ready', '');
  }

  private show(li: HTMLElement): void {
    const i = Number(li.dataset.i);
    if (li.classList.contains('done')) return;
    const t = this.x.tests[i];
    const g = this.guess[i];
    li.classList.add('done', t.works ? 'yes' : 'no');
    (li.querySelector('.go') as HTMLElement).hidden = true;
    const r = li.querySelector('.r') as HTMLElement;
    r.hidden = false;
    r.innerHTML = `<b>${t.works ? '✓' : '✕'} ${esc(this.x.words[t.works ? 0 : 1])}.</b>${esc(t.say)}${g === null ? '' : `<small>${g === t.works ? 'You guessed it.' : 'You had expected the opposite.'}</small>`}`;
  }
  private board(): void {
    const done = [...this.root.querySelectorAll<HTMLElement>('li.t.done')].map((li) => Number(li.dataset.i));
    for (const [cls, works] of [['can', true], ['cannot', false]] as const) {
      const list = this.x.tests.filter((t, i) => t.works === works && done.includes(i));
      const box = this.$(`.${cls}`);
      box.querySelector('p')!.hidden = list.length > 0;
      const ul = box.querySelector('ul')!;
      ul.hidden = !list.length;
      ul.innerHTML = list.map((t) => `<li>${esc(t.short)}</li>`).join('');
    }
    const all = done.length === this.x.tests.length;
    const guessed = this.guess.filter((g) => g !== null).length;
    const right = this.guess.filter((g, i) => g === this.x.tests[i].works).length;
    this.text('.sum', !guessed ? '' : all ? `You guessed ${right} of ${guessed}.${this.x.title ? '' : ' Now look at the two lists: what do the things on one side have in common?'}` : `${right} of ${guessed} guessed.`);
    this.$('.all').hidden = all;
    this.$('.again').hidden = !done.length;
  }

  reset(): void {
    this.guess = this.x.tests.map(() => null);
    this.root.querySelectorAll<HTMLElement>('li.t').forEach((li) => {
      li.classList.remove('done', 'yes', 'no');
      (li.querySelector('.go') as HTMLElement).hidden = false;
      const r = li.querySelector('.r') as HTMLElement;
      r.hidden = true;
      r.textContent = '';
    });
    this.board();
    this.root.querySelector<HTMLButtonElement>('.go button')?.focus({ preventScroll: true });
  }
  stepOnce(): void {}
  protected tick(): void {}
  protected render(): void {}
}
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
if (!customElements.get('nc-examine')) customElements.define('nc-examine', ExamineElement);
