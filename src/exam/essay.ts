import { askCss } from '../practice/ask-css';
import { esc, HELP, PracticeElement } from '../practice/base';
import { shuffle } from '../practice/quiz-model';
import { dayOf, DRAFTS, load, update } from '../practice/store';
import { kindLine, Marking, markCss, question } from './mark';
import { checkPlan, clock, words } from './model';
import { TRAINER } from './trainer';
import { ESSAY_KINDS, MARKS, type EssayKind, type ExamId, type Trained } from './types';

/**
 * <nc-essay course="{…}">: one essay in four steps. Choose the ideas, write, mark it yourself, compare with a good answer.
 * Address: ?essay=t-phantom opens one of them.
 */

const STEPS = ['plan', 'write', 'mark'] as const;
type Step = (typeof STEPS)[number];
const STEP_NAMES: Record<Step, string> = { plan: 'Plan', write: 'Write', mark: 'Compare' };
const find = (id: string): Trained | undefined => TRAINER.find((t) => t.essay.id === id)?.essay;
/** In the real exam, there are about 15 minutes for each essay */
const MINUTES = 15;

interface Draft {
  id: string;
  plan: string[];
  text: string;
  secs: number;
  /** When it was last changed */
  at: number;
}

export class EssayElement extends PracticeElement {
  private essay: Trained | null = null;
  private ideas: string[] = [];
  private plan: string[] = [];
  private checked = false;
  private marked = false;
  private text = '';
  private secs = 0;
  private timer = 0;
  private last = 0;

  protected extraCss(): string {
    return askCss + markCss + /* css */ `
      .kinds { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.6rem; margin: 0.8rem 0 0; padding: 0; list-style: none; }
      .kinds li { padding: 0.7rem 0.9rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); }
      .kinds h3 { margin: 0; }
      .kinds p { margin: 0.2rem 0 0; }
      .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: 0.7rem; margin: 0.6rem 0 1.2rem; }
      .cards button { display: grid; grid-template-columns: 1fr; justify-items: start; align-content: start; gap: 0.15rem; padding: 0.8rem 1rem; border-radius: var(--radius); text-align: left; white-space: normal; font-weight: 400; }
      .cards b { font-family: var(--font-display); font-size: 1.1em; line-height: 1.25; }
      .cards .kind { margin: 0; }
      .steps { display: flex; flex-wrap: wrap; gap: 0.3rem 1.2rem; list-style: none; margin: 0 0 1rem; padding: 0; color: var(--text-muted); font-size: 0.92em; }
      .steps li { display: flex; align-items: center; gap: 0.45rem; }
      .steps [aria-current] { color: var(--text); font-weight: 700; }
      .steps [aria-current] .no { background: var(--accent); color: var(--accent-ink); }
      @container (max-width: 520px) { .top { flex-wrap: wrap; } .steps { margin: 0; } }
      .sit h2:focus { outline: none; }
      .plan-list { display: grid; gap: 0.5rem; }
      .plan-list .opt[disabled] { cursor: default; }
      .why { grid-column: 2 / -1; font-size: 0.9em; color: var(--text-muted); }
      .good-order { margin: 0.4rem 0 0; padding-left: 1.4rem; }
      .good-order li { margin: 0.2rem 0; }
      .writing { display: grid; gap: 1rem 1.4rem; }
      @container (min-width: 780px) { .writing { grid-template-columns: 1fr 17rem; } }
      .lab { display: block; font-family: var(--font-display); font-weight: 700; font-size: 1.1em; margin-bottom: 0.4rem; }
      .writing textarea { min-height: 24rem; }
      .side { align-self: start; border: 1px solid var(--border); border-radius: var(--radius); padding: 0.8rem 1rem; }
      .side h3 { font-size: 1em; margin-bottom: 0.3rem; }
      .side ol { margin: 0; padding-left: 1.3rem; }
      .side li { margin: 0.25rem 0; }
      .under { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.2rem 1rem; margin: 0.4rem 0 0; }
      .best { color: var(--text-muted); font-size: 0.86em; }
      .foot { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1.2rem; }
    `;
  }

