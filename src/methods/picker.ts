import { esc, PracticeElement } from '../practice/base';
import { icon } from './icons';
import { EXAMPLES, GROUPS, isNeed, JOB, judge, METHODS, nameOf, obstacle, team, why, type Method, type Need, type Verdict } from './model';

/**
 * <nc-method>: "Which method?". Every answer crosses out the methods that cannot do it, with the reason.
 * When nothing is left, two methods may share the work.
 */
export class MethodElement extends PracticeElement {
  private needs: Need[] = [];
  private links: Record<string, [string, string]> = {};

  protected extraCss(): string {
    return /* css */ `
      .desk { display: grid; gap: 1.2rem; }
      @container (min-width: 800px) { .desk { grid-template-columns: minmax(0, 21rem) minmax(0, 1fr); align-items: start; } .desk .panel { position: sticky; top: 4.6rem; margin: 0; } }
      .try { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0 0 1.2rem; }
      .try button { white-space: normal; text-align: left; line-height: 1.25; font-size: 0.92em; font-weight: 500; }
      .try button[aria-pressed='true'] { border-color: var(--accent); background: var(--accent-soft); }
      .panel fieldset { border: 0; padding: 0; margin: 0 0 1rem; }
      .panel legend { font-family: var(--font-display); font-weight: 700; padding: 0; margin: 0 0 0.35rem; }
      .need { display: grid; grid-template-columns: auto 1fr; gap: 0 0.6rem; align-items: center; padding: 0.32rem 0.5rem; border-radius: var(--radius-s); cursor: pointer; line-height: 1.25; }
      .need:hover { background: var(--surface-2); }
      .need:has(input:checked) { background: var(--accent-soft); }
      .need:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 1px; }
      .need input { width: 1.15rem; height: 1.15rem; margin: 0; accent-color: var(--accent); }
      .need small { grid-column: 2; color: var(--text-muted); font-size: 0.86em; }
      .sum { font-family: var(--font-display); font-weight: 700; font-size: 1.3em; line-height: 1.25; margin: 0 0 0.4rem; text-wrap: balance; }
      .found { scroll-margin-top: 5rem; }
      .found:focus { outline: none; }
      .note { margin: 0 0 1rem; text-wrap: pretty; font-size: 1em; color: var(--text); }
      .strip { display: none; }
      @container (max-width: 799px) {
        .strip:not([hidden]) { position: sticky; bottom: 0.5rem; z-index: 3; display: flex; justify-content: space-between; align-items: center; gap: 0.8rem; margin: 1rem 0 0; padding: 0.45rem 0.8rem; background: var(--surface-3); border: 1px solid var(--border-strong); border-radius: var(--radius); box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28); font-size: 0.92em; line-height: 1.3; }
        .strip button { flex: none; min-height: 2.1rem; padding: 0.15rem 0.8rem; }
      }
      .team { border-left: 5px solid var(--accent); padding: 0.3rem 0 0.3rem 0.9rem; margin: 0 0 1.2rem; }
      .team p { margin: 0 0 0.3rem; }
      .duo { display: flex; align-items: center; gap: 0.6rem; }
      ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
      li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 0.9rem; align-items: start; padding: 0.7rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface); }
      li h3 { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.1rem 1rem; margin: 0 0 0.2rem; }
      li h3 span { font: 400 0.8em var(--font-body); color: var(--text-muted); }
      li p { margin: 0 0 0.15rem; text-wrap: pretty; font-size: 0.95em; }
      li.out { background: transparent; border: 1px dashed var(--border-strong); padding-block: 0.45rem; }
      li.out h3 b { font-weight: 600; text-decoration: line-through; text-decoration-color: var(--bad); text-decoration-thickness: 2px; }
      li.out .icon { width: 1.9rem; height: 1.9rem; margin: 0.1rem 0.55rem; filter: grayscale(1); opacity: 0.7; }
      li .no { color: var(--text-muted); }
      .outs { font-size: 1em; margin: 1.3rem 0 0.5rem; }
      .icon { width: 3rem; height: 3rem; display: block; }
      .icon .skin { fill: var(--surface-3); stroke: var(--text-muted); stroke-width: 1.4; }
      .icon .hole { fill: var(--surface); }
      .icon .line { fill: none; stroke: var(--text); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
    `;
  }

