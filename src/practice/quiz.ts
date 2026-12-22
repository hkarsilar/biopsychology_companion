import { codeOf, idOf } from '../sims/shared/brain/regions';
import { esc, PracticeElement } from './base';
import { BrainShot, MARK } from './brain-shot';
import { fits, written } from './numbers';
import { practicePart, type PracticePart } from './parts';
import type { Question, Sum } from './question';
import { answered, kindOf, KINDS, loadBank, nameOf, nameOfCode, others, round, sameOrder, sameSet, shuffle, verdict, type Kind } from './quiz-model';
import { dayOf, load, update } from './store';

/**
 * <nc-quiz course="{…}" counts="{…}">: practice questions with explanations, from the lessons that the student chooses.
 * Address: ?lesson=2.3, ?chapter=2, ?exam=midterm or ?objective=3 choose the questions.
 */

const KIND_NAMES: Record<Kind, string> = { choose: 'Choose', number: 'Calculate', picture: 'Pictures of the brain', words: 'In your own words' };
const OTHER = '#ffab2e';
const questions = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

interface Now {
  q: Question;
  /** Choices in the order on the screen */
  options: string[];
  right: string[];
  picks: string[];
  sum: ReturnType<Sum['make']> | null;
  part: PracticePart | null;
  /** Point at the picture, or choose from sentences */
  inWords: boolean;
  pointed: number;
  done: boolean;
  ok: boolean;
}

export class QuizElement extends PracticeElement {
  private counts: Record<string, number[]> = {};
  private kinds = new Set<Kind>(KINDS);
  private size = 10;
  private queue: Question[] = [];
  private total = 0;
  private now: Now | null = null;
  private results: { q: Question; ok: boolean; sure: boolean | null }[] = [];
  private drawing = 0;

  protected extraCss(): string {
    return /* css */ `
      .ask { display: block; }
      .qt { font-size: 1.28em; line-height: 1.35; margin: 0 0 1rem; text-wrap: pretty; }
      .qt:focus { outline: none; }
      .opts-list { display: grid; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
      .opt { position: relative; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 0.2rem 0.75rem; width: 100%; min-height: 3rem; padding: 0.6rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); cursor: pointer; text-align: left; font-weight: 400; white-space: normal; line-height: 1.4; }
      .opt:hover { border-color: var(--accent); }
      .opt:has(input:checked), .opt.on { border-color: var(--accent); background: var(--accent-soft); }
      .opt:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
      .opt input { width: 1.2rem; height: 1.2rem; accent-color: var(--accent); margin: 0; }
      .opt .mark { font-size: 0.86em; font-weight: 700; }
      .opt .n { display: inline-grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: 50%; border: 2px dashed var(--border-strong); font-family: var(--font-mono); font-weight: 600; }
      .opt.on .n { border: 0; background: var(--accent); color: var(--accent-ink); }
      .done .opt { cursor: default; }
      .done .opt:hover { border-color: var(--border-strong); }
      .done .opt.is-right, .done .opt.is-right:hover { border-color: var(--good); background: color-mix(in srgb, var(--good) 13%, transparent); }
      .done .opt.is-wrong, .done .opt.is-wrong:hover { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 11%, transparent); }
      .opt:disabled { opacity: 1; color: inherit; }
      .pic { margin: 0 0 0.9rem; }
      .pic canvas { height: min(21rem, 68vw); border: 0; background: transparent; }
      .pic.point canvas { cursor: crosshair; border: 1px solid var(--border); background: var(--surface-2); touch-action: manipulation; }
      .done .pic.point canvas { cursor: default; }
      .type { display: flex; align-items: center; gap: 0.6rem; }
      .type input { width: 9rem; min-height: 2.9rem; padding: 0.3rem 0.8rem; border: 1px solid var(--border-strong); border-radius: var(--radius-s); background: var(--surface-2); font-family: var(--font-mono); font-size: 1.1em; }
      textarea { width: 100%; min-height: 7.5rem; padding: 0.7rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); color: inherit; font: inherit; line-height: 1.5; resize: vertical; }
      .how { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 1.1rem; min-height: 2.9rem; }
      .how button { padding: 0.5rem 1.2rem; }
      .how .hint { flex-basis: 100%; margin: 0; }
      .fb { margin-top: 1.1rem; padding: 0.9rem 1.1rem; border-radius: var(--radius); background: var(--surface-2); border-left: 5px solid var(--c, var(--accent)); }
      .fb:focus { outline: none; }
      .fb > :last-child { margin-bottom: 0; }
      .fb h3 { margin-bottom: 0.35rem; }
      .fb.good { --c: var(--good); }
      .fb.bad { --c: var(--bad); }
      .checks { display: grid; gap: 0.4rem; margin: 0.8rem 0; }
      .checks .toggle { margin: 0; }
      .help { padding: 0.5rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 1rem; }
      .rows { width: 100%; border-collapse: collapse; margin: 0 0 1.1rem; }
      .rows th, .rows td { text-align: left; padding: 0.45rem 0.6rem 0.45rem 0; border-bottom: 1px solid var(--border); vertical-align: top; font-weight: 400; }
      .rows a { display: inline-block; padding-block: 0.2rem; }
      .rows thead th { font-size: 0.86em; color: var(--text-muted); }
      .dots { white-space: nowrap; letter-spacing: 0.12em; font-weight: 700; }
      .dots .y { color: var(--good); }
      .dots .x { color: var(--bad); }
      .score { font-family: var(--font-display); font-weight: 700; font-size: 1.5em; margin-bottom: 0.4rem; }
      .feel { display: grid; grid-template-columns: auto 1fr auto; gap: 0.5rem 0.9rem; align-items: center; margin: 0.8rem 0; }
      .feel .meter { height: 14px; border-radius: 7px; }
      @container (max-width: 520px) {
        .feel { grid-template-columns: 1fr auto; gap: 0.25rem 0.9rem; }
        .feel .meter { grid-column: 1 / -1; order: 2; margin-bottom: 0.6rem; }
        .feel .b { order: 3; }
        .feel .meter.b { order: 4; }
        .opt .mark:not(:empty) { grid-column: 2; }
      }
    `;
  }

