import { askCss } from '../practice/ask-css';
import { esc, HELP, PracticeElement } from '../practice/base';
import { BrainShot, MARK } from '../practice/brain-shot';
import { practicePart } from '../practice/parts';
import { load, update, type ExamRun } from '../practice/store';
import { kindLine, Marking, markCss, question } from './mark';
import {
  aboutChanges,
  aboutDate,
  aboutGuess,
  aboutTime,
  begin,
  changes,
  choices,
  choose,
  clock,
  daysTo,
  essaysOf,
  fits,
  isDone,
  loadSets,
  NAMES,
  optionsOf,
  outcomes,
  pickOf,
  readDraft,
  readLast,
  setName,
  SIZES,
  spoken,
  weakest,
  words,
  writeDraft,
  writeLast,
  type Draft,
  type Handed,
  type Outcome,
  type Size,
} from './model';
import { MARKS, type Essay, type ExamId, type ExamSet, type Letter, type Mc } from './types';

/**
 * <nc-exam course="{…}" counts="{…}" essays="/toolbox/essays/" quiz="/toolbox/quiz/">: mock exams in the format of the real ones.
 * Nothing is marked before the exam is handed in. Address: ?exam=midterm or ?exam=final.
 */

/** After such a pause between two ticks, the computer was asleep: this time does not count */
const ASLEEP = 150;
const SAVE_EVERY = 5;
const TABS = ['score', 'questions', 'essays'] as const;
type Tab = (typeof TABS)[number];

export class ExamElement extends PracticeElement {
  private counts: Record<string, number[]> = {};
  private exam: ExamId = 'midterm';
  private size: Size = 'half';
  private letters: Letter[] = ['a'];
  private draft: Draft | null = null;
  private set: ExamSet = { questions: [], essays: [] };
  private timer = 0;
  private last = 0;
  /** An exam that is not handed in yet: it is saved again and again */
  private open = false;
  private warned = false;
  private drawing = 0;
  private list: Outcome[] = [];
  private run: ExamRun | null = null;
  private show: 'wrong' | 'flagged' | 'all' = 'wrong';

  protected extraCss(): string {
    return askCss + markCss + /* css */ `
      .home fieldset { border: 0; padding: 0; margin: 0 0 1rem; }
      .home legend { padding: 0; }
      .big-choice { display: grid; grid-template-columns: repeat(auto-fit, minmax(12.5rem, 1fr)); gap: 0.55rem; margin-top: 0.4rem; }
      .big-choice label { display: grid; grid-template-columns: auto 1fr; gap: 0.1rem 0.65rem; align-items: center; padding: 0.6rem 0.8rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); cursor: pointer; }
      .big-choice label:hover { border-color: var(--accent); }
      .big-choice label:has(input:checked) { border-color: var(--accent); background: var(--accent-soft); }
      .big-choice label:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
      .big-choice input { width: 1.15rem; height: 1.15rem; margin: 0; accent-color: var(--accent); }
      .big-choice b { font-family: var(--font-display); }
      .big-choice small { grid-column: 2; color: var(--text-muted); font-size: 0.84em; line-height: 1.35; }
      .unfinished { border-color: var(--accent); }
      .when { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.9rem; margin-bottom: 0.4rem; }
      .when input { min-height: 2.5rem; padding: 0.2rem 0.7rem; border: 1px solid var(--border-strong); border-radius: var(--radius-s); background: var(--surface-2); }
      .list h3 { margin: 1rem 0 0.35rem; font-size: 1em; }
      .list ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: 0.15rem 1.4rem; }
      .list li { display: grid; grid-template-columns: 1fr 3.6rem; gap: 0.1rem 0.7rem; align-items: center; padding: 0.3rem 0; border-bottom: 1px solid var(--border); }
      .list .meter { height: 8px; border-radius: 4px; }
      .rows { width: 100%; border-collapse: collapse; margin: 0; }
      .rows th, .rows td { text-align: left; padding: 0.45rem 0.8rem 0.45rem 0; border-bottom: 1px solid var(--border); font-weight: 400; vertical-align: top; }
      .rows thead th { font-size: 0.86em; color: var(--text-muted); }
      .past .rows { white-space: nowrap; }
      .scroll { overflow-x: auto; }

      @container (max-width: 520px) { .top { flex-wrap: wrap; } .top .where { flex: 1 0 100%; } }
      .clockbox { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
      .clock { font-family: var(--font-mono); font-size: 1.25em; font-weight: 600; min-width: 5.2ch; text-align: right; }
      .clock.low { color: var(--warn); }
      .desk { display: grid; gap: 1.2rem; }
      @container (min-width: 780px) { .desk { grid-template-columns: 1fr 14.5rem; } .desk .map { order: 2; } }
      .map { align-self: start; border: 1px solid var(--border); border-radius: var(--radius); padding: 0.7rem 0.8rem; min-width: 0; }
      .map summary { cursor: pointer; font-weight: 700; }
      .nums { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.35rem, 1fr)); gap: 0.35rem; margin: 0.7rem 0; }
      .nums button { position: relative; min-width: 0; min-height: 2.35rem; padding: 0; border-radius: var(--radius-s); font-family: var(--font-mono); font-size: 0.9em; }
      .nums .full { background: color-mix(in srgb, var(--accent) 28%, var(--surface-2)); border-color: var(--accent); }
      .nums [aria-current] { outline: 3px solid var(--text); outline-offset: 1px; }
      .nums .tagged::after { content: ''; position: absolute; top: -3px; right: -3px; border: 7px solid var(--warn); border-left-color: transparent; border-bottom-color: transparent; }
      .paper { min-width: 0; }
      .paper .qt { font-size: 1.2em; }
      .paper h2.et { font-size: 1.25em; }
      .paper h2:focus { outline: none; }
      .paper textarea { min-height: 18rem; }
      .foot { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1.2rem; }
      .foot .next { margin-left: auto; }
      .under { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.2rem 1rem; margin: 0.4rem 0 0; }
      .stop-card { text-align: center; padding: 3rem 1rem; }

      .big { font-family: var(--font-display); font-weight: 700; font-size: 2em; line-height: 1.1; margin: 0 0 0.3rem; }
      .guess-n { font-family: var(--font-display); font-weight: 700; font-size: 1.6em; }
      .end .tabs { margin: 0 0 1.1rem; }
      .block { margin: 0 0 1.5rem; }
      .strip { display: grid; gap: 0.35rem 0.8rem; margin: 0.6rem 0; }
      .strip .r { display: grid; gap: 0.2rem 0.8rem; }
      @container (min-width: 620px) { .strip .r { grid-template-columns: 12.5rem 1fr; align-items: center; } }
      .sqs { display: flex; flex-wrap: wrap; gap: 0.3rem; }
      .sqs button { min-width: 2.2rem; width: 2.2rem; min-height: 2.2rem; padding: 0; border-radius: var(--radius-s); font-family: var(--font-mono); font-size: 0.85em; line-height: 1; display: inline-grid; align-content: center; gap: 1px; }
      .sqs i { font-style: normal; font-size: 0.8em; }
      .sqs .y { border-color: var(--good); background: color-mix(in srgb, var(--good) 20%, transparent); }
      .sqs .x { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 18%, transparent); }
      .sqs .o { border-style: dashed; background: transparent; }
      .times { display: flex; gap: 2px; height: 8.5rem; align-items: stretch; margin: 0.5rem 0 0.2rem; }
      .times span { flex: 1; min-width: 2px; display: grid; grid-template-rows: 1fr 1fr; }
      .times i { display: block; }
      .times .up { align-self: end; background: var(--good); border-radius: 3px 3px 0 0; border-bottom: 1px solid var(--surface); }
      .times .down { grid-row: 2; background: var(--bad); border-radius: 0 0 3px 3px; border-top: 1px solid var(--surface); }
      .times .blank { grid-row: 2; background: none; border: 1px dashed var(--border-strong); border-top: 0; }
      .weak { list-style: none; margin: 0.5rem 0 0; padding: 0; display: grid; gap: 0.4rem; }
      .weak li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 1rem; padding: 0.5rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); }
      .weak b { font-weight: 600; flex: 1 1 14rem; }
      .which { margin-bottom: 1.1rem; }
      .rev { border-top: 1px solid var(--border); padding: 1.2rem 0 0.6rem; scroll-margin-top: 5rem; }
      .rev:focus { outline: none; }
      .rev h3 { font-size: 1.08em; line-height: 1.4; font-family: var(--font-body); font-weight: 600; }
      .rev .opt { cursor: default; min-height: 0; padding: 0.45rem 0.8rem; }
      .rev .opt:hover { border-color: var(--border-strong); }
      .rev .opt.is-right { border-color: var(--good); background: color-mix(in srgb, var(--good) 13%, transparent); }
      .rev .opt.is-wrong { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 11%, transparent); }
      .rev .opt { grid-template-columns: 1fr auto; }
      .rev .because { margin: 0.7rem 0 0; }
      .card-e { border-top: 1px solid var(--border); padding-top: 1.1rem; margin-top: 1.4rem; }
      .card-e:first-child { border: 0; margin-top: 0; padding-top: 0; }
      @container (max-width: 520px) { .rev .opt .mark:not(:empty) { grid-column: 1; } }
    `;
  }

