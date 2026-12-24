/** The search box: on the page /search/, and in the window that opens from the top of every page. */
import { KINDS, Library, marked, needsHelp, type Found, type Hit, type Item, type Kind, type Text } from './model';
import { esc } from '../practice/base';

const ICONS: Record<Kind, string> = {
  lesson: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13" />',
  question: '<path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .6-1.5 1.2-1.5 2.3M12 18v.1" />',
  word: '<path d="M3 18 7.5 6 12 18M4.5 14h6M21 11v7M21 14.5a3 3.5 0 1 1-6 0 3 3.5 0 0 1 6 0" />',
  part: '<path d="M12 5c-3-2-6 0-6 2-2 1-3 4-1 6-1 3 2 5 4 4 1 2 3 2 3 0zM12 5c3-2 6 0 6 2 2 1 3 4 1 6 1 3-2 5-4 4-1 2-3 2-3 0" />',
  lab: '<path d="M9 4h6M10 4v6l-5 8c-.6 1 0 2 1 2h12c1 0 1.6-1 1-2l-5-8V4M7.5 15h9" />',
  case: '<path d="M3 7c0-1 .5-1.5 1.5-1.5H9l2 2.5h8.5c1 0 1.5.5 1.5 1.5V18c0 1-.5 1.5-1.5 1.5h-15C3.5 19.5 3 19 3 18z" />',
  tool: '<path d="M14.5 6.5a4 4 0 0 1 5-1l-2.8 2.8 1 1L20.5 6.5a4 4 0 0 1-5.5 5L8 18.5a1.8 1.8 0 0 1-2.5-2.5l7-7a4 4 0 0 1 2-2.5" />',
  class: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3" />',
  page: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />',
};
const EXAMPLES = ['why can’t I tickle myself', 'Prozac', 'left brain, right brain', 'H.M.', 'blind spot', 'free will', 'do we use only 10%', 'phantom limb', 'fMRI or EEG'];

const HELP = `
  <p><strong>Is this about you, or about somebody you love?</strong> You do not have to wait, and you do not have to be sure. In the Netherlands, you can talk to somebody day and night, free and without giving your name: call <a href="tel:113">113</a> or <a href="tel:08000113">0800-0113</a>, or chat on <a href="https://www.113.nl/">113.nl</a>. For other countries, see <a href="https://findahelpline.com/">findahelpline.com</a>. In an emergency, call 112.</p>`;

let library: Promise<Library> | null = null;
let texts: Promise<void> | null = null;
/** The names come first; the texts, which are larger, follow. Both are loaded once for each page. */
function load(base: string): { names: Promise<Library>; all: Promise<void> } {
  const get = async <T>(file: string): Promise<T> => {
    const r = await fetch(`${base}search/${file}.json`);
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    return (await r.json()) as T;
  };
  library ??= get<Item[]>('names').then((items) => new Library(items));
  texts ??= Promise.all([library, get<Text[]>('texts')]).then(([l, t]) => l.addTexts(t));
  // After a lost connection, the next try starts again
  library.catch(() => (library = null));
  texts.catch(() => (texts = null));
  return { names: library, all: texts };
}

class SearchBox extends HTMLElement {
  private lib: Library | null = null;
  private found: Found = { hits: [], asked: [] };
  private only: Kind | '' = '';
  private shown = 0;
  private timer = 0;
  private built = false;

  private get page(): boolean {
    return this.getAttribute('mode') === 'page';
  }
  private get base(): string {
    return this.getAttribute('base') ?? '/';
  }
  private $<T extends HTMLElement>(sel: string): T {
    return this.querySelector<T>(sel)!;
  }
  private get input(): HTMLInputElement {
    return this.$<HTMLInputElement>('input');
  }

