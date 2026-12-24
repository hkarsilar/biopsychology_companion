import { esc, PracticeElement, type Lesson } from '../practice/base';
import { dayOf, load, update, type ExamName, type Progress } from '../practice/store';
import { calendar, dayName, enough, fromQuiz, makePlan, minutesOf, weekday, type Input, type Plan, type Task } from './plan-model';

/**
 * <nc-planner course quiz cards exam>: a study plan from today to the exam. It is made anew each time the page opens,
 * from the exam date, the free days and what was read and repeated until now.
 */

const WEEK: [number, string][] = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun'],
];
const HOW_LONG = [30, 45, 60, 90, 120];
const SHOWN = 7;
const NTH = ['first', 'second', 'third'];

export class PlannerElement extends PracticeElement {
  private plan: Plan = { days: [], left: [] };
  private everything = false;

  protected extraCss(): string {
    return /* css */ `
      .panel fieldset { border: 0; padding: 0; margin: 0 0 1rem; }
      .panel legend { padding: 0; }
      .when { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.9rem; margin: 0 0 1rem; }
      .when label { font-family: var(--font-display); font-weight: 700; }
      .when input { min-height: 2.5rem; padding: 0.2rem 0.7rem; border: 1px solid var(--border-strong); border-radius: var(--radius-s); background: var(--surface-2); }
      .known summary { cursor: pointer; font-weight: 700; }
      .known > div { margin-top: 0.8rem; }
      .today { border-color: var(--accent); }
      .head { margin-bottom: 0.3rem; align-items: baseline; }
      .head h2 { margin: 0; }
      .todo { list-style: none; margin: 0.8rem 0 0; padding: 0; display: grid; gap: 0.45rem; }
      .todo li { display: grid; grid-template-columns: 1.6rem 1fr auto; align-items: center; gap: 0.1rem 0.7rem; padding: 0.6rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); }
      .todo li.done { border-color: var(--good); background: color-mix(in srgb, var(--good) 10%, transparent); }
      .todo input { width: 1.3rem; height: 1.3rem; margin: 0; accent-color: var(--accent); }
      .todo .tick { color: var(--good); font-weight: 700; text-align: center; }
      .todo .wait { width: 1.1rem; height: 1.1rem; border: 2px dashed var(--border-strong); border-radius: 50%; justify-self: center; }
      .todo b { font-weight: 600; }
      .todo small { grid-column: 2 / -1; color: var(--text-muted); font-size: 0.86em; line-height: 1.4; }
      .todo .min { grid-row: 1; grid-column: 3; font-family: var(--font-mono); font-size: 0.85em; color: var(--text-muted); }
      .short, .long { margin: 1rem 0 0; }
      .map svg { display: block; width: 100%; height: auto; overflow: visible; }
      .map text { font-family: var(--font-mono); font-size: 11px; fill: var(--text-muted); }
      .map .r { fill: var(--accent); }
      .map .o { fill: var(--surface); stroke: var(--accent); stroke-width: 1.5; }
      .map .line { stroke: var(--border); }
      .map .now { stroke: var(--text); stroke-width: 1.5; }
      .map .end { stroke: var(--bad); stroke-width: 3; }
      .map .mock { fill: color-mix(in srgb, var(--warn) 30%, transparent); }
      .legend i.sq { background: var(--accent); border-radius: 2px; }
      .legend i.c { background: var(--accent); border-radius: 50%; }
      .legend i.p { border: 1.5px solid var(--accent); border-radius: 50%; }
      .legend i.m { background: color-mix(in srgb, var(--warn) 30%, transparent); }
      .legend i.e { width: 3px; background: var(--bad); }
      .next { list-style: none; margin: 1.2rem 0 0; padding: 0; }
      .next li { display: grid; gap: 0 1rem; padding: 0.55rem 0; border-top: 1px solid var(--border); }
      @container (min-width: 620px) { .next li { grid-template-columns: 9.5rem 1fr; } }
      .next .d { font-weight: 600; }
      .next .d { white-space: nowrap; }
      .next .d span { font-weight: 400; font-family: var(--font-mono); font-size: 0.85em; color: var(--text-muted); margin-left: 0.4rem; }
      .next p { margin: 0; }
    `;
  }