  protected build(): void {
    this.counts = JSON.parse(this.getAttribute('counts') ?? '{}') as Record<string, number[]>;
    if (new URLSearchParams(location.search).get('exam') === 'final') this.exam = 'final';
    const radio = (name: string, value: string, title: string, small: string, on: boolean) => `<label><input type="radio" name="${name}" value="${value}" ${on ? 'checked' : ''} /><b>${title}</b><small>${small}</small></label>`;
    this.add(`
      <div class="home">
        <section class="panel unfinished" aria-labelledby="un-h" hidden>
          <h2 id="un-h">Your exam is still open</h2>
          <p class="un-text"></p>
          <div class="row"><button type="button" class="primary resume">Continue</button><button type="button" class="drop">Throw it away</button></div>
        </section>
        <section class="panel" aria-labelledby="take-h">
          <h2 id="take-h">Take a mock exam</h2>
          <fieldset><legend>Which exam?</legend><div class="big-choice">
            ${(['midterm', 'final'] as const).map((id) => radio('exam', id, NAMES[id], this.covers(id), id === this.exam)).join('')}
          </div></fieldset>
          <fieldset><legend>How much time do you have?</legend><div class="big-choice">
            ${(Object.keys(SIZES) as Size[]).map((s) => radio('size', s, SIZES[s].name, SIZES[s].text, s === this.size)).join('')}
          </div></fieldset>
          <fieldset><legend>Which questions?</legend><div class="big-choice sets"></div></fieldset>
          <p class="plan muted"></p>
          <div class="go"><button type="button" class="primary start">Start the exam</button><span class="ready" role="status"></span></div>
        </section>
        <section class="panel past" aria-labelledby="past-h" hidden>
          <h2 id="past-h">Your mock exams</h2>
          <div class="scroll" tabindex="0" role="region" aria-labelledby="past-h"><table class="rows"><thead><tr><th scope="col">Day</th><th scope="col">Exam</th><th scope="col">Questions</th><th scope="col">Your guess</th><th scope="col">Essays</th><th scope="col">Time</th></tr></thead><tbody></tbody></table></div>
          <p class="last" style="margin:1rem 0 0"><button type="button" class="again">Look at the last one again</button> <span class="small muted">With all questions and your essays. It stays here until you hand in the next exam.</span></p>
        </section>
        <section class="panel" aria-labelledby="tr-h">
          <h2 id="tr-h">Practise one essay at a time</h2>
          <p>Half of the exam is writing. In the essay trainer, you first plan an answer, then you write it, and then you compare it with a good one.</p>
          <p style="margin:0"><a href="${this.getAttribute('essays') ?? ''}">Go to the essay trainer</a></p>
        </section>
        <section class="panel list" aria-labelledby="list-h">
          <h2 id="list-h"></h2>
          <div class="when"><label for="date">On which day is your exam?</label><input type="date" id="date" /></div>
          <p class="days" role="status"></p>
          <p><a class="to-plan">Make a study plan for every day until then</a></p>
          <p class="small muted">The bars show how many of the <a class="to-quiz" href="">quiz questions</a> of each lesson you had right the last time.</p>
          <div class="lessons-list"></div>
        </section>
        ${this.dataPanel()}
      </div>
      <section class="panel sit" hidden aria-label="Mock exam">
        <div class="top"><span class="where small muted"></span><div class="clockbox"><span class="clock" role="timer" aria-label="Time left"></span><button type="button" class="hide-clock">Hide clock</button><button type="button" class="pause">Pause</button></div></div>
        <div class="desk">
          <details class="map" open>
            <summary>Overview</summary>
            <div class="nums" role="group" aria-label="Go to a question or an essay"></div>
            <p class="small muted count"></p>
            <button type="button" class="hand">Hand in</button>
          </details>
          <div class="paper">
            ${HELP}
            <form class="ask" autocomplete="off"></form>
            <div class="foot"><button type="button" class="back">Back</button><button type="button" class="flag" aria-pressed="false">Come back later</button><button type="button" class="primary next">Next</button></div>
            <p class="keys"></p>
          </div>
        </div>
        <div class="stop-card paused" hidden><h2 tabindex="-1">Pause</h2><p>The clock stands still. In the real exam, it will not.</p><div class="row" style="justify-content:center"><button type="button" class="primary go-on">Go on</button><button type="button" class="later">Continue another time</button></div></div>
        <div class="stop-card sure-card" hidden><h2 tabindex="-1">Hand in?</h2><p class="open-ones"></p><div class="row" style="justify-content:center"><button type="button" class="primary really">Hand in</button><button type="button" class="go-back">Go back to the exam</button></div></div>
      </section>
      <section class="panel end" hidden aria-labelledby="end-h">
        <h2 id="end-h" tabindex="-1">Handed in</h2>
        <div class="first-guess">
          <p>One question before you see your result. It takes five seconds, and it trains something that you need in every exam: knowing what you know.</p>
          <div class="slider" style="max-width:32rem"><label for="guess">How many of the <span class="g-of"></span> questions do you think you had right?</label><input type="range" id="guess" min="0" step="1" /><output class="guess-n" for="guess"></output></div>
          <div class="row"><button type="button" class="primary see">Show my result</button><button type="button" class="skip">Without a guess</button></div>
        </div>
        <div class="result" hidden>
          <div class="tabs" role="group" aria-label="Parts of your result">
            <button type="button" data-tab="score">Result</button><button type="button" data-tab="questions">Every question</button><button type="button" data-tab="essays">Essays</button>
          </div>
          <div class="tab score"></div>
          <div class="tab questions" hidden></div>
          <div class="tab essays" hidden></div>
          <div class="go"><button type="button" class="home-again">Back to the start</button></div>
        </div>
      </section>`);
    this.wireData();
    this.all<HTMLInputElement>('input[name="exam"]').forEach((r) =>
      r.addEventListener('change', () => {
        this.exam = r.value as ExamId;
        this.refresh();
      }),
    );
    this.all<HTMLInputElement>('input[name="size"]').forEach((r) =>
      r.addEventListener('change', () => {
        this.size = r.value as Size;
        this.offerSets();
      }),
    );
    this.listen('.sets', 'change', (e) => (this.letters = [...(e.target as HTMLInputElement).value] as Letter[]));
    this.listen('#date', 'change', () => {
      const v = this.$<HTMLInputElement>('#date').value;
      update((p) => {
        if (v) p.dates[this.exam] = v;
        else delete p.dates[this.exam];
      });
      this.days();
    });
    this.listen('.start', 'click', () => void this.begin());
    this.listen('.resume', 'click', () => void this.resume());
    this.listen('.again', 'click', () => void this.reopen());
    this.listen('.drop', 'click', () => {
      writeDraft(null);
      this.refresh();
      this.$('.start').focus();
    });
    this.listen('.nums', 'click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-at]');
      if (b) this.go(Number(b.dataset.at));
    });
    this.listen('.back', 'click', () => this.go(this.draft!.at - 1));
    this.listen('.next', 'click', () => this.forward());
    this.listen('.flag', 'click', () => this.flag());
    this.listen('.hand', 'click', () => this.askToHandIn());
    this.listen('.ask', 'submit', (e) => e.preventDefault());
    this.listen('.ask', 'input', () => this.read());
    this.listen('.hide-clock', 'click', () => {
      const c = this.$('.clock');
      c.hidden = !c.hidden;
      this.$('.hide-clock').textContent = c.hidden ? 'Show clock' : 'Hide clock';
    });
    this.listen('.pause', 'click', () => this.pause(true));
    this.listen('.go-on', 'click', () => this.pause(false));
    this.listen('.later', 'click', () => {
      this.open = false;
      this.turnTo('home');
      this.$('.resume').focus({ preventScroll: true });
    });
    this.listen('.go-back', 'click', () => this.desk());
    this.listen('.really', 'click', () => this.handIn());
    this.listen('#guess', 'input', () => (this.$('.guess-n').textContent = this.$<HTMLInputElement>('#guess').value));
    this.listen('.see', 'click', () => this.result(Number(this.$<HTMLInputElement>('#guess').value)));
    this.listen('.skip', 'click', () => this.result(null));
    this.listen('.home-again', 'click', () => this.turnTo('home'));
    for (const t of TABS) this.listen(`[data-tab="${t}"]`, 'click', () => this.tab(t));
    this.$('.sit').addEventListener('keydown', (e) => this.key(e as KeyboardEvent));
    // What is written must survive a closed tab
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => this.save());
    new ResizeObserver(() => this.picture()).observe(this.$('.ask'));
    new MutationObserver(() => {
      this.picture();
      this.reviewPictures();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // ---------- The start page ----------

  private covers(id: ExamId): string {
    const e = this.course.exams.find((x) => x.id === id);
    return e ? `${e.note}, ${e.lessons.length} lessons` : '';
  }

  /** The sets for the chosen exam and length; the first one that is new is chosen. */
  private offerSets(): void {
    const runs = load().exams.filter((r) => r.exam === this.exam);
    const lists = choices(this.size);
    const used = (l: Letter[]) => runs.filter((r) => l.some((x) => r.sets.includes(x)));
    this.letters = lists.find((l) => !used(l).length) ?? [...lists].sort((x, y) => Math.max(...used(x).map((r) => r.at)) - Math.max(...used(y).map((r) => r.at)))[0]!;
    const day = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    this.$('.sets').innerHTML = lists
      .map((l) => {
        const lately = used(l).at(-1);
        const name = setName(l);
        return `<label><input type="radio" name="set" value="${l.join('')}" ${l === this.letters ? 'checked' : ''} /><b>${name.charAt(0).toUpperCase()}${name.slice(1)}</b><small>${lately ? `${lately.sets === l.join('') ? 'Done' : 'Partly done'} on ${day(lately.at)}` : 'New for you'}</small></label>`;
      })
      .join('');
    const s = SIZES[this.size];
    this.$('.plan').textContent = s.essays
      ? `The real exam takes two hours: about half of it is multiple choice, and half is written. A good plan is one minute for a question and a quarter of an hour for an essay.`
      : `This is a quick test with multiple choice only. A good plan is one minute for each question.`;
  }

  protected refresh(): void {
    this.offerSets();
    const open = readDraft();
    this.$('.unfinished').hidden = !open;
    if (open) {
      const left = SIZES[open.size].minutes * 60 - open.total;
      const done = open.order.filter((id) => isDone(open, id)).length;
      this.$('.un-text').textContent = `${NAMES[open.exam]}, ${setName(open.letters)}. You have answered ${done} of ${open.order.length}, and ${left > 0 ? `${spoken(left)} are left` : 'the time is over'}.`;
    }
    const p = load();
    const past = this.$('.past');
    past.hidden = !p.exams.length;
    const last = readLast();
    this.$('.last').hidden = !last || !p.exams.some((r) => r.at === last.at);
    past.querySelector('tbody')!.innerHTML = [...p.exams]
      .reverse()
      .map((r) => {
        const e = Object.values(r.essays);
        return `<tr><td>${new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td><th scope="row">${NAMES[r.exam]}, ${setName(r.sets)}</th><td>${r.right} of ${r.of}</td><td>${r.guess ?? '–'}</td><td>${e.length ? `${e.reduce((a, b) => a + b, 0)} of ${e.length * MARKS}` : '–'}</td><td>${Math.max(1, Math.round(r.secs / 60))} min</td></tr>`;
      })
      .join('');
    this.topics();
    this.days();
  }

  private topics(): void {
    const exam = this.course.exams.find((e) => e.id === this.exam);
    if (!exam) return;
    const { quiz } = load();
    const good = new Map<string, number>();
    for (const [id, s] of Object.entries(quiz)) if (s.ok) good.set(id.split('-')[0]!, (good.get(id.split('-')[0]!) ?? 0) + 1);
    this.$('#list-h').textContent = `What the ${this.exam} is about`;
    this.$<HTMLAnchorElement>('.to-plan').href = `${this.getAttribute('plan') ?? ''}?exam=${this.exam}`;
    this.$<HTMLAnchorElement>('.to-quiz').href = `${this.getAttribute('quiz') ?? ''}?exam=${this.exam}`;
    this.$('.lessons-list').innerHTML = this.course.chapters
      .map((c) => ({ c, own: c.lessons.filter((l) => exam.lessons.includes(l.n)) }))
      .filter(({ own }) => own.length)
      .map(
        ({ c, own }) => `<h3>${c.n}. ${esc(c.title)}</h3><ul>${own
          .map((l) => {
            const all = (this.counts[l.n] ?? []).reduce((a, b) => a + b, 0);
            const n = Math.min(all, good.get(l.n) ?? 0);
            return `<li><a href="${l.href}">${l.n} ${esc(l.title)}</a><span class="meter" role="img" aria-label="${n} of ${all} quiz questions right"><i style="width:${all ? (100 * n) / all : 0}%;background:var(--good)"></i></span></li>`;
          })
          .join('')}</ul>`,
      )
      .join('');
  }

  private days(): void {
    const date = load().dates[this.exam];
    const input = this.$<HTMLInputElement>('#date');
    if (input.value !== (date ?? '')) input.value = date ?? '';
    const n = this.course.exams.find((e) => e.id === this.exam)?.lessons.length ?? 0;
    this.$('.days').textContent = date ? aboutDate(daysTo(date), n) : 'The dates are on Brightspace. If you fill one in, you see how many days are left. It stays in your browser.';
  }

  // ---------- The exam ----------

  private async fetch(exam: ExamId, letters: Letter[]): Promise<ExamSet | null> {
    try {
      return await loadSets(exam, letters);
    } catch {
      this.$('.ready').textContent = 'The exam could not be loaded. Are you offline? Try again in a moment.';
      return null;
    }
  }
  private async begin(): Promise<void> {
    if (readDraft()) {
      // Two open exams would be confusing, and the older one must not get lost by accident
      this.$('.ready').textContent = 'You have an open exam. Continue it, or throw it away first.';
      this.$('.unfinished').scrollIntoView({ block: 'center', behavior: this.still ? 'auto' : 'smooth' });
      this.$('.resume').focus({ preventScroll: true });
      return;
    }
    this.$('.ready').textContent = '';
    const set = await this.fetch(this.exam, this.letters);
    if (set) this.sit(set, begin(this.exam, this.size, this.letters, set, Math.random));
  }
  private async resume(): Promise<void> {
    const d = readDraft();
    const set = d && (await this.fetch(d.exam, d.letters));
    if (!d || !set) return;
    if (!fits(d, set)) {
      writeDraft(null);
      this.refresh();
      this.$('.ready').textContent = 'The questions of this exam have changed since then, so it cannot go on. Please start a new one.';
      return;
    }
    this.sit(set, d);
  }

  /** The result of the last exam once more, also after the page was closed */
  private async reopen(): Promise<void> {
    const last = readLast();
    const run = load().exams.find((r) => r.at === last?.at);
    if (!last || !run) return;
    const set = await this.fetch(last.draft.exam, last.draft.letters);
    if (!set) return;
    if (!fits(last.draft, set)) {
      this.$('.last').innerHTML = '<span class="muted">The questions of this exam have changed since then, so it cannot be shown again.</span>';
      return;
    }
    this.set = set;
    this.draft = last.draft;
    this.run = run;
    this.list = outcomes(last.draft, set);
    this.turnTo('end');
    this.result(run.guess, last.given);
  }

  private sit(set: ExamSet, d: Draft): void {
    this.set = set;
    this.draft = d;
    this.open = true;
    this.warned = SIZES[d.size].minutes * 60 - d.total < 600;
    this.$('.sit').classList.toggle('still', this.still);
    this.$('.where').textContent = `${NAMES[d.exam]}, ${setName(d.letters)}`;
    this.$('.nums').innerHTML = d.order
      .map((_, i) => {
        const n = i + 1 - this.questions.length;
        return `<button type="button" data-at="${i}">${n > 0 ? `E${n}` : i + 1}</button>`;
      })
      .join('');
    this.turnTo('sit');
    // On a phone, the overview would push the question away
    this.$<HTMLDetailsElement>('.map').open = this.getBoundingClientRect().width >= 780;
    this.desk();
  }
  private get questions(): string[] {
    return this.draft!.order.filter((id) => id in this.draft!.places);
  }

  /** The exam itself, and not the pause or the question if you want to hand in */
  private desk(): void {
    for (const [s, on] of [['.desk', true], ['.paused', false], ['.sure-card', false], ['.clockbox', true]] as const) this.$(s).hidden = !on;
    this.start();
    this.go(this.draft!.at);
  }
  private start(): void {
    clearInterval(this.timer);
    this.last = Date.now();
    this.timer = window.setInterval(() => this.tick(), 1000);
    this.tick();
  }
  private stop(): void {
    this.tick();
    clearInterval(this.timer);
    this.timer = 0;
  }
  private tick(): void {
    const d = this.draft;
    if (!d || !this.timer) return;
    const now = Date.now();
    const gone = (now - this.last) / 1000;
    this.last = now;
    const before = d.total;
    if (gone > 0 && gone < ASLEEP) {
      d.total += gone;
      const id = d.order[d.at]!;
      d.secs[id] = (d.secs[id] ?? 0) + gone;
    }
    const left = SIZES[d.size].minutes * 60 - d.total;
    const c = this.$('.clock');
    c.textContent = left >= 0 ? clock(left) : `+${clock(-left)}`;
    c.classList.toggle('low', left < 600);
    if (left < 600 && !this.warned) {
      this.warned = true;
      this.say('Ten minutes left.');
    }
    if (left < 0 && before <= SIZES[d.size].minutes * 60) this.say('The time is over. In the real exam, you would hand in now. Here, you may finish.');
    if (Math.floor(before / SAVE_EVERY) !== Math.floor(d.total / SAVE_EVERY)) this.save();
  }
  private save(): void {
    if (this.open) writeDraft(this.draft);
  }

  private pause(on: boolean): void {
    if (!on) return this.desk();
    this.stop();
    this.save();
    for (const [s, show] of [['.desk', false], ['.paused', true], ['.clockbox', false]] as const) this.$(s).hidden = !show;
    this.$('.paused h2').focus();
  }

  private go(at: number): void {
    const d = this.draft!;
    if (at < 0 || at >= d.order.length) return;
    this.tick();
    d.at = at;
    this.save();
    this.ask();
    this.overview();
    const top = this.getBoundingClientRect().top;
    if (top < 0) this.scrollIntoView({ block: 'start', behavior: this.still ? 'auto' : 'smooth' });
    // On a narrow screen, the overview is above the question
    const map = this.$<HTMLDetailsElement>('.map');
    if (this.getBoundingClientRect().width < 780) map.open = false;
    this.$('.ask h2').focus({ preventScroll: true });
  }
  private forward(): void {
    const d = this.draft!;
    if (d.at === d.order.length - 1) this.askToHandIn();
    else this.go(d.at + 1);
  }

  private get question(): Mc | undefined {
    const id = this.draft!.order[this.draft!.at];
    return this.set.questions.find((q) => q.id === id);
  }
  private get essay(): Essay | undefined {
    const id = this.draft!.order[this.draft!.at];
    return this.set.essays.find((e) => e.id === id);
  }

  private ask(): void {
    const d = this.draft!;
    const id = d.order[d.at]!;
    const [q, e] = [this.question, this.essay];
    const form = this.$('.ask');
    if (q) {
      const texts = optionsOf(q);
      const part = q.part ? practicePart(q.part) : null;
      form.innerHTML = `<p class="small muted" style="margin:0 0 0.3rem">Question ${d.at + 1} of ${this.questions.length}</p><h2 class="qt" id="qt" tabindex="-1">${esc(q.q)}</h2>
        ${part ? `<figure class="pic"><canvas role="img" aria-label="A picture of the brain with one part in blue. ${esc(part.where)}"></canvas></figure>` : ''}
        <div class="opts-list" role="radiogroup" aria-labelledby="qt">${d.places[id]!.map((o) => `<label class="opt"><input type="radio" name="a" value="${o}" ${pickOf(d, id) === o ? 'checked' : ''} /><span>${esc(texts[o]!)}</span><span class="mark"></span></label>`).join('')}</div>`;
    } else if (e) {
      form.innerHTML = `<p class="small muted" style="margin:0 0 0.3rem">Essay ${d.at + 1 - this.questions.length} of ${d.order.length - this.questions.length}, ${MARKS} marks</p><h2 class="et" id="qt" tabindex="-1">${esc(e.title)}</h2>${question(e)}
        <textarea aria-labelledby="qt" placeholder="Write here, or on paper.">${esc(d.texts[id] ?? '')}</textarea>
        <p class="under small muted"><span class="n-words" role="status"></span><span>Your text stays in this browser.</span></p>`;
    }
    this.$('.help').hidden = !(q?.lesson ?? e?.lessons[0] ?? '').startsWith('9.');
    this.$<HTMLButtonElement>('.back').disabled = !d.at;
    this.$('.next').textContent = d.at === d.order.length - 1 ? 'Hand in' : 'Next';
    this.$('.keys').innerHTML = q ? 'Keys: <kbd>1</kbd> to <kbd>4</kbd> choose · <kbd>F</kbd> come back later · <kbd>B</kbd> back · <kbd>Enter</kbd> next' : '';
    this.flags();
    this.length();
    this.picture();
  }

  private read(): void {
    const d = this.draft!;
    const id = d.order[d.at]!;
    if (this.question) {
      const on = this.root.querySelector<HTMLInputElement>('.ask input:checked');
      if (on) choose(d, id, Number(on.value));
      this.save();
    } else {
      d.texts[id] = this.$<HTMLTextAreaElement>('.ask textarea').value;
      this.length();
    }
    this.overview();
  }
  private length(): void {
    const n = this.root.querySelector('.n-words');
    if (!n) return;
    const w = words(this.draft!.texts[this.draft!.order[this.draft!.at]!] ?? '');
    n.textContent = w ? `${w} ${w === 1 ? 'word' : 'words'}` : 'A good answer has about 200 to 300 words.';
  }

  private flag(): void {
    const d = this.draft!;
    const id = d.order[d.at]!;
    d.flags = d.flags.includes(id) ? d.flags.filter((x) => x !== id) : [...d.flags, id];
    this.flags();
    this.overview();
    this.save();
  }
  private flags(): void {
    const d = this.draft!;
    this.$('.flag').setAttribute('aria-pressed', String(d.flags.includes(d.order[d.at]!)));
  }

  private overview(): void {
    const d = this.draft!;
    let open = 0;
    this.all<HTMLButtonElement>('.nums button').forEach((b, i) => {
      const id = d.order[i]!;
      const [full, flag] = [isDone(d, id), d.flags.includes(id)];
      if (!full) open++;
      b.classList.toggle('full', full);
      b.classList.toggle('tagged', flag);
      if (i === d.at) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
      const e = i + 1 - this.questions.length;
      b.setAttribute('aria-label', `${e > 0 ? `E${e}, essay ${e}` : `Question ${i + 1}`}, ${full ? 'answered' : 'open'}${flag ? ', come back' : ''}`);
    });
    const f = d.flags.length;
    this.$('.count').textContent = `${open ? `${open} open` : 'All answered'}${f ? `, ${f} to come back to` : ''}`;
  }

  private key(e: KeyboardEvent): void {
    // e.repeat: a key that is held down must not run through the exam
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || !this.draft || this.$('.desk').hidden) return;
    const el = e.composedPath()[0] as HTMLElement;
    if (el.tagName === 'TEXTAREA') return;
    if (/^[1-4]$/.test(e.key) && this.question) {
      const o = this.all<HTMLInputElement>('.ask .opt input')[Number(e.key) - 1]!;
      o.checked = true;
      this.read();
    } else if (e.key.toLowerCase() === 'f') this.flag();
    else if (e.key.toLowerCase() === 'b') this.go(this.draft.at - 1);
    else if (e.key === 'Enter' && !['BUTTON', 'A', 'SUMMARY'].includes(el.tagName)) {
      e.preventDefault();
      this.forward();
    }
  }

  private picture(): void {
    if (!this.draft || this.$('.sit').hidden || !this.question?.part) return;
    const q = this.question;
    const mine = ++this.drawing;
    void BrainShot.load(practicePart(q.part!).shot).then((shot) => {
      const cv = this.root.querySelector<HTMLCanvasElement>('.ask .pic canvas');
      if (mine === this.drawing && cv) shot.draw(cv, [{ id: q.part!, color: MARK, find: true }], this.line);
    });
  }
  private get line(): string {
    return getComputedStyle(this).getPropertyValue('--text').trim();
  }

  // ---------- Handing in ----------

  private askToHandIn(): void {
    const d = this.draft!;
    this.tick();
    const open = d.order.filter((id) => !isDone(d, id));
    const q = open.filter((id) => id in d.places).length;
    const e = open.length - q;
    const what = [q ? `${q} ${q === 1 ? 'question has' : 'questions have'} no answer. A guess costs nothing here, and it could be right.` : '', e ? `${e} ${e === 1 ? 'essay is' : 'essays are'} empty. If you wrote on paper, that is fine.` : '', d.flags.length ? `You wanted to come back to ${d.flags.length}.` : ''].filter(Boolean);
    this.$('.open-ones').textContent = what.length ? what.join(' ') : 'You have answered everything.';
    for (const [s, show] of [['.desk', false], ['.sure-card', true], ['.clockbox', false]] as const) this.$(s).hidden = !show;
    this.$('.sure-card h2').focus();
  }

  private handIn(): void {
    const d = this.draft!;
    this.stop();
    this.open = false;
    this.list = outcomes(d, this.set);
    const right = this.list.filter((o) => o.ok).length;
    this.run = { exam: d.exam, sets: d.letters.join(''), at: Date.now(), right, of: this.list.length, guess: null, secs: Math.round(d.total), essays: {} };
    const run = this.run;
    update((p) => p.exams.push(run));
    // First the copy, then the draft: at no moment is the text in none of them
    writeLast({ draft: d, at: run.at, given: {} });
    writeDraft(null);
    const g = this.$<HTMLInputElement>('#guess');
    g.max = String(run.of);
    g.value = String(Math.round(run.of / 2));
    this.$('.guess-n').textContent = g.value;
    this.$('.g-of').textContent = String(run.of);
    this.$('#end-h').textContent = 'Handed in';
    this.$('.first-guess').hidden = false;
    this.$('.result').hidden = true;
    this.turnTo('end');
    this.$('#end-h').focus({ preventScroll: true });
  }

  /** Change the exam that was just handed in, also in the store */
  private keep(change: (r: ExamRun) => void): void {
    change(this.run!);
    update((p) => {
      const r = p.exams.find((x) => x.at === this.run!.at);
      if (r) change(r);
    });
  }

  private result(guess: number | null, given: Handed['given'] = {}): void {
    this.keep((r) => (r.guess = guess));
    const d = this.draft!;
    this.$('#end-h').textContent = `${NAMES[d.exam]}, ${setName(d.letters)}`;
    this.$('.first-guess').hidden = true;
    this.$('.result').hidden = false;
    const essays = essaysOf(d, this.set);
    this.$('[data-tab="essays"]').hidden = !essays.length;
    this.show = this.list.some((o) => !o.ok) ? 'wrong' : 'all';
    this.scoreTab();
    this.questionsTab();
    const box = this.$('.tab.essays');
    box.innerHTML = '';
    for (const e of essays) {
      const card = document.createElement('div');
      card.className = 'card-e';
      card.innerHTML = `${kindLine(e)}<h2 tabindex="-1">${esc(e.title)}</h2><div class="host"></div>`;
      box.append(card);
      const at = this.run!.at;
      new Marking(
        card.querySelector('.host')!,
        e,
        d.texts[e.id] ?? '',
        (sum, marks) => {
          this.keep((r) => (r.essays[e.id] = sum));
          given[e.id] = marks;
          writeLast({ draft: d, at, given });
          this.essayLine();
        },
        given[e.id],
      );
    }
    this.tab('score');
    this.$('#end-h').focus({ preventScroll: true });
  }

  private tab(t: Tab): void {
    for (const x of TABS) {
      this.$(`.tab.${x}`).hidden = x !== t;
      this.$(`[data-tab="${x}"]`).setAttribute('aria-pressed', String(x === t));
    }
    if (t === 'questions') this.reviewPictures();
  }

  private scoreTab(): void {
    const { list, run } = this;
    if (!run) return;
    const byChapter = this.course.chapters.map((c) => ({ c, own: list.filter((o) => o.q.lesson.startsWith(`${c.n}.`)) })).filter(({ own }) => own.length);
    const empty = list.filter((o) => o.pick === null).length;
    const top = Math.max(1, ...list.map((o) => o.secs));
    const slow = list.reduce((a, b) => (b.secs > a.secs ? b : a), list[0]!);
    const weak = weakest(list).slice(0, 5);
    const quiz = this.getAttribute('quiz') ?? '';
    const said = aboutGuess(run.guess, run.right, run.of);
    this.$('.tab.score').innerHTML = `
      <div class="block"><p class="big">${run.right} of ${run.of} right</p>
        <p>${said ? `${said} ` : ''}This is not a grade. Somebody who only guesses gets about ${Math.round(run.of / 4)}.${empty ? ` ${empty} ${empty === 1 ? 'question has' : 'questions have'} no answer.` : ''}</p>
        <p class="essay-line"></p></div>
      <div class="block"><h3>Where the marks are</h3><p class="small muted">Click on a number to see the question.</p>
        <div class="strip">${byChapter
          .map(
            ({ c, own }) => `<div class="r"><span>${c.n}. ${esc(c.title)} <span class="small muted">${own.filter((o) => o.ok).length} of ${own.length}</span></span><span class="sqs">${own
              .map((o) => `<button type="button" data-see="${o.n}" class="${o.ok ? 'y' : o.pick === null ? 'o' : 'x'}" aria-label="Question ${o.n}, ${o.ok ? 'right' : o.pick === null ? 'no answer' : 'wrong'}">${o.n}<i aria-hidden="true">${o.ok ? '✓' : o.pick === null ? '·' : '✗'}</i></button>`)
              .join('')}</span></div>`,
          )
          .join('')}</div></div>
      ${weak.length ? `<div class="block"><h3>Go back to these lessons first</h3><ul class="weak">${weak.map((w) => this.weakLine(w, quiz)).join('')}</ul></div>` : ''}
      <div class="block"><h3>Changed answers</h3><p>${aboutChanges(changes(list))}</p></div>
      ${
        slow.secs >= 1
          ? `<div class="block"><h3>Your time</h3>
        <figure><div class="times" role="img" aria-label="One bar for each question. Question ${slow.n} took the longest, ${spoken(slow.secs)}.">${list.map((o) => `<span><i class="${o.ok ? 'up' : o.pick === null ? 'blank' : 'down'}" style="height:${Math.max(2, (100 * o.secs) / top).toFixed(1)}%"></i></span>`).join('')}</div>
        <figcaption>One bar for each question, in the order of the exam. Right answers point up, wrong ones down. The longest bar is question ${slow.n} with ${spoken(slow.secs)}.</figcaption></figure>
        <p style="margin-top:0.6rem">${aboutTime(list)}</p>${this.essayTime()}</div>`
          : ''
      }`;
    this.all<HTMLElement>('[data-see]').forEach((b) => b.addEventListener('click', () => this.see(Number(b.dataset.see))));
    this.essayLine();
  }
  private weakLine(w: { lesson: string; right: number; of: number }, quiz: string): string {
    const l = this.lesson(w.lesson);
    return `<li><b>${w.lesson} ${esc(l?.title ?? '')}</b><span class="small muted">${w.right} of ${w.of} right</span>${l ? `<a href="${l.href}" target="_blank" rel="noopener">Read<span class="visually-hidden"> lesson ${w.lesson} (new tab)</span></a><a href="${quiz}?lesson=${w.lesson}" target="_blank" rel="noopener">Practise<span class="visually-hidden"> lesson ${w.lesson} (new tab)</span></a>` : ''}</li>`;
  }
  private essayTime(): string {
    const d = this.draft!;
    const essays = essaysOf(d, this.set);
    if (!essays.length) return '';
    const all = essays.reduce((s, e) => s + (d.secs[e.id] ?? 0), 0);
    return `<p>You spent ${spoken(d.total - all)} on the questions and ${spoken(all)} on the essays. They count the same, so plan the same time for both.</p>`;
  }
  private essayLine(): void {
    const line = this.root.querySelector('.essay-line');
    if (!line) return;
    const n = essaysOf(this.draft!, this.set).length;
    const marks = Object.values(this.run!.essays);
    line.innerHTML = !n
      ? ''
      : marks.length
        ? `<strong>Essays:</strong> ${marks.reduce((a, b) => a + b, 0)} of ${marks.length * MARKS} marks${marks.length < n ? `, ${n - marks.length} not marked yet` : ''}.`
        : `<strong>Essays:</strong> not marked yet. This is the other half of the exam, and marking it yourself teaches you more than the number above. <button type="button" class="to-essays">Mark my essays</button>`;
    line.querySelector('.to-essays')?.addEventListener('click', () => {
      this.tab('essays');
      this.$('.tab.essays h2').focus();
    });
  }

  private questionsTab(): void {
    const n = { wrong: this.list.filter((o) => !o.ok).length, flagged: this.list.filter((o) => o.flagged).length, all: this.list.length };
    const names = { wrong: 'Not right', flagged: 'Marked to come back', all: 'All' };
    const list = this.list.filter((o) => this.show === 'all' || (this.show === 'wrong' ? !o.ok : o.flagged));
    const d = this.draft!;
    this.$('.tab.questions').innerHTML = `
      <div class="seg which" role="radiogroup" aria-label="Which questions">${(['wrong', 'flagged', 'all'] as const).map((k) => `<label><input type="radio" name="show" value="${k}" ${k === this.show ? 'checked' : ''} ${n[k] ? '' : 'disabled'} />${names[k]} (${n[k]})</label>`).join('')}</div>
      ${list
        .map((o) => {
          const l = this.lesson(o.q.lesson);
          const texts = optionsOf(o.q);
          return `<article class="rev" id="q${o.n}" tabindex="-1" aria-label="Question ${o.n}">
            <p class="small muted" style="margin:0 0 0.2rem">Question ${o.n} · ${o.ok ? '✓ right' : o.pick === null ? 'no answer' : '✗ not right'} · ${spoken(o.secs)}</p>
            <h3>${esc(o.q.q)}</h3>
            ${o.q.part ? `<figure class="pic"><canvas data-part="${o.q.part}" role="img" aria-label="A picture of the brain with one part in blue. ${esc(practicePart(o.q.part).where)}"></canvas></figure>` : ''}
            <ul class="opts-list">${d.places[o.q.id]!.map((i) => `<li class="opt ${i === 0 ? 'is-right' : i === o.pick ? 'is-wrong' : ''}"><span>${esc(texts[i]!)}</span><span class="mark">${i === 0 ? (o.ok ? '✓ your answer' : '✓ right answer') : i === o.pick ? '✗ your answer' : ''}</span></li>`).join('')}</ul>
            <p class="because">${esc(o.q.explain)}</p>
            ${l ? `<p class="small"><a href="${l.href}" target="_blank" rel="noopener">Read lesson ${l.n}, ${esc(l.title)} (new tab)</a></p>` : ''}
          </article>`;
        })
        .join('')}`;
    this.all<HTMLInputElement>('input[name="show"]').forEach((r) =>
      r.addEventListener('change', () => {
        this.show = r.value as typeof this.show;
        this.questionsTab();
        this.$(`input[name="show"][value="${this.show}"]`).focus();
      }),
    );
    this.reviewPictures();
  }
  private reviewPictures(): void {
    if (this.$('.tab.questions').hidden) return;
    this.all<HTMLCanvasElement>('.rev canvas').forEach((cv) => {
      const id = cv.dataset.part!;
      void BrainShot.load(practicePart(id).shot).then((shot) => cv.isConnected && shot.draw(cv, [{ id, color: MARK, find: true }], this.line));
    });
  }
  private see(n: number): void {
    if (this.show !== 'all') {
      this.show = 'all';
      this.questionsTab();
    }
    this.tab('questions');
    const el = this.$(`#q${n}`);
    el.scrollIntoView({ block: 'start', behavior: this.still ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }
}

if (!customElements.get('nc-exam')) customElements.define('nc-exam', ExamElement);
