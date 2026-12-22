import { esc, PracticeElement } from './base';
import { BrainShot } from './brain-shot';
import { blank, CARD, CARDS, type Card } from './cards';
import { coming, count, future, grade, pile, putBack, sitting, type Pile } from './leitner';
import { dayOf, load, update, type CardState } from './store';

/**
 * <nc-flashcards course="{…}">: spaced practice with five boxes.
 * Address: ?lesson=2.3, ?chapter=2 or ?exam=midterm choose the cards.
 */

type Side = 'word' | 'meaning' | 'mixed';
const COLORS = ['var(--bad)', 'var(--excite)', 'var(--warn)', 'var(--ion-k)', 'var(--good)'];
const waits = ['again today', 'after 1 day', 'after 3 days', 'after a week', 'after 3 weeks'];
const cards = (n: number) => `${n} ${n === 1 ? 'card' : 'cards'}`;

export class FlashcardsElement extends PracticeElement {
  private words = true;
  private pictures = true;
  private side: Side = 'word';
  private fresh = 10;
  private queue: string[] = [];
  private total = 0;
  private done = 0;
  private card: Card | null = null;
  private front: 'word' | 'meaning' = 'word';
  private open = false;
  private missed = new Map<string, number>();
  private known = new Set<string>();
  private back: { id: string; state?: CardState; queue: string[]; done: number; missed: [string, number][]; known: string[] } | null = null;
  private drawing = 0;

  protected extraCss(): string {
    return /* css */ `
      :host { scroll-margin-top: 4.5rem; }
      .table { max-width: 44rem; margin-inline: auto; }
      .card { position: relative; perspective: 1400px; cursor: pointer; border-radius: var(--radius-l); }
      .turn { display: grid; transform-style: preserve-3d; transition: transform 0.45s cubic-bezier(0.3, 0.8, 0.3, 1); }
      .open .turn { transform: rotateY(180deg); }
      .still .turn { transition: none; }
      .face { grid-area: 1 / 1; min-height: 19rem; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 0.6rem; padding: 1.4rem 1.3rem 1.6rem; border-radius: var(--radius-l); border: 1px solid var(--border-strong); background: var(--surface-2); backface-visibility: hidden; -webkit-backface-visibility: hidden; }
      .face.b { transform: rotateY(180deg); background: var(--surface-3); }
      .big { font-family: var(--font-display); font-weight: 700; font-size: clamp(1.5rem, 5cqi, 2.3rem); line-height: 1.15; overflow-wrap: anywhere; }
      .mean { font-size: 1.12em; line-height: 1.5; max-width: 34rem; }
      .task { color: var(--text-muted); font-size: 0.92em; margin: 0; }
      .roots { color: var(--text-muted); font-size: 0.9em; margin: 0; }
      .face p { margin: 0; }
      .face canvas { width: 100%; height: min(17rem, 60vw); border: 0; background: transparent; }
      .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem; margin: 1rem 0 0.4rem; min-height: 2.9rem; }
      .acts button { min-width: 9.5rem; font-size: 1.05em; padding: 0.5rem 1.2rem; }
      .acts .no { border-color: var(--bad); }
      .acts .yes { border-color: var(--good); }
      .shelf { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; margin: 1rem 0 0; padding: 0; list-style: none; }
      .shelf li { position: relative; text-align: center; font-size: 0.82em; line-height: 1.25; color: var(--text-muted); }
      .shelf .stack { display: flex; flex-direction: column-reverse; gap: 2px; height: 4.6rem; padding: 0.35rem 0.4rem 0.4rem; border: 2px solid var(--c); border-top: 0; border-radius: 0 0 10px 10px; margin-bottom: 0.35rem; overflow: hidden; }
      .shelf .stack i { height: 5px; border-radius: 2px; background: var(--c); flex: none; }
      .shelf b { display: block; color: var(--text); font-size: 1.15em; }
      .shelf li.bump .stack { animation: bump 0.35s; }
      @keyframes bump { 40% { transform: translateY(4px); } }
      .fly { position: fixed; z-index: 20; border-radius: 10px; border: 2px solid var(--border-strong); background: var(--surface-3); pointer-events: none; }
      .chart { width: 100%; height: auto; display: block; }
      .chart text { font-family: var(--font-mono); font-size: 12px; fill: var(--text-muted); }
      .two { display: grid; gap: 1.2rem; }
      @container (min-width: 760px) { .two { grid-template-columns: 1fr 1fr; } }
      .list { padding-left: 1.2rem; margin: 0 0 1rem; }
      .list li { margin: 0.25rem 0; }
      .keys { text-align: center; }
      @container (max-width: 420px) { .shelf li small { font-size: 0.86em; } .acts button { min-width: 8rem; flex: 1; } }
    `;
  }