  protected build(): void {
    const kinds = Object.keys(ESSAY_KINDS) as EssayKind[];
    this.add(`
      <div class="home">
        <section class="panel unfinished" aria-labelledby="un-h" hidden>
          <h2 id="un-h">Your essay is still open</h2><p class="un-text"></p>
          <div class="row"><button type="button" class="primary resume">Continue</button><button type="button" class="drop">Throw it away</button></div>
        </section>
        <section class="panel" aria-labelledby="which-h">
          <h2 id="which-h">Choose an essay</h2>
          <p>First you plan, then you write, and then you mark your own answer with a list. In the exam, you have about ${MINUTES} minutes for each essay.</p>
          ${(['midterm', 'final'] as ExamId[]).map((x) => `<h3>For the ${x}</h3><div class="cards">${TRAINER.filter((t) => t.exam === x).map(({ essay: e }) => `<button type="button" data-essay="${e.id}">${kindLine(e)}<b>${esc(e.title)}</b><span class="small muted">${e.lessons.length > 1 ? 'Lessons' : 'Lesson'} ${e.lessons.join(', ').replace(/, ([^,]*)$/, ' and $1')}</span><span class="best"></span></button>`).join('')}</div>`).join('')}
        </section>
        <section class="panel" aria-labelledby="kinds-h">
          <h2 id="kinds-h">Four kinds of questions</h2>
          <p>Find out first what kind of question you have. Most marks are lost by good answers to another question.</p>
          <ul class="kinds">${kinds.map((k) => `<li><h3>${ESSAY_KINDS[k].name}</h3><p><em>${ESSAY_KINDS[k].ask}</em></p><p class="small">${ESSAY_KINDS[k].how}</p></li>`).join('')}</ul>
        </section>
        ${this.dataPanel()}
      </div>
      <section class="panel sit" hidden aria-label="Essay trainer">
        <div class="top"><ol class="steps">${STEPS.map((s, i) => `<li data-step="${s}"><span class="no" aria-hidden="true">${i + 1}</span>${STEP_NAMES[s]}</li>`).join('')}</ol><button type="button" class="stop">Back to the list</button></div>
        ${HELP}
        <div class="intro"></div>
        <div class="step"></div>
      </section>
      <div class="end" hidden></div>`);
    this.wireData();
    this.all<HTMLElement>('[data-essay]').forEach((b) => b.addEventListener('click', () => this.start(b.dataset.essay)));
    this.listen('.stop', 'click', () => this.leave());
    this.listen('.drop', 'click', () => {
      this.drop(this.newest()?.id);
      this.refresh();
    });
    this.listen('.resume', 'click', () => this.start(this.newest()?.id));
    addEventListener('pagehide', () => this.save());
    const asked = new URLSearchParams(location.search).get('essay');
    if (asked) queueMicrotask(() => this.start(asked));
  }

  protected refresh(): void {
    const { essays } = load();
    const open = this.stored();
    const far = (d: Draft) => `${words(d.text)} ${words(d.text) === 1 ? 'word' : 'words'} so far`;
    this.all<HTMLElement>('[data-essay]').forEach((b) => {
      const [s, d] = [essays[b.dataset.essay!], open[b.dataset.essay!]];
      b.querySelector('.best')!.textContent = [d ? `Open: ${far(d)}` : '', s ? `Your last marks: ${s.marks} of ${MARKS}` : ''].filter(Boolean).join('. ');
    });
    const d = this.newest();
    this.$('.unfinished').hidden = !d;
    if (d) this.$('.un-text').textContent = `“${find(d.id)!.title}”, ${far(d)}.`;
  }

  // ---------- What is not finished ----------

  /** Every essay keeps its own text, so that a look at another one deletes nothing */
  private stored(): Record<string, Draft> {
    const out: Record<string, Draft> = {};
    try {
      const all = JSON.parse(localStorage.getItem(DRAFTS.essay) ?? '[]') as Draft[];
      for (const d of all) if (find(d.id) && typeof d.text === 'string' && Array.isArray(d.plan) && d.plan.every((x) => typeof x === 'string') && Number.isFinite(d.secs) && Number.isFinite(d.at)) out[d.id] = d;
    } catch {
      /* nothing there, or nothing that we can read */
    }
    return out;
  }
  private newest(): Draft | undefined {
    return Object.values(this.stored()).sort((a, b) => b.at - a.at)[0];
  }
  private write(all: Record<string, Draft>): void {
    try {
      if (Object.keys(all).length) localStorage.setItem(DRAFTS.essay, JSON.stringify(Object.values(all)));
      else localStorage.removeItem(DRAFTS.essay);
    } catch {
      /* this browser stores nothing */
    }
  }
  private drop(id = ''): void {
    const all = this.stored();
    delete all[id];
    this.write(all);
  }
  private save(): void {
    const e = this.essay;
    if (!e || !this.timer) return;
    if (!words(this.text)) this.drop(e.id);
    else this.write({ ...this.stored(), [e.id]: { id: e.id, plan: this.plan, text: this.text, secs: Math.round(this.secs), at: Date.now() } });
  }

