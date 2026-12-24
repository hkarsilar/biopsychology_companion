import { SimElement } from '../shared/sim-element';
import { head, seg } from '../shared/kit';
import { above, answer, bits, CARDS, inWords, LEVELS, make, mistakes, reason, RULES, sum, where, WIDTH, type Exercise, type Level } from './model';

/**
 * <nc-row-by-row>: draw a cellular automaton by hand, turn a rule number into its eight cards, or find the rule
 * behind a picture. Every mistake is explained.
 *
 * Attributes: preset or level (rows | number | back), rule, seed, present, lab-href.
 */
export class RowByRowElement extends SimElement {
  private level: Level = 'rows';
  private ex!: Exercise;
  /** The row that is being drawn (1 is the first one below the given row) */
  private now = 1;
  private mine: number[] = [];
  /** Answers on the cards: 0, 1 or not yet */
  private cards: (number | null)[] = [];
  private wrong: number[] = [];
  private clean = 0;
  private tried = false;
  private done = false;
  private solved = 0;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {}

  protected build(): void {
    this.html(`
      <style>
        .work { display: grid; gap: 1rem 1.6rem; margin-top: 0.9rem; }
        @container (min-width: 780px) { .work { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; } }
        .todo { margin: 0.9rem 0 0; font-size: 1.05em; }
        /* Paper stays paper, also at night */
        .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.55rem; }
        @container (min-width: 780px) { .one { grid-template-columns: 1fr; } .one .cards { grid-template-columns: repeat(8, 1fr); } }
        .cards h3, .paper h3 { grid-column: 1 / -1; margin: 0; font: 700 1em var(--font-display); }
        .card { display: grid; justify-items: center; gap: 0.3rem; padding: 0.55rem 0.2rem 0.45rem; border-radius: 6px; background: #efe9d8; color: #1b2233; }
        .card .three { display: flex; }
        .sq { display: block; width: 1.35rem; height: 1.35rem; margin-right: -1px; border: 1px solid #8f8872; background: #fffdf5; }
        .sq.on { background: #1b2233; }
        .card button { width: 2.6rem; height: 2.6rem; min-width: 0; min-height: 0; padding: 0; border-radius: 4px; border: 3px solid #6b46d9; background: #fffdf5; color: #1b2233; font-weight: 700; }
        .card button.on { background: #1b2233; }
        .card button.none { border-style: dashed; }
        .card .worth { font-family: var(--font-mono); font-size: 0.8em; color: #4f4a3a; }
        .card.good { box-shadow: 0 0 0 3px var(--good); }
        .paper { display: grid; gap: 0.5rem; }
        .rows { display: grid; width: 100%; max-width: 30rem; padding: 0.7rem 0.7rem 0.8rem 0.4rem; border-radius: 6px; background: #efe9d8; color: #1b2233; }
        .r { display: grid; grid-template-columns: 1.3rem repeat(${WIDTH}, 1fr); align-items: stretch; }
        .r .n { font-family: var(--font-mono); font-size: 0.78em; color: #4f4a3a; align-self: center; text-align: center; }
        .c { aspect-ratio: 1; min-width: 0; min-height: 0; padding: 0; border-radius: 0; border: 1px solid #8f8872; margin: 0 -1px -1px 0; background: #fffdf5; }
        .c.on { background: #1b2233; }
        .c.empty { background: #f5f0e2; border-color: #cfc7af; }
        .c.up { box-shadow: inset 0 0 0 3px #8a63f0; z-index: 1; position: relative; }
        .c.see { box-shadow: inset 0 0 0 3px #d0302a; z-index: 2; position: relative; }
        .c.on.see { box-shadow: inset 0 0 0 3px #ff8a80; }
        button.c { position: relative; }
        button.c:hover { border-color: #8f8872; }
        button.c:focus-visible { z-index: 3; outline: 3px solid #b35c00; outline-offset: -1px; }
        button.c.bad::after { content: ''; position: absolute; inset: 15%; border: 3px solid #d0302a; border-radius: 50%; }
        button.c.on.bad::after { border-color: #ff8a80; }
        .r.active { outline: 3px solid #6b46d9; outline-offset: 1px; position: relative; z-index: 1; }
        .side > .row { margin: 0.9rem 0 0.8rem; }
        .say { min-height: 3.2em; margin: 0; padding: 0.6rem 0.8rem; border-left: 4px solid var(--accent); border-radius: var(--radius-s); background: var(--surface-2); }
        .say.bad { border-left-color: var(--bad); }
        .say.good { border-left-color: var(--good); }
        .say ul { margin: 0.2rem 0 0; padding-left: 1.2rem; }
        .score { margin: 0.5rem 0 0; color: var(--text-muted); font-size: 0.92em; }
      </style>
      <div class="sim" part="sim">
        ${head('Row by row', 'Squared paper, a rule and a pencil', '<div class="transport"><button class="next primary" type="button">New exercise</button></div>')}
        ${seg('level', 'Kind of exercise', Object.entries(LEVELS) as [string, string][])}
        <p class="todo"></p>
        <div class="work">
          <div class="paper"><h3 class="p-t"></h3><div class="rows"></div><p class="note" style="margin: 0">Black means on, white means off.</p></div>
          <div class="side">
            <div class="cards" role="group" aria-label="The eight cards of the rule"></div>
            <div class="row"><button class="check primary" type="button">Check</button><button class="help" type="button">Do it for me</button><button class="draw" type="button" hidden>Now draw this rule</button><button class="link" type="button">Copy link</button></div>
            <div class="say" role="status"></div>
            <p class="score"></p>
          </div>
        </div>
      </div>`);
    this.wire();
    const level = this.getAttribute('level') ?? this.getAttribute('preset') ?? 'rows';
    this.level = level in LEVELS ? (level as Level) : 'rows';
    const rule = this.numAttr('rule', 0, 255, -1);
    this.fresh(this.numAttr('seed', 1, 99999, 0) || undefined, RULES.includes(rule) ? rule : undefined);
  }

