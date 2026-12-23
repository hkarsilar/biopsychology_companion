import { head, seg } from '../sims/shared/kit';
import { atlasInfo, GROUPS, lookAt } from './places';
import { search, type Entry } from './search';
import { AtlasStage, FOCUS, IN, OFF, OUT, STAGE_CSS, type Scene } from './stage';
import { before, lost, TASKS, type Task } from './tasks';

/**
 * <nc-atlas-home base="/atlas/">: the front page of the atlas. Search by name or by what a part does, or follow
 * an everyday task through the brain and switch parts off. The entries stand as JSON in a script inside the element.
 */
const TRY = ['balance', 'fear', 'hunger', 'colour', 'words', 'pain', 'memory', 'sleep', 'habit'];
const REST: [number, number] = [70, 12];

export class AtlasHomeElement extends AtlasStage {
  private base = '';
  private entries: Entry[] = [];
  private mode: 'find' | 'task' = 'find';
  private found: Entry[] = [];
  private typed = '';
  private shown: string | null = null;
  private task: Task | null = null;
  /** The last step that is shown */
  private step = 0;
  private broken: number | null = null;
  private timer = 0;

  protected build(): void {
    this.base = this.getAttribute('base') ?? '';
    this.entries = JSON.parse(this.querySelector('script[type="application/json"]')?.textContent ?? '[]') as Entry[];
    this.view = REST;
    this.html(`
      <style>
        ${STAGE_CSS}
        .main { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 1.2rem; margin-top: 0.8rem; }
        .side { min-width: 0; min-height: 25rem; }
        .ask label { display: block; font-weight: 700; margin-bottom: 0.3rem; }
        .ask input { width: 100%; box-sizing: border-box; font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--border-strong); border-radius: var(--radius-s); padding: 0.55rem 0.75rem; }
        .ask input:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
        .try { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.6rem 0 0; }
        .try button { padding: 0.2rem 0.8rem; min-height: 2rem; font-weight: 500; font-size: 0.92em; }
        .quiet { color: var(--text-muted); margin: 0.9rem 0 0; font-size: 0.95em; }
        .hits { list-style: none; margin: 0.7rem 0 0; padding: 0; display: grid; gap: 0.35rem; max-height: 23rem; overflow: auto; }
        .hits button, .tasks button { display: block; width: 100%; text-align: left; white-space: normal; border-radius: var(--radius-s); padding: 0.45rem 0.75rem; font-weight: 700; line-height: 1.3; }
        .hits small { display: block; font-weight: 400; color: var(--text-muted); }
        .card h3, .story h3 { font-family: var(--font-display); font-size: 1.3em; margin: 0; line-height: 1.2; }
        .card { margin-top: 0.9rem; border: 1px solid var(--border); border-radius: var(--radius); padding: 0.9rem 1rem; background: var(--surface-2); }
        .card p { margin: 0.5rem 0 0; }
        .card .group { margin: 0 0 0.15rem; font-size: 0.85em; color: var(--text-muted); }
        .card .way { font-size: 0.92em; }
        .card i { display: inline-block; width: 1.1em; height: 0.25em; border-radius: 2px; margin-right: 0.4em; vertical-align: 0.22em; }
        .go { display: inline-block; margin-top: 0.8rem; padding: 0.45rem 1.1rem; border-radius: 999px; background: var(--accent); color: var(--accent-ink); font-weight: 700; text-decoration: none; }
        .go:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
        .tasks { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; margin: 0.6rem 0 0; }
        .tasks button { font-weight: 600; }
        .story .top { display: flex; justify-content: space-between; align-items: start; gap: 0.8rem; }
        .story .top button { flex: none; font-size: 0.9em; min-height: 2.1rem; padding: 0.15rem 0.8rem; }
        .steps { list-style: none; margin: 0.8rem 0 0; padding: 0; display: grid; gap: 0.3rem; }
        .steps li { display: grid; grid-template-columns: 1.7rem minmax(0, 1fr) auto; gap: 0.1rem 0.55rem; align-items: start; padding: 0.4rem 0.5rem; border-radius: var(--radius-s); border-left: 4px solid ${IN}; transition: opacity 0.3s; }
        .steps li.wait { opacity: 0; pointer-events: none; }
        .steps li.now { border-left-color: ${FOCUS}; background: var(--surface-2); }
        .steps li.off { border-left-color: ${OFF}; background: color-mix(in srgb, ${OFF} 14%, transparent); }
        .steps li.gone { border-left-color: var(--border-strong); }
        .steps li.gone p { color: var(--text-muted); text-decoration: line-through; }
        .steps .n { font-family: var(--font-mono); font-weight: 700; text-align: center; }
        .steps a { color: var(--text); font-weight: 700; }
        .steps p { margin: 0; line-height: 1.4; font-size: 0.96em; }
        .steps li button { font-size: 0.82em; min-height: 1.9rem; padding: 0.1rem 0.65rem; font-weight: 500; }
        .steps li.off button { border-color: ${OFF}; }
        .after { margin: 0.7rem 0 0; font-size: 0.93em; color: var(--text-muted); }
        .after a { color: var(--accent); font-weight: 600; }
        @media (prefers-reduced-motion: reduce) { .steps li { transition: none; } }
        @container (max-width: 760px) { .main { grid-template-columns: 1fr; } .side { min-height: 0; } }
        @container (max-width: 420px) { .tasks { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('The brain, part by part', 'Drag to turn it. Click on a part to see what it is')}
        ${seg('mode', 'What to do', [['find', 'Find a part'], ['task', 'What does it take to…?']])}
        <div class="main">
          <div>${this.stageHtml('The model brain.')}${this.underHtml()}</div>
          <div class="side"></div>
        </div>
      </div>`);
    this.onRadio('mode', (v) => this.go(v as 'find' | 'task'));
    const q = new URLSearchParams(location.search);
    const task = TASKS.find((t) => t.id === q.get('task'));
    this.typed = q.get('find') ?? '';
    this.go(task || q.has('task') ? 'task' : 'find');
    if (task) this.start(task);
    void this.startStage();
  }
  disconnectedCallback(): void {
    clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  reset(): void {
    this.typed = '';
    this.go('find');
  }
  stepOnce(): void {}

  private go(mode: 'find' | 'task') {
    clearTimeout(this.timer);
    this.mode = mode;
    this.setRadio('mode', mode);
    this.shown = null;
    this.task = null;
    this.broken = null;
    if (mode === 'find') this.findPanel();
    else this.taskPanel();
    this.turnTo(...REST);
  }

  /* Find a part */
  private findPanel() {
    this.$('.side').innerHTML = `
      <div class="ask"><label for="q">What are you looking for?</label><input id="q" type="search" autocomplete="off" placeholder="A name, or what it does" /></div>
      <div class="try examples" role="group" aria-label="Examples">${TRY.map((t) => `<button type="button">${t}</button>`).join('')}</div>
      <div class="answer" aria-live="polite"></div>`;
    const input = this.$('#q') as HTMLInputElement;
    input.value = this.typed;
    input.addEventListener('input', () => this.lookFor(input.value));
    this.root.querySelectorAll<HTMLButtonElement>('.try button').forEach((b) =>
      b.addEventListener('click', () => {
        input.value = b.textContent!;
        this.lookFor(input.value);
      }),
    );
    this.lookFor(this.typed);
  }
  private lookFor(text: string) {
    this.typed = text;
    this.shown = null;
    this.found = text.trim() ? search(text, this.entries) : [];
    this.answer();
    this.wake();
  }
  private answer() {
    const box = this.$('.answer');
    // On a phone the card should not end up below the edge of the screen
    this.$('.examples').hidden = !!this.shown;
    if (this.shown) {
      const [e, i] = [this.entries.find((x) => x.id === this.shown)!, atlasInfo(this.shown)];
      const names = (ids: string[]) => ids.map((id) => atlasInfo(id).name.replace(/ \(.*\)/, '')).join(', ');
      box.innerHTML = `${this.found.length ? '<div class="try"><button type="button" class="list">← All results</button></div>' : ''}
        <div class="card"><p class="group">${GROUPS.find((g) => g.items.includes(this.shown!))!.name}</p><h3>${i.name}</h3><p>${i.job}</p>
        ${e.in.length ? `<p class="way"><i style="background:${IN}"></i>News from: ${names(e.in)}</p>` : ''}
        ${e.out.length ? `<p class="way"><i style="background:${OUT}"></i>News to: ${names(e.out)}</p>` : ''}
        <a class="go" href="${this.base}${this.shown}/">Open its page</a></div>`;
      box.querySelector('.list')?.addEventListener('click', () => {
        this.shown = null;
        this.answer();
        this.turnTo(...REST);
      });
      return;
    }
    if (!this.typed.trim()) {
      box.innerHTML = '<p class="quiet">Every colour is a lobe. Switch on “Glass” to see what lies inside.</p>';
      return;
    }
    if (!this.found.length) {
      box.innerHTML = '<p class="quiet">Nothing found. Try another word, or one word only.</p>';
      return;
    }
    box.innerHTML = `<ul class="hits">${this.found.map((e) => `<li><button type="button" data-id="${e.id}">${e.name}<small>${e.job}</small></button></li>`).join('')}</ul>`;
    box.querySelectorAll<HTMLButtonElement>('.hits button').forEach((b) => b.addEventListener('click', () => this.show(b.dataset.id!)));
  }
  private show(id: string) {
    this.shown = id;
    this.wish = null;
    this.answer();
    const [turn, tilt] = lookAt(id);
    this.turnTo(turn, tilt);
  }
  protected picked(id: string | null): void {
    if (!id) return;
    if (this.mode === 'find') this.show(id);
    else if (this.task) {
      const k = this.task.steps.findIndex((s) => s.part === id);
      if (k >= 0 && k <= this.step) this.switchOff(k);
    }
  }

  /* What does it take to...? */
  private taskPanel() {
    this.$('.side').innerHTML = `<p class="quiet" style="margin-top:0">Nothing that you do happens in one place. Choose something, and follow it through the brain. What does it take to…</p>
      <div class="tasks">${TASKS.map((t) => `<button type="button" data-id="${t.id}">${t.name}</button>`).join('')}</div>`;
    this.root.querySelectorAll<HTMLButtonElement>('.tasks button').forEach((b) =>
      b.addEventListener('click', () => {
        this.start(TASKS.find((t) => t.id === b.dataset.id)!);
        this.$('.other').focus();
      }),
    );
  }
  private start(t: Task) {
    this.task = t;
    this.broken = null;
    this.step = this.reducedMotion ? t.steps.length - 1 : 0;
    this.$('.side').innerHTML = `<div class="story"><div class="top"><h3>What does it take to ${t.name}?</h3><button type="button" class="other">Another one</button></div>
      <ol class="steps">${t.steps
        .map(
          (s, i) => `<li><span class="n">${i + 1}</span><div><a href="${this.base}${s.part}/">${atlasInfo(s.part).name}</a><p></p></div><button type="button">Switch off</button></li>`,
        )
        .join('')}</ol>
      <p class="after" aria-live="polite"></p></div>`;
    this.on('.other', 'click', () => {
      this.go('task');
      (this.root.querySelector('.tasks button') as HTMLElement).focus();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.steps button').forEach((b, i) => b.addEventListener('click', () => this.switchOff(i)));
    this.story();
    this.next();
    this.turnTo(...REST);
  }
  /** One step after another, slowly enough to read */
  private next() {
    clearTimeout(this.timer);
    const t = this.task;
    if (!t || this.step >= t.steps.length - 1) return;
    this.timer = window.setTimeout(
      () => {
        this.step++;
        this.announce(`${this.step + 1}. ${atlasInfo(t.steps[this.step].part).name}: ${t.steps[this.step].say}`, true);
        this.story();
        this.wake();
        this.next();
      },
      1100 + t.steps[this.step].say.length * 32,
    );
  }
  private switchOff(i: number) {
    clearTimeout(this.timer);
    this.step = this.task!.steps.length - 1;
    this.broken = this.broken === i ? null : i;
    if (this.broken !== null) this.announce(`Without step ${i + 1}: ${this.task!.steps[i].off}`, true);
    this.story();
    this.wake();
  }
  private story() {
    const t = this.task!;
    const end = this.step === t.steps.length - 1;
    const gone = this.broken === null ? new Set<number>() : lost(t, this.broken);
    this.root.querySelectorAll<HTMLElement>('.steps li').forEach((li, i) => {
      const off = i === this.broken;
      li.className = i > this.step ? 'wait' : off ? 'off' : gone.has(i) ? 'gone' : i === this.step && !end ? 'now' : '';
      li.toggleAttribute('inert', i > this.step);
      li.querySelector('p')!.textContent = off ? t.steps[i].off : t.steps[i].say;
      const b = li.querySelector('button')!;
      b.textContent = off ? 'Switch on' : 'Switch off';
      b.setAttribute('aria-label', `${b.textContent} step ${i + 1}, ${atlasInfo(t.steps[i].part).name}`);
    });
    this.$('.after').innerHTML =
      this.broken !== null
        ? `${gone.size > 1 ? 'What is crossed out no longer gets its news on this way. ' : ''}Switch it on again, or try another one.`
        : end
          ? `Now switch one of them off, and see what is lost.${t.lesson ? ` More about this in <a href="${this.lessonHref(t.lesson)}">lesson ${t.lesson}</a>.` : ''}`
          : '';
  }
  private lessonHref(n: string): string {
    return (JSON.parse(this.getAttribute('lessons') ?? '{}') as Record<string, string>)[n] ?? '#';
  }

  protected scene(): Scene {
    const lit = new Map<string, string>();
    const names: Scene['names'] = [];
    const arrows: Scene['arrows'] = [];
    const name = (id: string) => atlasInfo(id).name;
    if (this.task) {
      const t = this.task;
      const gone = this.broken === null ? new Set<number>() : lost(t, this.broken);
      const end = this.step === t.steps.length - 1;
      t.steps.slice(0, this.step + 1).forEach((s, i) => {
        const color = i === this.broken ? OFF : i === this.step && !end ? FOCUS : IN;
        if (!gone.has(i) || i === this.broken) lit.set(s.part, color);
        names.push({ id: s.part, text: `${i + 1}. ${name(s.part)}` });
        const b = before(t, i);
        if (b >= 0) arrows.push({ from: t.steps[b].part, to: s.part, color: gone.has(i) ? OFF : color, faint: gone.has(i) && i !== this.broken, strong: color === FOCUS });
      });
      return { lit, names, arrows, solid: false };
    }
    if (this.mode === 'task') return { lit, names, arrows, solid: true, lobes: true };
    if (this.shown) {
      const e = this.entries.find((x) => x.id === this.shown)!;
      lit.set(e.id, FOCUS);
      names.push({ id: e.id, text: name(e.id) });
      for (const [ids, color] of [[e.in, IN], [e.out, OUT]] as const)
        for (const id of ids) {
          if (!lit.has(id)) {
            lit.set(id, color);
            names.push({ id, text: name(id) });
          }
          arrows.push(color === IN ? { from: id, to: e.id, color } : { from: e.id, to: id, color });
        }
      return { lit, names, arrows, solid: false };
    }
    this.found.forEach((e, i) => {
      lit.set(e.id, i ? IN : FOCUS);
      names.push({ id: e.id, text: name(e.id) });
    });
    return { lit, names, arrows, solid: !lit.size, lobes: true };
  }
}
if (!customElements.get('nc-atlas-home')) customElements.define('nc-atlas-home', AtlasHomeElement);
