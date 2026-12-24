import { uiCss } from '../sims/shared/ui-css';
import { prefersReducedMotion } from '../sims/shared/settings';
import { canStore, FILE_NAME, forget, fromFile, toFile } from './store';

export interface Lesson {
  n: string;
  title: string;
  href: string;
  objectives: number[];
  /** How long it takes to read */
  minutes: number;
}
/** What the practice pages know about the course; the page puts it in the `course` attribute. */
export interface CourseData {
  chapters: { n: number; title: string; lessons: Lesson[] }[];
  exams: { id: string; title: string; note: string; lessons: string[] }[];
}

const css = /* css */ `
:host { margin: 1.5rem 0 0; --sim-font: 1rem; scroll-margin-top: 4.5rem; }
.table { max-width: 44rem; margin-inline: auto; }
h2, h3 { font-family: var(--font-display); line-height: 1.2; margin: 0 0 0.6rem; }
h2 { font-size: 1.35em; }
h3 { font-size: 1.1em; }
p { margin: 0 0 0.7rem; }
a { color: var(--accent); text-underline-offset: 0.18em; }
.panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l, 20px); box-shadow: var(--shadow); padding: 1.1rem 1.2rem 1.2rem; margin: 0 0 1.2rem; }
.muted { color: var(--text-muted); }
.small { font-size: 0.88em; }
.quick { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; }
.chapters { display: grid; grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr)); gap: 0.55rem; }
.chap { display: grid; grid-template-columns: auto 1fr; gap: 0.1rem 0.6rem; align-items: center; padding: 0.6rem 0.8rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); cursor: pointer; }
.chap:hover { border-color: var(--accent); }
.chap:has(input:checked), .chap:has(input:indeterminate) { border-color: var(--accent); background: var(--accent-soft); }
.chap:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
.chap input { width: 1.15rem; height: 1.15rem; accent-color: var(--accent); margin: 0; }
.chap b { font-family: var(--font-display); line-height: 1.2; }
.chap .meter, .chap small { grid-column: 2; }
.chap small { color: var(--text-muted); font-size: 0.82em; }
.meter { display: flex; height: 6px; border-radius: 3px; overflow: hidden; background: var(--surface-3); }
.meter i { display: block; height: 100%; }
.lessons { margin-top: 0.8rem; }
.lessons summary { cursor: pointer; font-weight: 700; }
.lessons .seg { margin-top: 0.6rem; }
.go { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1rem; margin-top: 1.1rem; }
.go .primary { font-size: 1.08em; padding: 0.55rem 1.3rem; }
.opts { display: flex; flex-wrap: wrap; gap: 0.7rem 1.6rem; margin-top: 1rem; }
.opts fieldset { border: 0; padding: 0; }
.opts legend { padding: 0; }
.bar { height: 8px; border-radius: 4px; background: var(--surface-3); overflow: hidden; margin: 0 0 1rem; }
.bar i { display: block; height: 100%; background: var(--accent); border-radius: 4px; transition: width 0.3s; }
.still .bar i { transition: none; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem 1rem; margin-bottom: 0.6rem; }
.top .row { margin: 0; flex: none; }
.top .where { min-width: 0; }
.top button { flex: none; }
@media (hover: none) and (pointer: coarse) { .keys { display: none; } }
.data .row { margin-top: 0.7rem; }
.warn { border-left: 4px solid var(--warn); padding-left: 0.7rem; }
input[type='file'] { display: none; }
.help { padding: 0.5rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 1rem; }
`;

/** Shown with questions about depression */
export const HELP = `<p class="help small" hidden>If this topic is about you, or about somebody you love: you can skip it. In the Netherlands, you can call <a href="tel:113">113</a> or <a href="tel:08000113">0800-0113</a> day and night, free. For other countries, see <a href="https://findahelpline.com/">findahelpline.com</a>.</p>`;

let sheets: CSSStyleSheet[] | null = null;

/** Shared parts of the two practice tools: styles, small helpers, choosing lessons, and saving progress to a file. */
export abstract class PracticeElement extends HTMLElement {
  protected root: ShadowRoot;
  protected course!: CourseData;
  protected chosen = new Set<string>();
  private live!: HTMLElement;
  private built = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  protected abstract extraCss(): string;
  protected abstract build(): void;
  /** Called when the choice of lessons or the stored progress changed */
  protected abstract refresh(): void;