  applyPreset(name: string): void {
    if (!(name in LEVELS)) return;
    this.level = name as Level;
    this.fresh();
  }

  protected tick(): void {}
  protected render(): void {}
  stepOnce(): void {}
  reset(): void {
    this.fresh();
  }

  private fresh(seed = 1 + Math.floor(Math.random() * 99998), rule?: number) {
    const last = this.ex?.rule;
    this.ex = make(this.level, seed, rule);
    // The same rule twice in a row looks as if nothing had happened
    if (rule === undefined && this.ex.rule === last && this.ex.level === this.level) this.ex = make(this.level, (seed % 99998) + 1);
    this.now = 1;
    this.mine = Array(WIDTH).fill(0) as number[];
    this.cards = CARDS.map(() => null);
    this.wrong = [];
    this.clean = 0;
    this.tried = false;
    this.done = false;
    this.setRadio('level', this.level);
    this.say('');
    this.show();
  }

  // ---------- Controls ----------

  private wire() {
    this.on('.next', 'click', () => this.fresh());
    this.onRadio('level', (v) => {
      this.level = v as Level;
      this.fresh();
    });
    this.on('.check', 'click', () => this.check());
    this.on('.help', 'click', () => this.solve());
    this.on('.draw', 'click', () => {
      this.level = 'rows';
      this.fresh(undefined, this.ex.rule);
      this.focusCell((WIDTH - 1) / 2);
    });
    this.on('.link', 'click', () => void this.copyLinkWith({ level: this.level, rule: this.level === 'rows' ? this.ex.rule : null, seed: String(this.ex.seed) }));
    const rows = this.$('.rows');
    rows.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button.c');
      if (!b) return;
      const i = Number(b.dataset.i);
      this.mine[i] = 1 - this.mine[i];
      this.wrong = this.wrong.filter((w) => w !== i);
      this.syncCell(i);
    });
    rows.addEventListener('keydown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button.c');
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!b || !step) return;
      e.preventDefault();
      this.focusCell(Math.max(0, Math.min(WIDTH - 1, Number(b.dataset.i) + step)));
    });
    // The three cells above the one that you are looking at
    const look = (e: Event) => this.lookUp((e.target as HTMLElement).closest<HTMLButtonElement>('button.c'));
    rows.addEventListener('focusin', look);
    rows.addEventListener('pointerover', look);
    rows.addEventListener('pointerleave', () => this.lookUp(null));
    this.$('.cards').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b) return;
      const k = Number(b.dataset.k);
      this.cards[k] = this.cards[k] === null ? 1 : 1 - this.cards[k]!;
      this.syncCard(k);
    });
  }

  private focusCell(i: number) {
    const all = [...this.root.querySelectorAll<HTMLButtonElement>('button.c')];
    all.forEach((b, k) => (b.tabIndex = k === i ? 0 : -1));
    all[i]?.focus();
  }
  private lookUp(b: HTMLButtonElement | null) {
    this.root.querySelectorAll('.c.up').forEach((c) => c.classList.remove('up'));
    if (!b) return;
    const i = Number(b.dataset.i);
    for (const k of [i - 1, i, i + 1]) this.root.querySelector(`.r[data-t="${this.now - 1}"] [data-i="${k}"]`)?.classList.add('up');
  }

  // ---------- Checking ----------

  private check() {
    if (this.done) return;
    if (this.level === 'rows') this.checkRow();
    else this.checkCards();
  }

  private checkRow() {
    const { rows, rule } = this.ex;
    this.wrong = mistakes(this.mine, rows[this.now]);
    if (this.wrong.length) {
      this.tried = true;
      const first = this.wrong.slice(0, 2);
      this.say(
        `${this.wrong.length === 1 ? 'One cell is' : `${this.wrong.length} cells are`} not right yet.<ul>${first.map((i) => `<li>Cell ${i + 1}: ${reason(rows[this.now - 1], i, rule).replace(/^A/, 'a')}</li>`).join('')}</ul>`,
        'bad',
      );
      for (let i = 0; i < WIDTH; i++) this.syncCell(i);
      return;
    }
    if (!this.tried) this.clean++;
    this.advance(this.tried ? 'Now it is right.' : 'Right.');
  }

  private advance(word: string) {
    const last = this.now === this.ex.rows.length - 1;
    this.tried = false;
    this.mine = Array(WIDTH).fill(0) as number[];
    this.wrong = [];
    if (last) {
      this.done = true;
      this.now++;
      this.finish(`${word} The picture is finished. ${this.clean === this.ex.rows.length - 1 ? 'You made no mistake at all.' : `${this.clean} of ${this.ex.rows.length - 1} rows were right the first time.`}`, this.clean > 0);
      return;
    }
    this.now++;
    this.say(`${word} On to row ${this.now}: now the row that you have just drawn is the one above.`, 'good');
    this.show();
    this.focusCell(0);
  }

  private checkCards() {
    const { rule, rows } = this.ex;
    const open = this.cards.filter((c) => c === null).length;
    if (open) {
      this.say(`Give every card an answer first. ${open === 1 ? 'One is' : `${open} are`} still open.`, 'bad');
      return;
    }
    const wrong = CARDS.filter((c, k) => this.cards[k] !== answer(rule, c));
    this.show(true);
    if (wrong.length) {
      this.tried = true;
      const c = wrong[0];
      if (this.level === 'number') {
        const total = CARDS.reduce((s, x, k) => s + (this.cards[k] ? 1 << x : 0), 0);
        this.say(`Your black cards are worth ${total} together, and you need ${rule}. Begin with 128: does it fit into ${rule}? If so, the first card is black, and you go on with what is left.`, 'bad');
      } else {
        const w = where(rows, c)!;
        this.say(`${wrong.length === 1 ? 'One card is' : `${wrong.length} cards are`} not right yet. Look at row ${w.row}, cell ${w.cell + 1}, marked in the picture: above it stand ${inWords(c)}.`, 'bad');
        for (const i of [w.cell - 1, w.cell, w.cell + 1]) this.root.querySelector(`.r[data-t="${w.row - 1}"] [data-i="${i}"]`)?.classList.add('see');
        this.root.querySelector(`.r[data-t="${w.row}"] [data-i="${w.cell}"]`)?.classList.add('see');
      }
      return;
    }
    this.done = true;
    this.finish(this.level === 'number' ? `Right: ${sum(rule)}.` : `Right. The black cards are worth ${sum(rule)}, so this is rule ${rule}.`, !this.tried);
  }

  private solve() {
    if (this.done) return;
    const { rows, rule } = this.ex;
    if (this.level === 'rows') {
      this.mine = [...rows[this.now]];
      this.tried = true;
      this.advance('Row done.');
      return;
    }
    this.cards = CARDS.map((c) => answer(rule, c));
    this.done = true;
    this.finish(`The black cards are worth ${sum(rule)}${this.level === 'back' ? `, so this is rule ${rule}` : ''}.`, false);
  }

  private finish(text: string, counts: boolean) {
    if (counts) this.solved++;
    this.show(true);
    this.say(text, 'good');
    this.$('.next').focus({ preventScroll: true });
  }

  private say(html: string, mood: '' | 'good' | 'bad' = '') {
    const s = this.$('.say');
    s.className = `say ${mood}`;
    s.innerHTML = html || (this.level === 'rows' ? 'For each cell, look at the three cells above it: left, middle, right. Then find the card with the same three.' : this.level === 'number' ? 'The cards are worth 128, 64, 32, 16, 8, 4, 2 and 1. The number of a rule is the sum of its black cards.' : 'Look for each of the eight threes somewhere in the picture. What stands below the middle cell?');
  }

  // ---------- Drawing ----------

  private show(marks = false) {
    const { level, ex, now, done } = this;
    const { rule, rows } = ex;
    this.text('.todo', level === 'rows' ? `Rule ${rule}. Draw rows 1 to ${rows.length - 1}. Beside the paper, everything is white.` : level === 'number' ? `Rule ${rule}. Which cards are black below?` : 'Somebody has drawn this picture. Which rule did they use?');
    this.$('.paper').hidden = level === 'number';
    this.$('.work').classList.toggle('one', level === 'number');
    this.$('.p-t').textContent = level === 'rows' ? 'Your paper' : 'The picture';
    const row = (cells: number[], t: number) =>
      `<div class="r" data-t="${t}" role="img" aria-label="${this.rowInWords(cells, t)}"><span class="n">${t}</span>${cells.map((c, i) => `<i class="c${c ? ' on' : ''}" data-i="${i}"></i>`).join('')}</div>`;
    this.$('.rows').innerHTML = rows
      .map((cells, t) => {
        if (level === 'back' || t < now) return row(cells, t);
        if (t === now && !done)
          return `<div class="r active" data-t="${t}" role="group" aria-label="Row ${t}, your turn"><span class="n" aria-hidden="true">${t}</span>${cells.map((_, i) => `<button type="button" class="c" data-i="${i}" tabindex="${i ? -1 : 0}"></button>`).join('')}</div>`;
        return `<div class="r" data-t="${t}" aria-hidden="true"><span class="n">${t}</span>${cells.map((_, i) => `<i class="c empty" data-i="${i}"></i>`).join('')}</div>`;
      })
      .join('');
    if (level === 'rows' && !done) for (let i = 0; i < WIDTH; i++) this.syncCell(i);

    const open = level !== 'rows';
    this.$('.cards').innerHTML = `<h3>${level === 'rows' ? `The cards of rule ${rule}` : 'Your cards'}</h3>${CARDS.map((c, k) => {
      const [l, m, r] = bits(c);
      const mark = marks && open && done ? 'good' : '';
      const three = `<span class="three" ${open ? 'aria-hidden="true"' : ''}>${[l, m, r].map((x) => `<i class="sq${x ? ' on' : ''}"></i>`).join('')}</span>`;
      const below = open && !done ? `<button type="button" data-k="${k}"></button>` : `<i class="sq${answer(rule, c) ? ' on' : ''}"></i>`;
      const label = open && !done ? '' : `role="img" aria-label="${inWords(c)}: ${answer(rule, c) ? 'black' : 'white'}"`;
      return `<div class="card ${mark}" ${label}>${three}${below}${level === 'number' || done ? `<span class="worth">${1 << c}</span>` : ''}</div>`;
    }).join('')}`;
    if (open && !done) CARDS.forEach((_, k) => this.syncCard(k));

    this.$('.check').hidden = done;
    this.$('.help').hidden = done;
    this.$('.check').textContent = level === 'rows' ? `Check row ${Math.min(now, rows.length - 1)}` : 'Check';
    this.$('.help').textContent = level === 'rows' ? 'Do this row for me' : 'Show the answer';
    this.$('.draw').hidden = !(done && level !== 'rows');
    this.text('.score', this.solved ? `Exercises solved: ${this.solved}.` : '');
  }

  private rowInWords(cells: number[], t: number): string {
    const on = cells.flatMap((c, i) => (c ? [i + 1] : []));
    return `Row ${t}: ${on.length ? `black ${on.length === 1 ? 'cell' : 'cells'} ${on.join(', ')}` : 'all white'}`;
  }

  private syncCell(i: number) {
    const b = this.root.querySelector<HTMLButtonElement>(`button.c[data-i="${i}"]`);
    if (!b) return;
    const before = this.ex.rows[this.now - 1];
    b.className = `c${this.mine[i] ? ' on' : ''}${this.wrong.includes(i) ? ' bad' : ''}`;
    b.setAttribute('aria-pressed', String(!!this.mine[i]));
    b.setAttribute('aria-label', `Cell ${i + 1} black${this.wrong.includes(i) ? ', not right yet' : ''}. Above: ${inWords(above(before, i))}`);
  }

  private syncCard(k: number) {
    const b = this.root.querySelector<HTMLButtonElement>(`.cards button[data-k="${k}"]`)!;
    const v = this.cards[k];
    b.className = v === null ? 'none' : v ? 'on' : '';
    b.textContent = v === null ? '?' : '';
    b.setAttribute('aria-label', `Below ${inWords(CARDS[k])}: ${v === null ? 'no answer yet' : v ? 'black' : 'white'}`);
  }
}

if (!customElements.get('nc-row-by-row')) customElements.define('nc-row-by-row', RowByRowElement);