  // ---------- The steps ----------

  private start(id = ''): void {
    const e = find(id);
    if (e) this.open(e, this.stored()[id]);
  }
  private open(e: Trained, from?: Draft): void {
    this.essay = e;
    this.ideas = shuffle([...e.use, ...e.leave.map(([t]) => t)], Math.random);
    this.plan = from ? from.plan.filter((x) => this.ideas.includes(x)) : [];
    this.text = from?.text ?? '';
    this.secs = from?.secs ?? 0;
    this.checked = false;
    this.$('.intro').innerHTML = `${kindLine(e)}<h2 tabindex="-1" id="et">${esc(e.title)}</h2>${question(e)}`;
    this.$('.sit .help').hidden = !e.lessons[0]!.startsWith('9.');
    this.turnTo('sit');
    this.step(from ? 'write' : 'plan');
    this.$('#et').focus({ preventScroll: true });
  }
  private leave(): void {
    this.save();
    this.finish();
    this.stopClock();
    this.essay = null;
    this.turnTo('home');
  }
  /** The text stays until the student has marked it and goes on, also if the page is closed before that */
  private finish(): void {
    if (this.marked) this.drop(this.essay?.id);
    this.marked = false;
  }
  private step(s: Step): void {
    this.all<HTMLElement>('.steps li').forEach((li) => (li.dataset.step === s ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current')));
    // The question stands above the plan and the text; for the marking it is folded away
    this.$('.intro .essay-q').hidden = s === 'mark';
    if (s === 'plan') this.planStep();
    else if (s === 'write') this.writeStep();
    else this.markStep();
  }

  private planStep(): void {
    const e = this.essay!;
    const kind = ESSAY_KINDS[e.kind];
    this.$('.step').innerHTML = `
      <p><strong>${kind.ask}</strong> ${kind.how}</p>
      <h3 style="margin-top:1.3rem">Which ideas belong in your answer?</h3>
      <p class="small muted">Click on them in the order in which you want to write. Some do not help with this question, so leave them out. Click again to take an idea back.</p>
      <div class="plan-list">${this.ideas.map((t, i) => `<button type="button" class="opt" data-idea="${i}"><span class="n" aria-hidden="true"></span><span><span class="visually-hidden at"></span>${esc(t)}</span><span class="mark"></span></button>`).join('')}</div>
      <div class="fb" tabindex="-1" hidden></div>
      <div class="foot"><button type="button" class="primary check">Check my plan</button><button type="button" class="to-write">Write without a plan</button></div>`;
    this.all<HTMLElement>('[data-idea]').forEach((b) =>
      b.addEventListener('click', () => {
        const t = this.ideas[Number(b.dataset.idea)]!;
        const at = this.plan.indexOf(t);
        if (at >= 0) this.plan.splice(at, 1);
        else this.plan.push(t);
        this.numbers();
        this.say(at >= 0 ? 'Taken back.' : `Number ${this.plan.length}.`);
      }),
    );
    this.listen('.check', 'click', () => this.checkIt());
    this.listen('.to-write', 'click', () => this.step('write'));
    this.numbers();
  }
  private numbers(): void {
    this.all<HTMLElement>('[data-idea]').forEach((b) => {
      const at = this.plan.indexOf(this.ideas[Number(b.dataset.idea)]!);
      b.classList.toggle('on', at >= 0);
      b.querySelector('.n')!.textContent = at >= 0 ? String(at + 1) : '';
      b.querySelector('.at')!.textContent = at >= 0 ? `Number ${at + 1}: ` : 'Not in your plan: ';
    });
    this.$<HTMLButtonElement>('.check').disabled = this.plan.length < 2;
    this.$('.to-write').textContent = this.plan.length ? 'Write with this plan' : 'Write without a plan';
  }
  private checkIt(): void {
    const e = this.essay!;
    const r = checkPlan(this.plan, e.use, e.leave.map(([t]) => t));
    this.checked = true;
    const why = new Map(e.leave);
    this.$('.plan-list').classList.add('done');
    this.all<HTMLButtonElement>('[data-idea]').forEach((b) => {
      const t = this.ideas[Number(b.dataset.idea)]!;
      const [mine, use] = [this.plan.includes(t), e.use.includes(t)];
      b.disabled = true;
      b.classList.add(mine === use ? 'is-right' : 'is-wrong');
      b.querySelector('.mark')!.textContent = mine === use ? '✓' : use ? '✗ belongs in it' : '✗ leave it out';
      if (!use) b.insertAdjacentHTML('beforeend', `<span class="why">${esc(why.get(t)!)}</span>`);
    });
    const head = !r.extra.length && !r.missing.length ? 'You chose exactly the right ideas' : `${e.use.length - r.missing.length} of ${e.use.length} ideas are in your plan`;
    const parts = [r.missing.length ? `${r.missing.length} ${r.missing.length === 1 ? 'idea is' : 'ideas are'} missing.` : '', r.extra.length ? `${r.extra.length} ${r.extra.length === 1 ? 'does' : 'do'} not help here.` : ''].filter(Boolean).join(' ');
    const fb = this.$('.fb');
    fb.className = `fb ${r.extra.length || r.missing.length ? 'bad' : 'good'}`;
    fb.innerHTML = `<h3>${head}</h3>${parts ? `<p>${parts}</p>` : ''}
      <p>${r.inOrder ? 'Your order leads the reader from one step to the next.' : 'Your order is different from ours. This is fine as long as each idea builds on the one before.'} This is one good order:</p>
      <ol class="good-order">${e.use.map((u) => `<li>${esc(u)}</li>`).join('')}</ol>`;
    fb.hidden = false;
    this.$('.check').hidden = true;
    const go = this.$('.to-write');
    go.textContent = 'Now write';
    go.classList.add('primary');
    fb.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: this.still ? 'auto' : 'smooth' });
  }