  connectedCallback(): void {
    if (this.built) return;
    this.built = true;
    try {
      const [a, b] = (sheets ??= [new CSSStyleSheet(), new CSSStyleSheet()]);
      a.replaceSync(uiCss);
      b.replaceSync(css + this.extraCss());
      this.root.adoptedStyleSheets = [a, b];
    } catch {
      const style = document.createElement('style');
      style.textContent = uiCss + css + this.extraCss();
      this.root.append(style);
    }
    this.course = JSON.parse(this.getAttribute('course') ?? '{"chapters":[],"exams":[]}') as CourseData;
    this.fromAddress();
    this.build();
    this.live = document.createElement('div');
    this.live.className = 'visually-hidden';
    this.live.setAttribute('aria-live', 'polite');
    this.root.append(this.live);
    this.refresh();
    this.setAttribute('ready', '');
  }

  protected get still(): boolean {
    return prefersReducedMotion();
  }
  protected say(text: string): void {
    this.live.textContent = text;
  }
  protected add(markup: string): void {
    const tpl = document.createElement('template');
    tpl.innerHTML = markup;
    this.root.append(tpl.content);
  }
  protected $<T extends HTMLElement = HTMLElement>(sel: string): T {
    const el = this.root.querySelector<T>(sel);
    if (!el) throw new Error(`Missing ${sel}`);
    return el;
  }
  protected all<T extends HTMLElement = HTMLElement>(sel: string): T[] {
    return [...this.root.querySelectorAll<T>(sel)];
  }
  protected listen(sel: string, ev: string, fn: (e: Event) => void): void {
    this.$(sel).addEventListener(ev, fn);
  }

  /** Show one of the three views: the start page, the practice itself, or the end. */
  protected turnTo(view: 'home' | 'sit' | 'end'): void {
    for (const v of ['home', 'sit', 'end']) this.$(`.${v}`).hidden = v !== view;
    if (view === 'home') this.refresh();
    const r = this.getBoundingClientRect();
    // On a phone, the title of the page would push the practice off the screen
    if (r.top < 0 || (view === 'sit' && r.top + 620 > innerHeight)) this.scrollIntoView({ block: 'start', behavior: this.still ? 'auto' : 'smooth' });
  }

  // ---------- Which lessons ----------

  protected get lessons(): CourseData['chapters'][number]['lessons'] {
    return this.course.chapters.flatMap((c) => c.lessons);
  }
  protected lesson(n: string): Lesson | undefined {
    return this.lessons.find((l) => l.n === n);
  }

  /** ?lesson=2.3 (or 4.1,4.2,4.3), ?chapter=2, ?exam=midterm or ?objective=3 in the address choose the lessons. */
  private fromAddress(): void {
    const q = new URLSearchParams(location.search);
    const asked = (q.get('lesson') ?? '').split(',').map((n) => n.trim()).filter((n) => this.lesson(n));
    const chapter = this.course.chapters.find((c) => String(c.n) === q.get('chapter'));
    const exam = this.course.exams.find((e) => e.id === q.get('exam'));
    const byGoal = this.lessons.filter((l) => l.objectives.includes(Number(q.get('objective'))));
    if (asked.length) this.chosen = new Set(asked);
    else if (chapter) this.chosen = new Set(chapter.lessons.map((l) => l.n));
    else if (exam) this.chosen = new Set(exam.lessons);
    else if (byGoal.length) this.chosen = new Set(byGoal.map((l) => l.n));
    else this.chosen = new Set(this.lessons.map((l) => l.n));
  }

  /** Markup of the lesson chooser; wire it with wireChooser(). */
  protected chooser(): string {
    return `
      <div class="quick" role="group" aria-label="Choose lessons quickly">
        <button type="button" data-quick="all">Everything</button>
        ${this.course.exams.map((e) => `<button type="button" data-quick="${e.id}" title="${e.note}">${e.title}</button>`).join('')}
        <button type="button" data-quick="none">Nothing</button>
      </div>
      <div class="chapters" role="group" aria-label="Chapters">
        ${this.course.chapters.map((c) => `<label class="chap"><input type="checkbox" value="${c.n}" /><b>${c.n}. ${c.title}</b><span class="meter" aria-hidden="true"></span><small></small></label>`).join('')}
      </div>
      <details class="lessons"><summary>Choose single lessons</summary>
        <div class="seg">${this.lessons.map((l) => `<label data-lesson="${l.n}"><input type="checkbox" value="${l.n}" />${l.n} ${l.title}</label>`).join('')}</div>
      </details>`;
  }