  protected build(): void {
    this.add(`
      <div class="home">
        <section class="panel" aria-labelledby="pick-h">
          <h2 id="pick-h">What do you want to remember?</h2>
          ${this.chooser()}
          <div class="opts">
            <fieldset><legend>Cards</legend><div class="seg">
              <label><input type="checkbox" class="o-words" checked />Words</label>
              <label><input type="checkbox" class="o-pics" checked />Pictures of the brain</label>
            </div></fieldset>
            <fieldset><legend>Show me first</legend><div class="seg">
              <label><input type="radio" name="side" value="word" checked />The word or picture</label>
              <label><input type="radio" name="side" value="meaning" />The meaning</label>
              <label><input type="radio" name="side" value="mixed" />Mixed</label>
            </div></fieldset>
            <fieldset><legend>New cards each time</legend><div class="seg">
              ${[5, 10, 20].map((n) => `<label><input type="radio" name="fresh" value="${n}" ${n === 10 ? 'checked' : ''} />${n}</label>`).join('')}
            </div></fieldset>
          </div>
          <div class="go"><button type="button" class="primary start">Start</button><span class="ready" role="status"></span></div>
        </section>
        <section class="panel" aria-labelledby="box-h">
          <h2 id="box-h">Your boxes</h2>
          <div class="two">
            <div>
              <p>A card that you know moves one box up, and comes back later. A card that you do not know goes back to box 1. So your time goes to the cards that need it.</p>
              <ol class="shelf home-shelf"></ol>
              <p class="small muted when"></p>
            </div>
            <figure>
              <div class="plot"></div>
              <figcaption class="plot-text"></figcaption>
            </figure>
          </div>
        </section>
        ${this.dataPanel()}
      </div>
      <section class="panel sit" hidden aria-label="Practice">
        <div class="table">
          <div class="top"><span class="where small muted"></span><span class="row"><button type="button" class="undo" disabled>Undo</button><button type="button" class="stop">Stop for now</button></span></div>
          <div class="bar" aria-hidden="true"><i></i></div>
          <div class="card" tabindex="0" role="group">
            <div class="turn"><div class="face f"></div><div class="face b"></div></div>
          </div>
          <div class="acts">
            <button type="button" class="primary show">Show the answer</button>
            <button type="button" class="no" hidden>Not yet</button>
            <button type="button" class="yes" hidden>I knew it</button>
          </div>
          <p class="keys">Keys: <kbd>Space</kbd> turn the card · <kbd>1</kbd> not yet · <kbd>2</kbd> I knew it · <kbd>U</kbd> undo</p>
          <ol class="shelf sit-shelf"></ol>
        </div>
      </section>
      <section class="panel end" hidden aria-labelledby="end-h">
        <div class="table">
          <h2 id="end-h" tabindex="-1">Done for now</h2>
          <div class="sum"></div>
          <div class="go"><button type="button" class="primary more">Another round</button><button type="button" class="home-again">Back to the boxes</button></div>
        </div>
      </section>`);
    this.wireChooser();
    this.wireData();
    this.listen('.o-words', 'change', () => {
      this.words = this.$<HTMLInputElement>('.o-words').checked;
      this.refresh();
    });
    this.listen('.o-pics', 'change', () => {
      this.pictures = this.$<HTMLInputElement>('.o-pics').checked;
      this.refresh();
    });
    this.all<HTMLInputElement>('input[name="side"]').forEach((r) => r.addEventListener('change', () => (this.side = r.value as Side)));
    this.all<HTMLInputElement>('input[name="fresh"]').forEach((r) =>
      r.addEventListener('change', () => {
        this.fresh = Number(r.value);
        this.refresh();
      }),
    );
    this.listen('.start', 'click', () => this.begin());
    this.listen('.more', 'click', () => this.begin());
    this.listen('.home-again', 'click', () => this.show('home'));
    this.listen('.stop', 'click', () => (this.known.size + this.missed.size ? this.finish() : this.show('home')));
    this.listen('.show', 'click', () => this.turn());
    this.listen('.card', 'click', (e) => {
      if (!(e.target as HTMLElement).closest('a')) this.turn();
    });
    this.listen('.no', 'click', () => this.mark(false));
    this.listen('.yes', 'click', () => this.mark(true));
    this.listen('.undo', 'click', () => this.undo());
    this.$('.sit').addEventListener('keydown', (e) => this.key(e as KeyboardEvent));
    new ResizeObserver(() => this.picture()).observe(this.$('.card'));
    new MutationObserver(() => this.picture()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  private key(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.composedPath()[0] as HTMLElement).tagName;
    if ((e.key === ' ' || e.key === 'Enter') && tag !== 'BUTTON' && tag !== 'A') {
      e.preventDefault();
      this.turn();
    } else if (e.key === '1' && this.open) this.mark(false);
    else if (e.key === '2' && this.open) this.mark(true);
    else if (e.key.toLowerCase() === 'u') this.undo();
  }

  // ---------- The start page ----------

  private deck(lessons: Set<string> = this.chosen): Card[] {
    return CARDS.filter((c) => (c.part ? this.pictures : this.words) && c.lessons.some((l) => lessons.has(l)));
  }
  private piles(): Pile {
    return pile(this.deck().map((c) => c.id), load().cards, dayOf());
  }

  protected refresh(): void {
    const state = load().cards;
    const today = dayOf();
    this.showChooser((lessons) => {
      const ids = this.deck(new Set(lessons)).map((c) => c.id);
      const n = count(ids, state);
      const due = ids.filter((id) => state[id] && state[id].due <= today).length;
      return { parts: n.slice(1).map((k, i) => [k / Math.max(1, ids.length), COLORS[i]] as [number, string]), text: `${cards(ids.length)}${due ? `, ${due} due` : n[0] === ids.length ? '' : ', none due'}` };
    });
    const deck = this.deck();
    const p = pile(deck.map((c) => c.id), state, today);
    const now = sitting(p, this.fresh);
    const start = this.$<HTMLButtonElement>('.start');
    start.disabled = !now.length;
    const fresh = Math.min(this.fresh, p.fresh.length);
    this.$('.ready').textContent = !deck.length
      ? 'Choose at least one lesson, and words or pictures.'
      : now.length
        ? `${cards(p.due.length)} to repeat today, and ${fresh} new. Your choice has ${cards(deck.length)}.`
        : 'Nothing is due today, and you have started all these cards. Come back tomorrow, or choose more lessons.';
    this.shelf('.home-shelf', deck.map((c) => c.id), state);
    this.plot(deck.map((c) => state[c.id]).filter(Boolean), today);
  }

  private shelf(sel: string, ids: string[], state: Record<string, CardState>): void {
    const n = count(ids, state).slice(1);
    const most = Math.max(8, ...n);
    this.$(sel).innerHTML = n
      .map((k, i) => {
        const lines = k ? Math.max(1, Math.round((k / most) * 8)) : 0;
        return `<li style="--c:${COLORS[i]}"><span class="stack" aria-hidden="true">${'<i></i>'.repeat(lines)}</span><b>${k}</b>Box ${i + 1}<br /><small>${waits[i]}</small></li>`;
      })
      .join('');
  }

  private plot(states: CardState[], today: number): void {
    const box = this.$('.plot');
    const text = this.$('.plot-text');
    const when = this.$('.when');
    if (!states.length) {
      box.innerHTML = '';
      when.textContent = 'Your boxes are still empty. Start with a few cards.';
      text.textContent = 'When you have practised some cards, a graph here shows how long they will probably stay in your head.';
      return;
    }
    const days = 30;
    const { stop, keep } = future(states, today, days);
    const [w, h, l, r, t, b] = [520, 230, 34, 10, 14, 34];
    const top = states.length;
    const x = (d: number) => l + ((w - l - r) * d) / days;
    const y = (v: number) => t + (h - t - b) * (1 - v / top);
    const line = (v: number[]) => v.map((k, d) => `${d ? 'L' : 'M'}${x(d).toFixed(1)} ${y(k).toFixed(1)}`).join('');
    const ticks = [0, 10, 20, 30];
    box.innerHTML = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Of ${cards(top)}, you would probably still know ${Math.round(keep[days])} after 30 days if you keep to the boxes, and ${Math.round(stop[days])} if you stop now.">
      ${[0, top].map((v) => `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--border)" /><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      ${ticks.map((d) => `<text x="${x(d)}" y="${h - b + 16}" text-anchor="${d === 30 ? 'end' : d ? 'middle' : 'start'}">${d ? `day ${d}` : 'today'}</text>`).join('')}
      <path d="${line(stop)}" fill="none" stroke="var(--bad)" stroke-width="3" stroke-dasharray="7 5" />
      <path d="${line(keep)}" fill="none" stroke="var(--good)" stroke-width="3" />
    </svg>
    <div class="legend"><span><i class="line" style="background:var(--good)"></i>if you keep to the boxes</span><span><i class="line" style="background:var(--bad)"></i>if you stop now (dashed)</span></div>`;
    text.textContent = `How many of the ${cards(top)} that you have started will still be in your head? Keep to the boxes: about ${Math.round(keep[days])} after 30 days. Stop now: about ${Math.round(stop[days])}. This is a simple model of forgetting, not a measurement of you.`;
    const next = coming(states, today, 8);
    when.textContent = `To repeat: ${next[0]} today, ${next[1]} tomorrow, and ${next.slice(2).reduce((s, n) => s + n, 0)} more in the week after.`;
  }

  // ---------- A sitting ----------

  private show(view: 'home' | 'sit' | 'end'): void {
    for (const v of ['home', 'sit', 'end']) this.$(`.${v}`).hidden = v !== view;
    if (view === 'home') this.refresh();
    const r = this.getBoundingClientRect();
    // On a phone, the title of the page would push the card off the screen
    if (r.top < 0 || (view === 'sit' && r.top + 620 > innerHeight)) this.scrollIntoView({ block: 'start', behavior: this.still ? 'auto' : 'smooth' });
  }

  private begin(): void {
    this.queue = sitting(this.piles(), this.fresh);
    if (!this.queue.length) return this.show('home');
    this.total = this.queue.length;
    this.done = 0;
    this.missed.clear();
    this.known.clear();
    this.back = null;
    this.$('.sit').classList.toggle('still', this.still);
    this.show('sit');
    this.next();
  }

  private next(): void {
    const id = this.queue.shift();
    if (!id) return this.finish();
    this.card = CARD.get(id)!;
    this.front = this.side === 'mixed' ? (Math.random() < 0.5 ? 'word' : 'meaning') : this.side;
    this.deal();
  }

  private deal(): void {
    const c = this.card!;
    const state = load().cards;
    this.open = false;
    const card = this.$('.card');
    // The new card must not show its back while it turns around
    const turn = this.$('.turn');
    turn.style.transition = 'none';
    card.classList.remove('open');
    void turn.offsetWidth;
    turn.style.transition = '';
    this.$('.f').innerHTML = this.frontOf(c);
    this.$('.b').innerHTML = this.backOf(c);
    this.sides();
    const lesson = this.lesson(c.lesson);
    this.$('.where').textContent = `${this.missed.has(c.id) ? 'Once more' : state[c.id] ? `From box ${state[c.id].box}` : 'New card'} · lesson ${c.lesson}${lesson ? `, ${lesson.title}` : ''}`;
    this.$('.sit .bar i').style.width = `${(100 * this.done) / this.total}%`;
    card.setAttribute('aria-label', `Card ${this.done + 1} of ${this.total}`);
    this.$<HTMLButtonElement>('.undo').disabled = !this.back;
    this.shelf('.sit-shelf', this.deck().map((x) => x.id), state);
    this.picture();
    card.focus({ preventScroll: true });
    this.say(`Card ${this.done + 1} of ${this.total}. ${this.$('.f').textContent}`);
  }

  private sides(): void {
    this.$('.card').classList.toggle('open', this.open);
    this.$('.f').setAttribute('aria-hidden', String(this.open));
    this.$('.b').setAttribute('aria-hidden', String(!this.open));
    this.$('.b').toggleAttribute('inert', !this.open);
    this.$('.show').hidden = this.open;
    this.$('.no').hidden = this.$('.yes').hidden = !this.open;
  }

  private frontOf(c: Card): string {
    if (c.part)
      return this.front === 'word'
        ? `<canvas role="img" aria-label="A picture of the brain with one part in blue. ${esc(c.part.where)}"></canvas><p class="task">What is the blue part called, and what does it do?</p>`
        : `<p class="big">${esc(c.word)}</p><p class="task">Where is it, and what does it do? Picture the place before you turn the card.</p>`;
    return this.front === 'word'
      ? `<p class="big">${esc(c.word)}</p><p class="task">What does it mean? Say it in your own words first.</p>`
      : `<p class="mean">${esc(blank(c.meaning, c.word))}</p><p class="task">Which word is this?</p>`;
  }
  private backOf(c: Card): string {
    const l = this.lesson(c.lesson);
    return `${c.part ? `<canvas role="img" aria-label="${esc(c.part.where)}"></canvas>` : ''}
      <p class="big">${esc(c.word)}</p><p class="mean">${esc(c.meaning)}</p>
      ${c.roots ? `<p class="roots">Word roots: ${esc(c.roots)}</p>` : ''}
      ${l ? `<p class="small"><a href="${l.href}" target="_blank" rel="noopener">Lesson ${l.n}, ${esc(l.title)} (new tab)</a></p>` : ''}`;
  }

  private picture(): void {
    const c = this.card;
    if (!c?.part || this.$('.sit').hidden) return;
    const mine = ++this.drawing;
    void BrainShot.load(c.part.shot).then((shot) => {
      if (mine !== this.drawing || this.card !== c) return;
      const line = getComputedStyle(this).getPropertyValue('--text').trim();
      this.all<HTMLCanvasElement>('.face canvas').forEach((cv) => shot.draw(cv, [{ id: c.part!.id, find: true }], line));
    });
  }

  private turn(): void {
    if (!this.card) return;
    if (this.open) {
      // Look at the front again; the answer has been seen, so the two buttons stay
      this.$('.card').classList.toggle('open');
      return;
    }
    this.open = true;
    this.sides();
    this.$('.card').focus({ preventScroll: true });
    this.say(this.$('.b').textContent!.replace(/\s+/g, ' '));
  }

  private mark(knew: boolean): void {
    const c = this.card;
    if (!c || !this.open) return;
    const before = load().cards[c.id];
    this.back = { id: c.id, state: before, queue: [...this.queue], done: this.done, missed: [...this.missed], known: [...this.known] };
    const after = grade(before, knew, dayOf());
    update((p) => (p.cards[c.id] = after));
    if (knew) {
      this.done++;
      if (!this.missed.has(c.id)) this.known.add(c.id);
    } else {
      this.missed.set(c.id, (this.missed.get(c.id) ?? 0) + 1);
      this.queue = putBack(this.queue, c.id);
    }
    this.fly(after.box);
    this.next();
  }

  private undo(): void {
    const b = this.back;
    if (!b) return;
    this.back = null;
    update((p) => {
      if (b.state) p.cards[b.id] = b.state;
      else delete p.cards[b.id];
    });
    this.queue = b.queue;
    this.done = b.done;
    this.missed = new Map(b.missed);
    this.known = new Set(b.known);
    this.card = CARD.get(b.id)!;
    this.deal();
  }

  /** The card flies into its new box. */
  private fly(box: number): void {
    if (this.still) return;
    const from = this.$('.card').getBoundingClientRect();
    const li = this.all('.sit-shelf li')[box - 1];
    const to = li?.querySelector('.stack')?.getBoundingClientRect();
    if (!to) return;
    const el = document.createElement('div');
    el.className = 'fly';
    Object.assign(el.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, transformOrigin: '0 0' });
    this.root.append(el);
    const end = `translate(${to.left - from.left + to.width * 0.1}px, ${to.top - from.top + 4}px) scale(${(to.width * 0.8) / from.width}, ${10 / from.height})`;
    const a = el.animate([{ transform: 'none', opacity: 0.9 }, { transform: end, opacity: 0.7 }], { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' });
    a.onfinish = () => {
      el.remove();
      const now = this.all('.sit-shelf li')[box - 1];
      now?.classList.add('bump');
      setTimeout(() => now?.classList.remove('bump'), 400);
    };
    a.oncancel = () => el.remove();
  }

  private finish(): void {
    this.card = null;
    this.back = null;
    const seen = this.known.size + this.missed.size;
    const state = load().cards;
    const today = dayOf();
    const tomorrow = this.deck().filter((c) => state[c.id] && state[c.id].due <= today + 1).length;
    const hard = [...this.missed].sort((a, b) => b[1] - a[1]).map(([id]) => CARD.get(id)!);
    this.$('.sum').innerHTML = `
      <p>${cards(seen)} this time. You knew ${this.known.size === seen ? (seen === 1 ? 'it' : 'all of them') : this.known.size} at once${this.missed.size ? `, and ${this.missed.size} needed more tries` : ''}.</p>
      ${hard.length ? `<h3>Worth another look</h3><ul class="list">${hard.map((c) => `<li><strong>${esc(c.word)}</strong>${this.lesson(c.lesson) ? `, <a href="${this.lesson(c.lesson)!.href}">lesson ${c.lesson}</a>` : ''}</li>`).join('')}</ul>` : ''}
      <p>${tomorrow ? `Tomorrow, ${cards(tomorrow)} ${tomorrow === 1 ? 'waits' : 'wait'} for you. A few minutes are enough: short and often works better than long and once.` : 'Nothing waits for you tomorrow. You can start some new cards.'}</p>`;
    this.$<HTMLButtonElement>('.more').disabled = !sitting(this.piles(), this.fresh).length;
    this.show('end');
    this.$('#end-h').focus({ preventScroll: true });
  }
}

if (!customElements.get('nc-flashcards')) customElements.define('nc-flashcards', FlashcardsElement);