  private writeStep(): void {
    const e = this.essay!;
    const plan = this.checked ? e.use : this.plan;
    this.$('.step').innerHTML = `
      <div class="writing">
        <div><label for="text" class="lab">Your answer</label>
          <textarea id="text" placeholder="Whole sentences, as in the exam.">${esc(this.text)}</textarea>
          <p class="under small muted"><span class="n-words" role="status"></span><span class="spent" role="timer" aria-label="Time so far"></span></p>
        </div>
        <aside class="side" aria-label="Plan"><h3>${this.checked ? 'A good plan' : 'Your plan'}</h3>${plan.length ? `<ol class="small">${plan.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : '<p class="small muted">You write without a plan. Take a minute and note three words on paper.</p>'}
          <p class="small muted" style="margin:0.8rem 0 0">Answer a), b) and c) one after the other. One idea for each paragraph. After each sentence, ask: why?</p></aside>
      </div>
      <div class="foot"><button type="button" class="primary to-mark">I am finished</button><button type="button" class="to-plan">Back to the plan</button></div>`;
    const area = this.$<HTMLTextAreaElement>('#text');
    const count = () => {
      const n = words(this.text);
      this.$('.n-words').textContent = n ? `${n} ${n === 1 ? 'word' : 'words'}` : 'A good answer has about 200 to 300 words.';
    };
    area.addEventListener('input', () => {
      this.text = area.value;
      count();
      this.save();
    });
    this.listen('.to-mark', 'click', () => this.step('mark'));
    this.listen('.to-plan', 'click', () => {
      this.save();
      this.stopClock();
      this.step('plan');
    });
    count();
    clearInterval(this.timer);
    this.last = Date.now();
    this.timer = window.setInterval(() => this.tick(), 1000);
    this.tick();
  }
  private tick(): void {
    const now = Date.now();
    const gone = (now - this.last) / 1000;
    this.last = now;
    if (gone < 150) this.secs += gone;
    const el = this.root.querySelector('.spent');
    if (el) el.textContent = `${clock(this.secs)} of about ${MINUTES}:00`;
  }
  private stopClock(): void {
    clearInterval(this.timer);
    this.timer = 0;
  }

  private markStep(): void {
    const e = this.essay!;
    this.save();
    this.stopClock();
    this.marked = false;
    this.$('.step').innerHTML = `<div class="host"></div><div class="foot"><button type="button" class="again">Write it once more</button><button type="button" class="home-again">Choose another essay</button></div>`;
    new Marking(this.$('.host'), e, this.text, (marks) => {
      this.marked = true;
      update((p) => (p.essays[e.id] = { marks, last: dayOf() }));
    });

    this.listen('.again', 'click', () => {
      this.finish();
      // A second try from memory teaches more than repairing the first one
      this.text = '';
      this.secs = 0;
      this.step('write');
      this.$('#text').focus();
    });
    this.listen('.home-again', 'click', () => this.leave());
    this.$('#et').focus({ preventScroll: true });
    if (this.getBoundingClientRect().top < 0) this.scrollIntoView({ block: 'start', behavior: this.still ? 'auto' : 'smooth' });
  }
}

if (!customElements.get('nc-essay')) customElements.define('nc-essay', EssayElement);