  protected build(): void {
    this.links = JSON.parse(this.getAttribute('links') ?? '{}') as Record<string, [string, string]>;
    this.needs = (new URLSearchParams(location.search).get('needs') ?? '').split(/[.,]/).filter(isNeed);
    this.add(`
      <h2 class="visually-hidden">Choose a question, or make your own</h2>
      <div class="try" role="group" aria-label="Real questions">${EXAMPLES.map((e, i) => `<button type="button" data-i="${i}">${esc(e.ask)}</button>`).join('')}</div>
      <div class="desk">
        <section class="panel" aria-label="Your question">
          ${GROUPS.map((g) => `<fieldset><legend>${g.ask}</legend>${g.list.map((n) => `<label class="need"><input type="checkbox" value="${n.id}" /><span>${esc(n.name)}</span><small>${esc(n.hint)}</small></label>`).join('')}</fieldset>`).join('')}
          <div class="row"><button type="button" class="clear">Start again</button><button type="button" class="link">Copy link</button></div>
        </section>
        <section class="found" tabindex="-1" aria-label="Methods"></section>
      </div>
      <p class="strip" hidden><span></span><button type="button">Show</button></p>`);
    this.all<HTMLInputElement>('.need input').forEach((box) =>
      box.addEventListener('change', () => {
        const id = box.value as Need;
        this.needs = box.checked ? [...this.needs, id] : this.needs.filter((n) => n !== id);
        this.refresh();
        this.say(this.$('.sum').textContent!);
      }),
    );
    this.all<HTMLButtonElement>('.try button').forEach((b) =>
      b.addEventListener('click', () => {
        this.needs = b.getAttribute('aria-pressed') === 'true' ? [] : [...EXAMPLES[Number(b.dataset.i)].needs];
        this.refresh();
        this.say(this.$('.sum').textContent!);
      }),
    );
    // On a phone, the methods are below the questions: say what is left, and lead there
    this.listen('.strip button', 'click', () => {
      this.$('.found').scrollIntoView({ behavior: this.still ? 'auto' : 'smooth', block: 'start' });
      this.$('.found').focus({ preventScroll: true });
    });
    const watch = new IntersectionObserver(
      (seen) => {
        this.inSight = seen.at(-1)!.isIntersecting;
        this.strip();
      },
      { rootMargin: '0px 0px -30% 0px' },
    );
    watch.observe(this.$('.found'));
    this.listen('.clear', 'click', () => {
      this.needs = [];
      this.refresh();
      this.say('Nothing is chosen.');
    });
    this.listen('.link', 'click', async () => {
      const b = this.$('.link');
      try {
        await navigator.clipboard.writeText(location.href);
        b.textContent = 'Copied';
      } catch {
        b.textContent = 'Copy the address of this page';
      }
      setTimeout(() => (b.textContent = 'Copy link'), 1800);
    });
  }

  private inSight = false;
  private strip(): void {
    this.$('.strip').hidden = this.inSight || !this.needs.length;
  }