  connectedCallback(): void {
    if (this.built) return;
    this.built = true;
    this.shown = this.step;
    const examples = [...EXAMPLES].sort(() => Math.random() - 0.5).slice(0, this.page ? 5 : 3);
    this.innerHTML = `
      <form role="search" action="${this.base}search/" method="get">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5.5 5.5" /></svg>
        <input type="search" name="q" aria-label="Search this site" placeholder="${this.page ? 'A word, a name or a question' : 'Word or question'}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="120" />
        ${this.page ? '<button type="submit" class="button">Search</button>' : ''}
      </form>
      <div class="s-help" hidden>${HELP}</div>
      <p class="s-say" role="status"></p>
      <div class="s-kinds" role="group" aria-label="Show only" hidden></div>
      <ol class="s-hits"></ol>
      <p class="s-more" hidden></p>
      <div class="s-start"><p>For example: ${examples.map((e) => `<button type="button" class="s-eg">${esc(e)}</button>`).join(' ')}</p></div>`;
    this.input.addEventListener('input', () => {
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.look(), 90);
    });
    this.$('form').addEventListener('submit', (e) => {
      if (!this.page) return;
      e.preventDefault();
      clearTimeout(this.timer);
      this.look();
      this.input.blur();
    });
    this.$('.s-start').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('.s-eg');
      if (!b) return;
      this.input.value = b.textContent ?? '';
      this.input.focus();
      this.look();
    });
    this.$('.s-kinds').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b) return;
      this.only = (b.dataset.kind ?? '') as Kind | '';
      this.shown = this.step;
      this.show();
      this.$(`.s-kinds [data-kind="${this.only}"]`).focus();
    });
    this.$('.s-more').addEventListener('click', (e) => {
      if (!(e.target as HTMLElement).closest('button')) return;
      const n = this.shown;
      this.shown += 15;
      this.show();
      this.querySelectorAll<HTMLElement>('.s-hits > li')[n]?.querySelector<HTMLElement>('a')?.focus();
    });
    this.addEventListener('keydown', (e) => this.walk(e));
    if (this.page) {
      this.fromAddress();
      addEventListener('popstate', () => this.fromAddress());
    }
    void this.fetch();
    this.setAttribute('ready', '');
  }

  private get step(): number {
    return this.page ? 12 : 6;
  }

  private async fetch(): Promise<void> {
    try {
      const { names, all } = load(this.base);
      this.lib = await names;
      this.look();
      await all;
      this.setAttribute('full', '');
      this.look();
    } catch {
      this.$('.s-say').innerHTML = `The list of pages could not be loaded. Are you offline? <button type="button" class="s-eg s-again">Try again</button>`;
      this.$('.s-again').addEventListener('click', () => {
        this.$('.s-say').textContent = '';
        void this.fetch();
      });
    }
  }

  private fromAddress(): void {
    this.input.value = new URLSearchParams(location.search).get('q') ?? '';
    this.look();
  }

  /** Put the cursor into the box; what was typed before is selected, so that you can type over it */
  open(): void {
    this.input.focus();
    this.input.select();
  }

  private look(): void {
    const q = this.input.value.trim();
    this.$('.s-help').hidden = !needsHelp(q);
    if (this.page) {
      const address = new URL(location.href);
      if (q) address.searchParams.set('q', q);
      else address.searchParams.delete('q');
      if (address.href !== location.href) history.replaceState(null, '', address);
    }
    if (!this.lib) return;
    this.found = q ? this.lib.find(q) : { hits: [], asked: [] };
    this.only = '';
    this.shown = this.step;
    this.show();
  }

  private show(): void {
    const q = this.input.value.trim();
    const { hits, instead } = this.found;
    const mine = this.only ? hits.filter((h) => h.item.kind === this.only) : hits;
    this.$('.s-start').hidden = !!q;
    this.toggleAttribute('asked', !!q);

    const say = this.$('.s-say');
    const count = mine.length === 1 ? '1 result' : `${mine.length} results`;
    say.textContent = !q ? '' : hits.length ? (instead ? `No page has “${q}”. ${count} for “${instead}”:` : count) : `Nothing found for “${q}”. Try another word for the same thing.`;

    const kinds = this.$('.s-kinds');
    const there = (Object.keys(KINDS) as Kind[]).map((k) => [k, hits.filter((h) => h.item.kind === k).length] as const).filter(([, n]) => n);
    kinds.hidden = !this.page || there.length < 2;
    if (!kinds.hidden)
      kinds.innerHTML = [['', hits.length] as const, ...there]
        .map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === this.only}">${k ? KINDS[k].many : 'All'} <span>${n}</span></button>`)
        .join('');

    this.$('.s-hits').innerHTML = mine
      .slice(0, this.shown)
      .map((h, i) => this.hit(h, i))
      .join('');
    const more = this.$('.s-more');
    const left = mine.length - this.shown;
    more.hidden = left <= 0;
    if (left > 0) more.innerHTML = this.page ? `<button type="button" class="button secondary">Show more</button>` : `<a href="${this.base}search/?q=${encodeURIComponent(q)}">All ${mine.length} results</a>`;
  }

  private mark(text: string): string {
    return marked(text, this.found.asked)
      .map((b) => (b.on ? `<mark>${esc(b.text)}</mark>` : esc(b.text)))
      .join('');
  }

  private hit({ item, answer, places }: Hit, i: number): string {
    const href = `${this.base}${item.href}`;
    const { kind } = item;
    const label = kind === 'lesson' ? `Lesson ${item.at}` : KINDS[kind].name;
    const from = item.at && kind !== 'lesson' ? ` <span>· lesson ${item.at}</span>` : '';
    // A lesson shows where in it the answer stands; other things show what they are
    const spots = kind === 'lesson' ? places.filter((p) => p.hash).slice(0, this.page ? 3 : 2) : [];
    const first = kind === 'lesson' && places[0] ? places[0].line : '';
    let text = answer ?? item.about;
    if (kind === 'lesson' && first) text = first;
    // When none of the words stands in the description, the sentence that has them says more
    else if (kind !== 'question' && places[0] && !marked(`${item.title} ${item.about}`, this.found.asked).some((b) => b.on)) text = places[0].line;
    const long = i === 0 && (kind === 'question' || kind === 'word');
    return `<li class="${long ? 'long' : ''}">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${ICONS[kind]}</svg>
      <div>
        <a class="s-t" href="${href}">${this.mark(item.title)}</a>
        <span class="s-k">${label}${from}</span>
        ${text ? `<p>${this.mark(text)}</p>` : ''}
        ${spots.length ? `<ul class="s-in" aria-label="In this lesson">${spots.map((p) => `<li><a href="${href}#${p.hash}">${esc(p.title)}</a></li>`).join('')}</ul>` : ''}
      </div>
    </li>`;
  }

  /** The arrow keys go from the box to the results and back. */
  private walk(e: KeyboardEvent): void {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.ctrlKey || e.metaKey) return;
    const stops = [this.input, ...this.querySelectorAll<HTMLElement>('.s-t, .s-more:not([hidden]) :is(a, button)')];
    const now = document.activeElement as HTMLElement;
    let at = stops.indexOf(now as HTMLInputElement);
    if (at < 0) {
      const li = now.closest('.s-hits > li');
      if (!li) return;
      at = stops.indexOf(li.querySelector<HTMLElement>('.s-t') as HTMLInputElement);
    }
    const to = stops[at + (e.key === 'ArrowDown' ? 1 : -1)];
    if (!to) return;
    e.preventDefault();
    to.focus();
  }
}

if (!customElements.get('nc-search')) customElements.define('nc-search', SearchBox);
export type { SearchBox };