  protected wireChooser(): void {
    this.all<HTMLButtonElement>('[data-quick]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.quick!;
        this.chosen = new Set(id === 'all' ? this.lessons.map((l) => l.n) : (this.course.exams.find((e) => e.id === id)?.lessons ?? []));
        this.refresh();
      }),
    );
    this.all<HTMLInputElement>('.chap input').forEach((i) =>
      i.addEventListener('change', () => {
        for (const l of this.course.chapters.find((c) => c.n === Number(i.value))!.lessons) i.checked ? this.chosen.add(l.n) : this.chosen.delete(l.n);
        this.refresh();
      }),
    );
    this.all<HTMLInputElement>('.lessons input').forEach((i) =>
      i.addEventListener('change', () => {
        i.checked ? this.chosen.add(i.value) : this.chosen.delete(i.value);
        this.refresh();
      }),
    );
  }

  /** Bring the chooser up to date. `meter` gives the coloured parts of the bar and the line below it. */
  protected showChooser(meter: (lessons: string[]) => { parts: [number, string][]; text: string }): void {
    this.all<HTMLInputElement>('.chap input').forEach((i) => {
      const lessons = this.course.chapters.find((c) => c.n === Number(i.value))!.lessons.map((l) => l.n);
      const on = lessons.filter((n) => this.chosen.has(n)).length;
      i.checked = on === lessons.length;
      i.indeterminate = on > 0 && on < lessons.length;
      const m = meter(lessons);
      const box = i.parentElement!;
      box.querySelector('.meter')!.innerHTML = m.parts.filter(([w]) => w > 0).map(([w, c]) => `<i style="width:${(w * 100).toFixed(2)}%;background:${c}"></i>`).join('');
      box.querySelector('small')!.textContent = m.text;
    });
    this.all<HTMLInputElement>('.lessons input').forEach((i) => (i.checked = this.chosen.has(i.value)));
  }

  // ---------- Progress as a file ----------

  protected dataPanel(): string {
    return `
      <section class="panel data" aria-labelledby="data-h">
        <h2 id="data-h">Your progress is yours</h2>
        <p class="stored">It is stored in this browser only. Nobody else can see it, and the site has no copy. Save it to a file when you change to another device (an exam or an essay that you have not finished goes with it), or before you clear your browser.</p>
        <div class="row">
          <button type="button" class="save">Save to a file</button>
          <button type="button" class="read">Read from a file</button>
          <button type="button" class="wipe">Delete my progress</button>
          <input type="file" accept="application/json,.json" aria-label="Progress file" tabindex="-1" />
        </div>
        <p class="done small" role="status"></p>
      </section>`;
  }

  protected wireData(): void {
    const done = (t: string) => (this.$('.data .done').textContent = t);
    this.listen('.save', 'click', () => {
      const a = document.createElement('a');
      const href = URL.createObjectURL(new Blob([toFile()], { type: 'application/json' }));
      a.href = href;
      a.download = FILE_NAME;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      done(`Saved as ${FILE_NAME}.`);
    });
    const file = this.$<HTMLInputElement>('input[type="file"]');
    this.listen('.read', 'click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      const read = fromFile(await f.text());
      if (!read) return done('This is not a progress file of NeuroCapybara. Nothing was changed.');
      const { file: p, kept, exam } = read;
      const open = { none: '', taken: ' Your open exam is here as well.', left: ' The file has an open exam too, but there is already one on this device, so we left it out.' }[exam];
      const more = [p.exams.length ? `${p.exams.length} mock ${p.exams.length === 1 ? 'exam' : 'exams'}` : '', Object.keys(p.essays).length ? `${Object.keys(p.essays).length} essays` : ''].filter(Boolean);
      done(kept ? `Read ${[`${Object.keys(p.cards).length} cards`, `${Object.keys(p.quiz).length} quiz questions`, ...more].join(', ').replace(/, ([^,]*)$/, ' and $1')}. Where both had an answer, the newest one counts.${open}` : 'Your browser does not let this page store anything.');
      this.refresh();
    });
    const wipe = this.$<HTMLButtonElement>('.wipe');
    let armed = 0;
    wipe.addEventListener('click', () => {
      if (!armed) {
        wipe.textContent = 'Really delete everything?';
        armed = window.setTimeout(() => {
          armed = 0;
          wipe.textContent = 'Delete my progress';
        }, 5000);
        return;
      }
      clearTimeout(armed);
      armed = 0;
      wipe.textContent = 'Delete my progress';
      forget();
      done('Deleted. You start again with a clean sheet.');
      this.refresh();
    });
    if (!canStore()) {
      const p = this.$('.stored');
      p.classList.add('warn');
      p.textContent = 'Your browser does not let this page store anything, perhaps because this is a private window. You can practise, but your progress is gone when you close the page.';
    }
  }
}
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