  protected build(): void {
    this.counts = JSON.parse(this.getAttribute('counts') ?? '{}') as Record<string, number[]>;
    this.add(`
      <div class="home">
        <section class="panel" aria-labelledby="pick-h">
          <h2 id="pick-h">What do you want to practise?</h2>
          ${this.chooser()}
          <div class="opts">
            <fieldset><legend>Kinds of questions</legend><div class="seg">
              ${KINDS.map((k) => `<label><input type="checkbox" class="o-kind" value="${k}" checked />${KIND_NAMES[k]}</label>`).join('')}
            </div></fieldset>
            <fieldset><legend>How many</legend><div class="seg">
              ${[5, 10, 20].map((n) => `<label><input type="radio" name="size" value="${n}" ${n === 10 ? 'checked' : ''} />${n}</label>`).join('')}
            </div></fieldset>
          </div>
          <div class="go"><button type="button" class="primary start">Start</button><span class="ready" role="status"></span></div>
        </section>
        <section class="panel" aria-labelledby="feel-h">
          <h2 id="feel-h">Do you know what you know?</h2>
          <p>Each time you answer, you also say if you are sure. Students who can tell the difference study the right things, and most of us are worse at it than we think.</p>
          <div class="feel"></div>
          <p class="feel-text"></p>
        </section>
        ${this.dataPanel()}
      </div>
      <section class="panel sit" hidden aria-label="Quiz">
        <div class="table">
          <div class="top"><span class="where small muted"></span><button type="button" class="stop">Stop here</button></div>
          <div class="bar" aria-hidden="true"><i></i></div>
          <p class="help small" hidden>If this topic is about you, or about somebody you love: you can skip it. In the Netherlands, you can call <a href="tel:113">113</a> or <a href="tel:08000113">0800-0113</a> day and night, free. For other countries, see <a href="https://findahelpline.com/">findahelpline.com</a>.</p>
          <form class="ask" autocomplete="off"></form>
          <div class="how" role="group" aria-label="Give your answer">
            <button type="button" class="primary sure">I am sure</button>
            <button type="button" class="unsure">I am not sure</button>
            <button type="button" class="reveal primary" hidden>Compare with a good answer</button>
            <button type="button" class="blank" hidden>I do not know</button>
            <p class="hint small muted"></p>
          </div>
          <div class="fb" tabindex="-1" hidden></div>
          <div class="go" hidden><button type="button" class="primary next">Next question</button></div>
          <p class="keys"></p>
        </div>
      </section>
      <section class="panel end" hidden aria-labelledby="end-h">
        <div class="table">
          <h2 id="end-h" tabindex="-1">Your round</h2>
          <div class="sum"></div>
          <div class="go"><button type="button" class="primary again" hidden>Practise the missed ones again</button><button type="button" class="more">New questions</button><button type="button" class="home-again">Back to the start</button></div>
        </div>
      </section>`);
    this.wireChooser();
    this.wireData();
    this.all<HTMLInputElement>('.o-kind').forEach((i) =>
      i.addEventListener('change', () => {
        i.checked ? this.kinds.add(i.value as Kind) : this.kinds.delete(i.value as Kind);
        this.refresh();
      }),
    );
    this.all<HTMLInputElement>('input[name="size"]').forEach((r) =>
      r.addEventListener('change', () => {
        this.size = Number(r.value);
        this.refresh();
      }),
    );
    this.listen('.start', 'click', () => void this.begin());
    this.listen('.more', 'click', () => void this.begin());
    this.listen('.again', 'click', () => this.run(this.results.filter((r) => !r.ok).map((r) => r.q)));
    this.listen('.home-again', 'click', () => this.turnTo('home'));
    this.listen('.stop', 'click', () => (this.results.length ? this.finish() : this.turnTo('home')));
    this.listen('.sure', 'click', () => this.answer(true));
    this.listen('.unsure', 'click', () => this.answer(false));
    this.listen('.reveal', 'click', () => this.compare());
    this.listen('.blank', 'click', () => this.compare());
    this.listen('.next', 'click', () => this.next());
    this.listen('.ask', 'submit', (e) => e.preventDefault());
    this.listen('.ask', 'change', () => this.read());
    this.listen('.ask', 'input', () => this.read());
    this.listen('.ask', 'click', (e) => this.clicked(e as MouseEvent));
    this.$('.sit').addEventListener('keydown', (e) => this.key(e as KeyboardEvent));
    new ResizeObserver(() => this.picture()).observe(this.$('.ask'));
    new MutationObserver(() => this.picture()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // ---------- The start page ----------

  private howMany(lessons: Iterable<string>): number {
    let n = 0;
    for (const l of lessons) KINDS.forEach((k, i) => (n += this.kinds.has(k) ? (this.counts[l]?.[i] ?? 0) : 0));
    return n;
  }

  protected refresh(): void {
    const { quiz, tally } = load();
    const seen = new Map<string, [number, number]>();
    for (const [id, s] of Object.entries(quiz)) {
      const lesson = id.split('-')[0]!;
      const c = seen.get(lesson) ?? [0, 0];
      c[s.ok ? 0 : 1]++;
      seen.set(lesson, c);
    }
    const add = (lessons: Iterable<string>) => [...lessons].reduce(([a, b], l) => [a + (seen.get(l)?.[0] ?? 0), b + (seen.get(l)?.[1] ?? 0)], [0, 0]);
    this.showChooser((lessons) => {
      const all = lessons.reduce((s, l) => s + (this.counts[l] ?? []).reduce((x, y) => x + y, 0), 0);
      const [good, bad] = add(lessons);
      return {
        parts: [
          [good / Math.max(1, all), 'var(--good)'],
          [bad / Math.max(1, all), 'var(--bad)'],
        ],
        text: good + bad ? `${good} of ${all} right, ${bad} to repeat` : questions(all),
      };
    });
    const n = this.howMany(this.chosen);
    this.$<HTMLButtonElement>('.start').disabled = !n;
    const missed = add(this.chosen)[1]!;
    this.$('.ready').textContent = n
      ? `Your choice has ${questions(n)}.${missed ? ` You missed ${missed} the last time, and some of these come first.` : ''}`
      : 'Choose at least one lesson and one kind of question.';
    this.$('.feel').innerHTML = (['sure', 'unsure'] as const)
      .map((k) => {
        const [right, all] = tally[k];
        const c = k === 'sure' ? 'a' : 'b';
        return `<span class="${c}">${k === 'sure' ? 'When you were sure' : 'When you were not sure'}</span><span class="meter ${c}" aria-hidden="true"><i style="width:${all ? (100 * right) / all : 0}%;background:var(--good)"></i><i style="width:${all ? (100 * (all - right)) / all : 0}%;background:var(--bad)"></i></span><span class="${c}">${all ? `${right} of ${all} right` : 'no answers yet'}</span>`;
      })
      .join('');
    this.$('.feel-text').textContent = verdict(tally);
  }

  // ---------- A round ----------

  private async begin(): Promise<void> {
    const button = this.$<HTMLButtonElement>('.start');
    const chapters = this.course.chapters.filter((c) => c.lessons.some((l) => this.chosen.has(l.n)));
    button.disabled = true;
    let pool: Question[];
    try {
      pool = (await Promise.all(chapters.map((c) => loadBank(c.n)))).flat().filter((q) => this.chosen.has(q.lesson) && this.kinds.has(kindOf(q)));
    } catch {
      this.turnTo('home');
      this.$('.ready').textContent = 'The questions could not be loaded. Are you offline? Try again in a moment.';
      return;
    }
    button.disabled = false;
    this.run(round(pool, load().quiz, this.size, Math.random));
  }

  private run(list: Question[]): void {
    if (!list.length) return this.turnTo('home');
    this.queue = [...list];
    this.total = list.length;
    this.results = [];
    this.$('.sit').classList.toggle('still', this.still);
    this.turnTo('sit');
    this.next();
  }

  private next(): void {
    const q = this.queue.shift();
    if (!q) return this.finish();
    const now: Now = { q, options: [], right: [], picks: [], sum: null, part: null, inWords: false, pointed: 0, done: false, ok: false };
    if (q.kind === 'one' || q.kind === 'many') {
      now.right = [q.right].flat();
      now.options = shuffle([...now.right, ...q.wrong], Math.random);
    } else if (q.kind === 'order') {
      now.right = q.steps;
      do now.options = shuffle(q.steps, Math.random);
      while (sameOrder(now.options, q.steps));
    } else if (q.kind === 'number') now.sum = q.make(Math.random);
    else if (q.kind === 'name' || q.kind === 'point') {
      now.part = practicePart(q.part);
      const text = (p: PracticePart) => (q.kind === 'name' ? nameOf(p.id) : p.where);
      now.right = [text(now.part)];
      now.options = shuffle([now.part, ...others(now.part, Math.random)].map(text), Math.random);
    }
    this.now = now;
    this.ask();
  }

  private ask(): void {
    const { q, sum } = this.now!;
    const lesson = this.lesson(q.lesson);
    const n = this.results.length + 1;
    this.$('.where').textContent = `Question ${n} of ${this.total} · lesson ${q.lesson}${lesson ? `, ${lesson.title}` : ''}`;
    this.$('.sit .bar i').style.width = `${(100 * (n - 1)) / this.total}%`;
    this.$('.help').hidden = !q.lesson.startsWith('9.');
    const form = this.$('.ask');
    form.classList.remove('done');
    form.innerHTML = `<h2 class="qt" id="qt" tabindex="-1">${esc(sum?.q ?? q.q)}</h2><div class="body" role="group" aria-labelledby="qt">${this.body()}</div>`;
    const words = q.kind === 'short';
    for (const [sel, off] of [['.how', false], ['.sure', words], ['.unsure', words], ['.reveal', !words], ['.blank', !words], ['.fb', true], ['.sit .go', true]] as const) this.$(sel).hidden = off;
    this.$('.keys').innerHTML = words
      ? ''
      : `Keys: ${this.root.querySelector('.ask .opt') ? '<kbd>1</kbd> to <kbd>9</kbd> choose · ' : ''}<kbd>S</kbd> I am sure · <kbd>N</kbd> I am not sure · <kbd>Enter</kbd> next question`;
    this.read();
    this.picture();
    this.$('#qt').focus({ preventScroll: true });
    if (this.getBoundingClientRect().top < 0) this.scrollIntoView({ block: 'start', behavior: this.still ? 'auto' : 'smooth' });
  }

  private choices(type: 'radio' | 'checkbox'): string {
    return `<div class="opts-list">${this.now!.options.map((o, i) => `<label class="opt"><input type="${type}" name="a" value="${i}" /><span>${esc(o)}</span><span class="mark"></span></label>`).join('')}</div>`;
  }
  private body(): string {
    const { q, part, sum, inWords } = this.now!;
    switch (q.kind) {
      case 'one':
        return this.choices('radio');
      case 'many':
        return this.choices('checkbox');
      case 'order':
        return `<p class="small muted">Click on the steps, beginning with the first one. Click again to take a step back.</p><div class="opts-list">${this.now!.options.map((o, i) => `<button type="button" class="opt" data-step="${i}"><span class="n" aria-hidden="true"></span><span><span class="visually-hidden at"></span>${esc(o)}</span><span class="mark"></span></button>`).join('')}</div>`;
      case 'number':
        return `<div class="type"><input type="text" inputmode="text" aria-labelledby="qt" /><span>${esc(sum!.unit)}</span></div><p class="small muted" style="margin-top:0.6rem">A calculator is fine. Rounded answers count too.</p>`;
      case 'short':
        return `<textarea aria-labelledby="qt" placeholder="Two or three sentences are enough."></textarea><p class="small muted" style="margin:0.4rem 0 0">Nobody reads this, and it is not stored. Writing it down shows you what is still missing.</p>`;
      case 'name':
        return `<figure class="pic"><canvas role="img" aria-label="A picture of the brain with one part in blue. ${esc(part!.where)}"></canvas></figure>${this.choices('radio')}`;
      case 'point':
        return inWords
          ? this.choices('radio')
          : `<figure class="pic point"><canvas role="img" aria-label="A picture of the brain to click on. If you cannot click on it, press the button “Choose from descriptions”."></canvas></figure><button type="button" class="in-words">Choose from descriptions</button>`;
    }
  }

  /** What has been chosen so far, and whether that is a whole answer. */
  private read(): void {
    const now = this.now;
    if (!now || now.done) return;
    if (now.q.kind !== 'order') now.picks = this.all<HTMLInputElement>('.ask input[name="a"]').filter((i) => i.checked).map((i) => now.options[Number(i.value)]!);
    let ready = now.picks.length > 0;
    let hint = 'First choose an answer.';
    if (now.q.kind === 'order') {
      ready = now.picks.length === now.options.length;
      hint = now.picks.length ? `${now.options.length - now.picks.length} to go.` : 'First put all the steps in order.';
      this.all<HTMLButtonElement>('[data-step]').forEach((b) => {
        const at = now.picks.indexOf(now.options[Number(b.dataset.step)]!);
        b.classList.toggle('on', at >= 0);
        b.querySelector('.n')!.textContent = at >= 0 ? String(at + 1) : '';
        b.querySelector('.at')!.textContent = at >= 0 ? `Step ${at + 1}: ` : 'Not placed yet: ';
      });
    } else if (now.q.kind === 'number') {
      ready = /\d/.test(this.$<HTMLInputElement>('.type input').value);
      hint = 'First type a number.';
    } else if (now.q.kind === 'point' && !now.inWords) {
      ready = now.pointed > 0;
      hint = 'First click on the picture. The place that you choose turns orange.';
    } else if (now.q.kind === 'short') {
      ready = this.$<HTMLTextAreaElement>('textarea').value.trim().length >= 12;
      hint = 'Write something first, even if it is only half an answer.';
    }
    for (const s of ['.sure', '.unsure', '.reveal']) this.$<HTMLButtonElement>(s).disabled = !ready;
    this.$('.how .hint').textContent = ready ? '' : hint;
  }

  private clicked(e: MouseEvent): void {
    const now = this.now;
    if (!now || now.done) return;
    const t = e.target as HTMLElement;
    const step = t.closest<HTMLElement>('[data-step]');
    if (step) {
      const text = now.options[Number(step.dataset.step)]!;
      const at = now.picks.indexOf(text);
      if (at >= 0) now.picks.splice(at, 1);
      else now.picks.push(text);
      this.read();
      this.say(at >= 0 ? 'Taken back.' : `Step ${now.picks.length}.`);
    } else if (t.closest('.in-words')) {
      now.inWords = true;
      this.ask();
    } else if (t instanceof HTMLCanvasElement && now.q.kind === 'point') {
      const { part } = now;
      void BrainShot.load(part!.shot).then((shot) => {
        if (this.now !== now || now.done) return;
        now.pointed = shot.pointed(t, e.clientX, e.clientY, part!.id);
        this.picture();
        this.read();
      });
    }
  }

  private key(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey || !this.now) return;
    const el = e.composedPath()[0] as HTMLElement;
    const typing = el.tagName === 'TEXTAREA' || (el instanceof HTMLInputElement && el.type === 'text');
    const press = (sel: string) => {
      const b = this.$<HTMLButtonElement>(sel);
      if (!b.hidden && !b.disabled) b.click();
    };
    if (this.now.done) {
      if (e.key === 'Enter' && !['BUTTON', 'A'].includes(el.tagName) && !this.$('.sit .go').hidden) {
        e.preventDefault();
        this.next();
      }
      return;
    }
    if (typing) return;
    if (/^[1-9]$/.test(e.key)) {
      const o = this.all<HTMLElement>('.ask .opt')[Number(e.key) - 1];
      if (!o) return;
      e.preventDefault();
      (o.querySelector('input') ?? o).click();
    } else if (e.key.toLowerCase() === 's') press('.sure');
    else if (e.key.toLowerCase() === 'n') press('.unsure');
  }

  // ---------- Right or wrong ----------

  private answer(sure: boolean): void {
    const now = this.now;
    if (!now || now.done) return;
    const { q, sum } = now;
    let extra = '';
    if (q.kind === 'number') {
      const typed = this.$<HTMLInputElement>('.type input');
      now.ok = fits(typed.value, sum!.answer, sum!.within);
      typed.disabled = true;
      extra = now.ok ? '' : `<p>The right answer is <strong>${written(sum!.answer)}${sum!.unit === '%' || sum!.unit === '°' ? '' : ' '}${esc(sum!.unit)}</strong>.</p>`;
    } else if (q.kind === 'point' && !now.inWords) {
      now.ok = now.pointed === codeOf(q.part);
      const name = nameOfCode(now.pointed);
      if (!now.ok) extra = `<p>${name ? `You clicked on this part: ${esc(name)} (orange).` : 'You clicked beside it.'} The right place is blue now.</p>`;
    } else if (q.kind === 'order') now.ok = sameOrder(now.picks, now.right);
    else now.ok = sameSet(now.picks, now.right);
    now.done = true;
    const heading = now.ok ? (sure ? 'Right' : 'Right, although you were not sure') : sure ? 'Not right, and you were sure' : 'Not right';
    this.results.push({ q, ok: now.ok, sure });
    update((p) => {
      p.quiz[q.id] = answered(p.quiz[q.id], now.ok, dayOf());
      const t = p.tally[sure ? 'sure' : 'unsure'];
      t[1]++;
      if (now.ok) t[0]++;
    });
    this.marks();
    this.picture();
    const almost = !now.ok && q.kind === 'many' ? this.almost() : '';
    this.feedback(heading, `${extra}${almost}<p>${esc(sum?.explain ?? q.explain)}</p>${!now.ok && sure ? '<p class="muted small">Answers like this one teach you the most. It will come back in a later round.</p>' : ''}`, now.ok);
  }

  private almost(): string {
    const { picks, right } = this.now!;
    const missing = right.filter((r) => !picks.includes(r)).length;
    const much = picks.filter((p) => !right.includes(p)).length;
    const parts = [missing ? `${missing} ${missing === 1 ? 'answer is' : 'answers are'} missing` : '', much ? `${much} ${much === 1 ? 'does' : 'do'} not belong here` : ''].filter(Boolean);
    return `<p>${parts.join(', and ')}.</p>`;
  }

  /** Show on the options themselves what was right. */
  private marks(): void {
    const now = this.now!;
    this.$('.ask').classList.add('done');
    this.all<HTMLElement>('.ask .opt').forEach((o, i) => {
      const text = now.options[i]!;
      const mark = o.querySelector('.mark')!;
      if (now.q.kind === 'order') {
        const [want, got] = [now.right.indexOf(text), now.picks.indexOf(text)];
        const good = want === got;
        o.classList.add(good ? 'is-right' : 'is-wrong');
        o.style.order = String(want);
        mark.textContent = good ? '✓' : `✗ step ${want + 1}`;
        (o as HTMLButtonElement).disabled = true;
        return;
      }
      const right = now.right.includes(text);
      const chosen = now.picks.includes(text);
      if (right) o.classList.add('is-right');
      else if (chosen) o.classList.add('is-wrong');
      mark.textContent = right ? (chosen ? '✓ your answer' : now.picks.length ? '✓ right answer' : '') : chosen ? '✗ your answer' : '';
      o.querySelector('input')!.disabled = true;
    });
    const words = this.root.querySelector<HTMLElement>('.in-words');
    if (words) words.hidden = true;
  }

  private feedback(heading: string, markup: string, ok: boolean | null): void {
    const { q } = this.now!;
    const l = this.lesson(q.lesson);
    const fb = this.$('.fb');
    fb.className = `fb ${ok === null ? '' : ok ? 'good' : 'bad'}`;
    fb.innerHTML = `<h3>${ok === null ? '' : ok ? '✓ ' : '✗ '}${heading}</h3>${markup}${l ? `<p class="small"><a href="${l.href}" target="_blank" rel="noopener">Read lesson ${l.n}, ${esc(l.title)} (new tab)</a></p>` : ''}`;
    fb.hidden = false;
    this.$('.how').hidden = true;
    const go = this.$('.sit .go');
    go.hidden = ok === null;
    this.$('.next').textContent = this.queue.length ? 'Next question' : 'See your round';
    this.$('.sit .bar i').style.width = `${(100 * this.results.length) / this.total}%`;
    fb.focus({ preventScroll: true });
    const low = (ok === null ? fb : go).getBoundingClientRect().bottom;
    if (low > innerHeight) (fb.offsetHeight > innerHeight * 0.7 ? fb : go).scrollIntoView({ block: fb.offsetHeight > innerHeight * 0.7 ? 'start' : 'end', behavior: this.still ? 'auto' : 'smooth' });
  }

  /** Answers in your own words: a good answer next to it, and the student marks it. */
  private compare(): void {
    const now = this.now;
    if (!now || now.done || now.q.kind !== 'short') return;
    const { q } = now;
    now.done = true;
    this.$<HTMLTextAreaElement>('textarea').readOnly = true;
    this.$('.ask').classList.add('done');
    this.feedback(
      'A good answer',
      `<p>${esc(q.explain)}</p><fieldset class="checks"><legend>What did you have? Be honest, it is only for you.</legend>${q.points.map((p) => `<label class="toggle"><input type="checkbox" /><span>${esc(p)}</span></label>`).join('')}</fieldset><p><button type="button" class="primary marked">This is what I had</button></p>`,
      null,
    );
    this.listen('.marked', 'click', () => {
      const boxes = this.all<HTMLInputElement>('.checks input');
      const n = boxes.filter((b) => b.checked).length;
      now.ok = n === boxes.length;
      this.results.push({ q, ok: now.ok, sure: null });
      update((p) => (p.quiz[q.id] = answered(p.quiz[q.id], now.ok, dayOf())));
      boxes.forEach((b) => (b.disabled = true));
      this.$('.marked').parentElement!.outerHTML = `<p><strong>${n} of ${boxes.length}.</strong> ${now.ok ? 'All of it.' : 'The question will come back in a later round.'}</p>`;
      this.$('.sit .go').hidden = false;
      this.$('.sit .bar i').style.width = `${(100 * this.results.length) / this.total}%`;
      this.$('.next').focus();
    });
  }

  private picture(): void {
    const now = this.now;
    if (!now?.part || this.$('.sit').hidden) return;
    const mine = ++this.drawing;
    void BrainShot.load(now.part.shot).then((shot) => {
      if (mine !== this.drawing || this.now !== now) return;
      const line = getComputedStyle(this).getPropertyValue('--text').trim();
      const cv = this.root.querySelector<HTMLCanvasElement>('.pic canvas');
      if (!cv) return;
      const id = now.part!.id;
      const chosen = now.pointed ? idOf(now.pointed) : null;
      const marks: { id: string; color?: string; find?: boolean }[] = [];
      if (chosen && !(now.done && chosen === id)) marks.push({ id: chosen, color: OTHER, find: !now.done });
      if (now.q.kind === 'name' || now.done) marks.push({ id, color: MARK, find: true });
      shot.draw(cv, marks, line);
    });
  }

  // ---------- The end ----------

  private finish(): void {
    this.now = null;
    const all = this.results;
    const good = all.filter((r) => r.ok).length;
    const byLesson = new Map<string, boolean[]>();
    for (const r of all) byLesson.set(r.q.lesson, [...(byLesson.get(r.q.lesson) ?? []), r.ok]);
    const rows = [...byLesson].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
    const count = (sure: boolean): [number, number] => {
      const list = all.filter((r) => r.sure === sure);
      return [list.filter((r) => r.ok).length, list.length];
    };
    const [s, u] = [count(true), count(false)];
    const calm = all.length > 0 && all.every((r) => r.q.lesson.startsWith('9.'));
    const praise = good === all.length ? 'All of them. Next time, try lessons that you know less well.' : good / all.length >= 0.7 ? 'A good round. The rest is worth another look.' : calm ? 'Read the lessons with a cross again, and try once more in a few days.' : 'Getting it wrong now is better than getting it wrong later. Read the lessons with a cross again, and come back in a day or two.';
    this.$('.sum').innerHTML = `
      <p class="score">${good} of ${all.length} right</p>
      <p>${praise}</p>
      <table class="rows"><thead><tr><th scope="col">Lesson</th><th scope="col">Answers</th></tr></thead><tbody>
        ${rows.map(([n, r]) => `<tr><th scope="row">${this.lesson(n) ? `<a href="${this.lesson(n)!.href}">${n} ${esc(this.lesson(n)!.title)}</a>` : n}</th><td><span class="dots" aria-hidden="true">${r.map((ok) => `<span class="${ok ? 'y' : 'x'}">${ok ? '✓' : '✗'}</span>`).join(' ')}</span><span class="visually-hidden">${r.filter(Boolean).length} of ${r.length} right</span></td></tr>`).join('')}
      </tbody></table>
      ${s[1] || u[1] ? `<h3>Sure or not sure?</h3><p>${s[1] ? `When you were sure, you were right ${s[0]} of ${s[1]} times.` : 'You were never sure.'} ${u[1] ? `When you were not sure, ${u[0]} of ${u[1]} times.` : 'You were never unsure.'}</p><p>${verdict(load().tally)}</p>` : ''}`;
    this.$('.again').hidden = good === all.length;
    this.turnTo('end');
    this.$('#end-h').focus({ preventScroll: true });
  }
}

if (!customElements.get('nc-quiz')) customElements.define('nc-quiz', QuizElement);