  protected build(): void {
    const e = new URLSearchParams(location.search).get('exam');
    if (e === 'midterm' || e === 'final') update((p) => (p.plan.exam = e));
    this.add(`
      <section class="panel setup" aria-labelledby="set-h">
        <h2 id="set-h">Your exam and your time</h2>
        <fieldset><legend>Which exam?</legend><div class="seg">${this.course.exams.map((x) => `<label><input type="radio" name="exam" value="${x.id}" />${x.id === 'final' ? 'Final' : 'Midterm'} <span class="small muted">(${x.lessons.length} lessons)</span></label>`).join('')}</div></fieldset>
        <div class="when"><label for="date">The day of the exam</label><input type="date" id="date" /><span class="small muted">The dates are on Brightspace.</span></div>
        <fieldset><legend>On which days do you have time?</legend><div class="seg">${WEEK.map(([d, n]) => `<label><input type="checkbox" name="day" value="${d}" />${n}</label>`).join('')}</div></fieldset>
        <fieldset><legend>How long on such a day, at most?</legend><div class="seg">${HOW_LONG.map((m) => `<label><input type="radio" name="min" value="${m}" />${m} min</label>`).join('')}</div></fieldset>
        <details class="known"><summary>What have you read already?</summary><div>${this.chooser()}</div></details>
      </section>
      <section class="panel today" aria-labelledby="to-h" hidden>
        <div class="head"><h2 id="to-h">Today</h2><span class="small muted sum"></span></div>
        <p class="lead muted"></p>
        <ul class="todo"></ul>
        <p class="long small muted" hidden></p>
        <p class="short callout" hidden></p>
      </section>
      <section class="panel all" aria-labelledby="all-h" hidden>
        <h2 id="all-h">Until the exam</h2>
        <p class="muted">Each row is a lesson. The gaps between the repeats grow, because a memory that was refreshed lasts longer. If you miss a day, the plan moves by itself.</p>
        <figure class="map"><div class="chart"></div>
          <figcaption><span class="legend"><span><i class="sq"></i>read</span><span><i class="c"></i>repeat from memory</span><span><i class="p"></i>still to come</span><span><i class="m"></i>mock exam</span><span><i class="e"></i>the exam</span></span></figcaption></figure>
        <ol class="next"></ol>
        <div class="row"><button type="button" class="more"></button><button type="button" class="ics">Put it into my calendar</button><span class="small muted ics-note" role="status"></span></div>
      </section>
      ${this.dataPanel()}`);
    this.wireData();
    this.wireKnown();
    this.all<HTMLInputElement>('input[name="exam"]').forEach((r) => r.addEventListener('change', () => this.set((p) => (p.plan.exam = r.value as ExamName))));
    this.all<HTMLInputElement>('input[name="min"]').forEach((r) => r.addEventListener('change', () => this.set((p) => (p.plan.minutes = Number(r.value)))));
    this.all<HTMLInputElement>('input[name="day"]').forEach((r) => r.addEventListener('change', () => this.set((p) => (p.plan.days = this.all<HTMLInputElement>('input[name="day"]:checked').map((x) => Number(x.value))))));
    this.listen('#date', 'change', () => {
      const v = this.$<HTMLInputElement>('#date').value;
      this.set((p) => {
        if (v) p.dates[p.plan.exam] = v;
        else delete p.dates[p.plan.exam];
      });
    });
    this.listen('.todo', 'change', (ev) => {
      const box = ev.target as HTMLInputElement;
      this.tick(box.dataset.kind as Task['kind'], box.dataset.n!, box.checked);
      this.all<HTMLInputElement>('.todo input').find((x) => x.dataset.n === box.dataset.n && x.dataset.kind === box.dataset.kind)?.focus();
    });
    this.listen('.more', 'click', () => {
      this.everything = !this.everything;
      this.list();
    });
    this.listen('.ics', 'click', () => this.save());
    new ResizeObserver(() => this.chart()).observe(this.$('.chart'));
    // A page that stays open over midnight, or comes back from a quiz in another tab
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && this.refresh());
  }

  /** The list of lessons shows what was read. A tick here means "before today": what you read today is on the list of today. */
  private wireKnown(): void {
    const known = (lessons: string[], on: boolean) =>
      this.set(({ plan }) => {
        for (const n of lessons) {
          if (on) plan.read[n] ??= dayOf() - 1;
          else {
            delete plan.read[n];
            delete plan.reps[n];
          }
        }
      });
    const all = this.lessons.map((l) => l.n);
    this.all<HTMLElement>('.known [data-quick]').forEach((b) => {
      const id = b.dataset.quick!;
      const own = this.course.exams.find((e) => e.id === id)?.lessons ?? all;
      b.addEventListener('click', () => known(own, id !== 'none'));
    });
    this.all<HTMLInputElement>('.known .chap input').forEach((i) => i.addEventListener('change', () => known(this.course.chapters.find((c) => c.n === Number(i.value))!.lessons.map((l) => l.n), i.checked)));
    this.all<HTMLInputElement>('.known .lessons input').forEach((i) => i.addEventListener('change', () => known([i.value], i.checked)));
  }

  private set(change: (p: Progress) => void): void {
    update(change);
    this.refresh();
  }
  private tick(kind: Task['kind'], n: string, on: boolean): void {
    const today = dayOf();
    this.set(({ plan }) => {
      if (kind === 'read') {
        if (on) plan.read[n] = today;
        else delete plan.read[n];
      } else plan.reps[n] = on ? [...(plan.reps[n] ?? []), today] : (plan.reps[n] ?? []).filter((d) => d !== today);
    });
    this.say(on ? 'Done.' : 'Not done.');
  }

  private get exam(): { id: ExamName; date?: string; day: number; lessons: Lesson[] } {
    const { plan, dates } = load();
    const date = dates[plan.exam];
    const own = this.course.exams.find((e) => e.id === plan.exam)?.lessons ?? [];
    return { id: plan.exam, date, day: date ? Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000) : NaN, lessons: own.map((n) => this.lesson(n)!).filter(Boolean) };
  }

  protected refresh(): void {
    // A quiz about a lesson is a repeat, so it ticks itself
    const quiz = Object.entries(fromQuiz(load().quiz));
    const p = update(({ plan }) => {
      for (const [n, days] of quiz) plan.reps[n] = [...new Set([...(plan.reps[n] ?? []), ...days])].sort((a, b) => a - b);
    });
    this.chosen = new Set(this.lessons.filter((l) => l.n in p.plan.read).map((l) => l.n));
    this.showChooser((lessons) => {
      const n = lessons.filter((l) => this.chosen.has(l)).length;
      return { parts: [[n / lessons.length, 'var(--good)']], text: `${n} of ${lessons.length} read` };
    });
    this.all<HTMLInputElement>('input[name="exam"]').forEach((r) => (r.checked = r.value === p.plan.exam));
    this.all<HTMLInputElement>('input[name="min"]').forEach((r) => (r.checked = Number(r.value) === p.plan.minutes));
    this.all<HTMLInputElement>('input[name="day"]').forEach((r) => (r.checked = p.plan.days.includes(Number(r.value))));
    const x = this.exam;
    const input = this.$<HTMLInputElement>('#date');
    if (input.value !== (x.date ?? '')) input.value = x.date ?? '';

    const today = dayOf();
    const ready = Number.isFinite(x.day);
    this.$('.today').hidden = !ready;
    const ahead = ready && x.day > today && p.plan.days.length > 0;
    this.$('.all').hidden = !ahead;
    if (!ready) return;
    const from: Input = {
      today,
      exam: x.day,
      lessons: x.lessons,
      days: p.plan.days,
      minutes: p.plan.minutes,
      read: p.plan.read,
      reps: p.plan.reps,
      mocks: p.exams.filter((e) => e.exam === x.id).map((e) => dayOf(new Date(e.at))),
      cards: Object.values(p.cards).some((c) => c.last === today),
      mixed: new Set(Object.entries(p.quiz).filter(([, q]) => q.last === today).map(([id]) => id.split('-')[0])).size >= 3,
    };
    this.plan = makePlan(from);
    this.now(from);
    if (!ahead) return;
    this.chart();
    this.list();
  }

  // ---------- Today ----------

  private now(i: Input): void {
    const togo = i.exam - i.today;
    const day = this.plan.days.find((d) => d.day === i.today);
    const lead = this.$('.lead');
    const todo = this.$('.todo');
    this.$('.sum').textContent = '';
    todo.innerHTML = '';
    this.$('.short').hidden = true;
    const long = this.$('.long');
    long.hidden = !day || minutesOf(day) <= i.minutes + 10 || day.tasks.every((t) => t.done);
    long.textContent = `This is more than your ${i.minutes} minutes, because one task does not fit into them. You can stop in the middle and go on next time. Tick it when you have finished.`;
    if (togo < 0) lead.textContent = 'This exam is over. We hope that it went well. Fill in a new date when the next one comes.';
    else if (togo === 0) lead.textContent = 'The exam is today. Close this page, drink some water, and trust what you have done. Good luck!';
    else if (!i.days.length) lead.textContent = 'Choose at least one day of the week, and your plan appears here.';
    else if (!day) {
      const next = this.plan.days[0];
      lead.textContent = next ? `Today is a free day. You go on on ${dayName(next.day, true)}.` : `The exam is in ${togo} ${togo === 1 ? 'day' : 'days'}, and none of your study days is before it. Choose more days if you can.`;
    } else {
      const open = day.tasks.filter((t) => !t.done);
      lead.textContent = `${togo === 1 ? 'The exam is tomorrow. Nothing new today: repeat a little, and go to bed early.' : `${togo} days to go.`}${open.length ? '' : ' You have done everything for today. Close the laptop.'}`;
      this.$('.sum').textContent = open.length ? `about ${open.reduce((s, t) => s + t.minutes, 0)} minutes` : '';
      todo.innerHTML = day.tasks.map((t) => this.task(t)).join('');
    }
    if (this.plan.left.length && togo > 0 && i.days.length) {
      const n = this.plan.left.length;
      const m = enough(i);
      const s = this.$('.short');
      s.hidden = false;
      s.innerHTML = `<strong>${n} ${n === 1 ? 'lesson does' : 'lessons do'} not fit in.</strong> ${m ? `With ${m} minutes on each of your days, all of them would.` : 'More days would help more than longer ones.'} If you cannot do that, start with the <a href="${this.link('quiz')}?exam=${this.exam.id}">quizzes</a>, and read only the lessons in which you miss a lot. This is not ideal, but it is the best use of little time.`;
    }
  }
  private link(to: 'quiz' | 'cards' | 'exam'): string {
    return this.getAttribute(to) ?? '';
  }
  private task(t: Task): string {
    const l = t.lesson ? this.lesson(t.lesson)! : null;
    const [title, more, href] =
      t.kind === 'read'
        ? [`Read ${l!.n} ${l!.title}`, 'Predict before you press play, and answer the questions at the end.', l!.href]
        : t.kind === 'repeat'
          ? [`Repeat ${l!.n} ${l!.title}`, `The ${NTH[t.nth ?? 0] ?? 'next'} time. Say first what you remember, then take a short quiz. It ticks itself after three questions.`, `${this.link('quiz')}?lesson=${l!.n}`]
          : t.kind === 'mock'
            ? ['Take a mock exam', 'Half an exam, and then your essays with the checklist. It ticks itself when you hand it in.', `${this.link('exam')}?exam=${this.exam.id}`]
            : t.kind === 'mix'
              ? ['A quiz about everything', 'Questions from all lessons, mixed. It ticks itself when you have answered questions from three lessons.', `${this.link('quiz')}?exam=${this.exam.id}`]
              : ['Flashcards that are due', 'Stop after five minutes. It ticks itself after the first card.', `${this.link('cards')}?exam=${this.exam.id}`];
    const box =
      t.kind === 'read' || t.kind === 'repeat'
        ? `<input type="checkbox" data-kind="${t.kind}" data-n="${l!.n}" aria-label="Done: ${esc(title)}" ${t.done ? 'checked' : ''} />`
        : t.done
          ? '<span class="tick"><span aria-hidden="true">✓</span><span class="visually-hidden">Done</span></span>'
          : '<span class="wait" aria-hidden="true"></span>';
    return `<li class="${t.done ? 'done' : ''}">${box}<b><a href="${href}">${esc(title)}</a></b><small>${more}</small><span class="min">${t.minutes} min</span></li>`;
  }

  // ---------- Until the exam ----------

  private chart(): void {
    const box = this.$('.chart');
    const w = Math.round(box.clientWidth);
    const p = load().plan;
    const { day: exam, lessons } = this.exam;
    if (!w || !Number.isFinite(exam) || !this.plan.days.length) return;
    const today = dayOf();
    // What happened in the last four weeks belongs to the picture
    const past = lessons.flatMap((l) => (l.n in p.read ? [p.read[l.n]!, ...(p.reps[l.n] ?? [])] : [])).filter((d) => d >= today - 28);
    const from = Math.min(today, ...past);
    const [left, top, row] = [34, 20, 15];
    const step = (w - left - 8) / (exam - from + 1);
    const x = (d: number) => left + (d - from + 0.5) * step;
    const h = top + lessons.length * row + 6;
    const r = Math.min(4.6, Math.max(2.2, step * 0.42));
    let out = '';
    for (const d of this.plan.days) if (d.tasks.some((t) => t.kind === 'mock')) out += `<rect class="mock" x="${(x(d.day) - Math.max(4, step / 2)).toFixed(1)}" y="${top - 4}" width="${Math.max(8, step).toFixed(1)}" height="${h - top}" rx="2" />`;
    // A date below every Monday, as far as there is room
    let lastLabel = -99;
    for (let d = from; d < exam; d++)
      if (weekday(d) === 1) {
        out += `<path class="line" d="M${x(d).toFixed(1)} ${top - 4}V${h}" />`;
        if (x(d) - lastLabel > 58 && x(d) < w - 70) {
          out += `<text x="${x(d).toFixed(1)}" y="11" text-anchor="middle">${dayName(d).slice(4)}</text>`;
          lastLabel = x(d);
        }
      }
    out += `<path class="now" d="M${x(today).toFixed(1)} ${top - 4}V${h}" /><path class="end" d="M${x(exam).toFixed(1)} ${top - 4}V${h}" /><text x="${w}" y="11" text-anchor="end">exam</text>`;
    const mark = (kind: 'read' | 'repeat', d: number, y: number, done: boolean) => {
      const c = done ? 'r' : 'o';
      return kind === 'read' ? `<rect class="${c}" x="${(x(d) - r).toFixed(1)}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="1.5" />` : `<circle class="${c}" cx="${x(d).toFixed(1)}" cy="${y}" r="${r}" />`;
    };
    lessons.forEach((l, i) => {
      const y = top + i * row + row / 2;
      out += `<text x="0" y="${y + 4}">${l.n}</text>`;
      const own = this.plan.days.flatMap((d) => d.tasks.filter((t) => t.lesson === l.n && !t.done).map((t) => ({ kind: t.kind as 'read' | 'repeat', d: d.day })));
      if (l.n in p.read && p.read[l.n]! >= from) out += mark('read', p.read[l.n]!, y, true);
      if (l.n in p.read) for (const d of p.reps[l.n] ?? []) if (d >= from && d !== p.read[l.n]) out += mark('repeat', d, y, true);
      for (const t of own) out += mark(t.kind, t.d, y, false);
    });
    const read = lessons.filter((l) => l.n in p.read).length;
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="A calendar with a row for each of the ${lessons.length} lessons. ${read} are read. The days are listed below.">${out}</svg>`;
  }

  private list(): void {
    const later = this.plan.days.filter((d) => d.day > dayOf());
    const shown = this.everything ? later : later.slice(0, SHOWN);
    const names = (ts: Task[]) => ts.map((t) => `<a href="${t.kind === 'read' ? this.lesson(t.lesson!)!.href : `${this.link('quiz')}?lesson=${t.lesson}`}" title="${esc(this.lesson(t.lesson!)!.title)}">${t.lesson}</a>`).join(', ');
    this.$('.next').innerHTML = shown
      .map((d) => {
        const of = (k: Task['kind']) => d.tasks.filter((t) => t.kind === k);
        const parts = [of('mock').length ? `<a href="${this.link('exam')}?exam=${this.exam.id}">mock exam</a>` : '', of('read').length ? `read ${names(of('read'))}` : '', of('repeat').length ? `repeat ${names(of('repeat'))}` : '', of('mix').length ? `<a href="${this.link('quiz')}?exam=${this.exam.id}">quiz about everything</a>` : '', 'flashcards'].filter(Boolean).join(' · ');
        // The first letter of the text, which may stand inside a link
        return `<li><span class="d">${dayName(d.day)}<span>${minutesOf(d)} min</span></span><p>${parts.replace(/^(<[^>]*>)?[a-z]/, (s) => s.slice(0, -1) + s.slice(-1).toUpperCase())}</p></li>`;
      })
      .join('');
    const more = this.$('.more');
    more.hidden = later.length <= SHOWN;
    more.textContent = this.everything ? 'Show only the next week' : `Show all ${later.length} days`;
  }

  private save(): void {
    const name = (t: Task) => (t.kind === 'cards' ? 'Flashcards' : t.kind === 'mix' ? 'A quiz about everything' : t.kind === 'mock' ? 'Mock exam' : `${t.kind === 'read' ? 'Read' : 'Repeat'} ${t.lesson} ${this.lesson(t.lesson!)!.title}`);
    const x = this.exam;
    const text = calendar(this.plan, name, { day: x.day, title: `Biopsychology: ${x.id} exam` });
    const href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = href;
    a.download = `biopsychology-${x.id}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    this.$('.ics-note').textContent = `Saved as ${a.download}. Open it with your calendar. The plan here still moves when you miss a day, the calendar does not.`;
  }
}

if (!customElements.get('nc-planner')) customElements.define('nc-planner', PlannerElement);