  protected refresh(): void {
    const u = new URL(location.href);
    if (this.needs.length) u.searchParams.set('needs', this.needs.join('.'));
    else u.searchParams.delete('needs');
    history.replaceState(history.state, '', u);
    this.all<HTMLInputElement>('.need input').forEach((b) => (b.checked = this.needs.includes(b.value as Need)));
    const example = EXAMPLES.findIndex((e) => e.needs.length === this.needs.length && e.needs.every((n) => this.needs.includes(n)));
    this.all('.try button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === example)));

    const all = judge(this.needs);
    const fit = all.filter((v) => !v.out.length);
    const out = all.filter((v) => v.out.length);
    const pair = fit.length ? null : team(this.needs);
    this.$('.found').innerHTML = `
      <h2 class="sum">${this.sum(fit)}</h2>
      ${example >= 0 ? `<p class="note">${esc(EXAMPLES[example].note)}</p>` : !this.needs.length ? '<p class="note muted">Say what you need. Each answer crosses out the methods that cannot do it.</p>' : ''}
      ${pair ? this.duo(pair.two, pair.jobs.map((j) => j.map((w) => JOB[w]).join(' and '))) : !fit.length ? `<div class="team"><p>${this.hopeless()}</p></div>` : ''}
      ${fit.length ? `<ul>${fit.map((v) => this.card(v)).join('')}</ul>` : ''}
      ${out.length ? `<h3 class="outs">${fit.length ? 'Crossed out' : 'Why each of them is out'}</h3><ul>${out.map((v) => this.card(v)).join('')}</ul>` : ''}`;
    this.$('.strip span').textContent = this.sum(fit);
    this.strip();
  }

  private sum(fit: Verdict[]): string {
    if (!this.needs.length) return `Ten methods, and none of them is the best`;
    if (!fit.length) return 'No single method can do all of this';
    const names = fit.map((v) => v.method.name);
    return fit.length === 1 ? `Only one is left: ${names[0]}` : fit.length <= 3 ? `${fit.length === 2 ? 'Two' : 'Three'} are left: ${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : `${fit.length} of ${METHODS.length} are left`;
  }
  private duo(two: [Method, Method], jobs: string[]): string {
    return `<div class="team"><div class="duo">${two.map((m) => icon(m.id)).join('<b aria-hidden="true">+</b>')}</div>
      <p><b>But two of them can share the work:</b> ${two.map((m, i) => `${esc(m.name)}${jobs[i] ? ` for ${jobs[i]}` : ''}`).join(', and ')}.</p>
      <p class="muted">Many studies do this with the same people, one method after the other.</p></div>`;
  }
  private hopeless(): string {
    const wall = this.needs.filter((n) => ['healthy', 'now', 'move', 'metal', 'cheap'].includes(n));
    if (this.needs.includes('single') && wall.length) return '<b>Not even two of them.</b> Single cells can only be heard with an open skull. This is why so much about them comes from animals.';
    const stone = obstacle(this.needs);
    if (!stone) return '<b>Not even two of them.</b> This needs three studies or more. Begin with the part that you want to know most.';
    return wall.length
      ? `<b>Not even two of them.</b> With these people, nobody can do this: “${esc(nameOf(stone))}”. Change the question, or the people.`
      : `<b>Not even two of them.</b> For this question, nobody can do it yet: “${esc(nameOf(stone))}”. The next big method will perhaps be the one that can.`;
  }
  private card({ method: m, out }: Verdict): string {
    const [href, title] = this.links[m.lesson] ?? ['', ''];
    const lesson = `<a href="${href}" aria-label="${esc(m.name)}: lesson ${m.lesson}, ${esc(title)}">${m.lesson}</a>`;
    if (out.length) return `<li class="out">${icon(m.id)}<div><h3><b>${esc(m.name)}</b><span>${lesson}</span></h3>${out.map((n) => `<p class="no">${esc(why(m.id, n))}</p>`).join('')}</div></li>`;
    return `<li>${icon(m.id)}<div><h3>${esc(m.name)}<span>${m.price ? `about €${m.price} for one person` : 'only with an operation'} · ${lesson}</span></h3><p>You get ${esc(m.gives)}.</p><p class="muted">${esc(m.mind)}</p></div></li>`;
  }
}
if (!customElements.get('nc-method')) customElements.define('nc-method', MethodElement);
