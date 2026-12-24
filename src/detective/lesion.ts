import { head } from '../sims/shared/kit';
import { lookAt } from '../atlas/places';
import { AtlasStage, FOCUS, STAGE_CSS, type Scene } from '../atlas/stage';
import { esc } from '../cases/examine';
import { body, CHART_CSS, KINDS, sights } from './chart';
import { nameOf, placeOf, type Lesion } from './model';
import { CHECKS, explain, pair, PATTERNS, SIGNS, tell, type Fit } from './words';

/**
 * <nc-lesion>: "Where is the lesion?". The student marks on pictures of the body what does not work, and the places that
 * explain it light up, the best explanation first, with everything that one would then also expect.
 */
interface Links {
  atlas: string;
  lessons: Record<string, [string, string]>;
}
const BEST = '#ffb84d';
const REST: [number, number] = [58, 16];

export class LesionElement extends AtlasStage {
  private links!: Links;
  private signs = new Set<string>();
  private rule = -1;
  private shown: string | null = null;
  private more = false;
  private waiting?: IntersectionObserver;

  protected build(): void {
    this.links = JSON.parse(this.querySelector('script[type="application/json"]')!.textContent!) as Links;
    this.view = REST;
    const asked = (new URLSearchParams(location.search).get('signs') ?? '').split(',').filter((s) => SIGNS.includes(s));
    this.signs = new Set(asked);
    this.html(`
      <style>${STAGE_CSS}${CHART_CSS}${CSS}</style>
      <div class="sim" part="sim">
        ${head('Where is the lesion?', 'Mark what does not work. The places that explain it light up')}
        <div class="try" role="group" aria-label="Typical patterns"><span>Try a pattern:</span>${PATTERNS.map((p, i) => `<button type="button" data-p="${i}">${p.name}</button>`).join('')}</div>
        <p class="rule" aria-live="polite" hidden></p>
        <div class="desk"><div class="a">
          <h3>What does not work?</h3>
          <p class="note">Click on the parts of the body, and on the half of the view that is dark. You look at the patient, so R, the right side, is on your left.</p>
          <div class="chart"></div>
        </div><div class="c checks">${CHECKS.map(
            (g) => `<h4>${g.group}</h4><ul>${g.list
              .map((c) => `<li><span>${c.name}</span><span class="sides">${(c.sided ? ['left', 'right'] : ['']).map((x) => `<button type="button" data-sign="${c.sign}${x ? `:${x}` : ''}" aria-label="${c.name}: ${x || 'yes'}">${x || 'yes'}</button>`).join('')}</span></li>`)
              .join('')}</ul>`,
          ).join('')}
        </div><div class="b">
          <div class="brain">${this.stageHtml('A model brain in which the places that explain the signs glow.')}</div>
          ${this.underHtml()}
          <section class="found" tabindex="-1" aria-label="Places that explain it"></section>
          <p class="row"><button type="button" class="clear">Start again</button><button type="button" class="link">Copy link</button></p>
        </div></div>
        <p class="strip"><span></span><button type="button">Show</button></p>
      </div>`);
    this.on('.chart', 'click', (e) => this.flip((e.target as Element).closest<HTMLElement>('[data-sign]')));
    this.on('.chart', 'keydown', (e) => {
      const k = e as KeyboardEvent;
      const box = (k.target as Element).closest<HTMLElement>('[data-sign]');
      if (!box || (k.key !== ' ' && k.key !== 'Enter')) return;
      k.preventDefault();
      this.flip(box);
    });
    this.on('.checks', 'click', (e) => this.flip((e.target as Element).closest<HTMLElement>('[data-sign]')));
    this.root.querySelectorAll<HTMLElement>('[data-p]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.p);
        this.rule = this.rule === i ? -1 : i;
        this.signs = new Set(this.rule < 0 ? [] : PATTERNS[i].signs);
        this.show();
      }),
    );
    this.on('.found', 'click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button');
      if (b?.dataset.show) this.point(b.dataset.show);
      else if (b?.classList.contains('all')) {
        this.more = true;
        this.list();
        this.root.querySelectorAll<HTMLElement>('.found h4')[1]?.focus();
      }
    });
    this.on('.strip button', 'click', () => {
      this.$('.brain').scrollIntoView({ behavior: this.reducedMotion ? 'auto' : 'smooth', block: 'start' });
      this.$('.found').focus({ preventScroll: true });
    });
    this.on('.clear', 'click', () => this.reset());
    this.on('.link', 'click', () => void this.copyLinkWith({ signs: [...this.signs].join() }));
    this.show();
    this.waiting = new IntersectionObserver(
      (seen) => {
        if (!seen.some((e) => e.isIntersecting)) return;
        this.waiting?.disconnect();
        void this.startStage();
      },
      { rootMargin: '700px' },
    );
    this.waiting.observe(this);
  }

  private flip(box: HTMLElement | null) {
    if (!box) return;
    const sign = box.dataset.sign!;
    if (!this.signs.delete(sign)) this.signs.add(sign);
    this.rule = -1;
    this.show();
    this.root.querySelector<HTMLElement>(`[data-sign="${sign}"]`)!.focus({ preventScroll: true });
    this.announce(this.sum(), true);
  }
  private point(id: string) {
    this.shown = this.shown === id ? null : id;
    if (this.shown) {
      const [turn, tilt] = lookAt(placeOf(id).parts[0]);
      const right = this.fits().find((f) => f.lesion.place === id)?.lesion.hit === 'right';
      this.turnTo(right ? -turn : turn, tilt);
    } else this.wake();
  }
  private fits = (): Fit[] => (this.signs.size ? explain([...this.signs]) : []);

  private sum(): string {
    const all = this.fits();
    const full = all.filter((f) => !f.missing.length);
    return !all.length ? 'Nothing is marked.' : full.length === 1 ? `One place explains it: ${nameOf(full[0].lesion)}.` : full.length ? `${full.length} places explain it. The best: ${nameOf(full[0].lesion)}.` : 'No single place explains all of this.';
  }

  private show() {
    this.shown = null;
    this.more = false;
    const state = (s: string) => (this.signs.has(s) ? 'bad' : 'open');
    this.$('.chart').innerHTML = `<div class="bodies" style="--n: 3">${KINDS.map((k) => body(k.id, state, true)).join('')}</div>${sights(state, true)}`;
    this.root.querySelectorAll<HTMLElement>('.checks [data-sign]').forEach((b) => b.setAttribute('aria-pressed', String(this.signs.has(b.dataset.sign!))));
    this.root.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.p) === this.rule)));
    this.$('.rule').hidden = this.rule < 0;
    this.text('.rule', this.rule < 0 ? '' : PATTERNS[this.rule].rule);
    const u = new URL(location.href);
    if (this.signs.size) u.searchParams.set('signs', [...this.signs].join());
    else u.searchParams.delete('signs');
    history.replaceState(history.state, '', u);
    this.wish = null;
    const best = this.fits()[0];
    if (best && !best.missing.length && placeOf(best.lesion.place).parts.length) {
      const [turn, tilt] = lookAt(placeOf(best.lesion.place).parts[0]);
      this.turnTo(best.lesion.hit === 'right' ? -turn : turn, tilt);
    }
    this.text('.strip span', this.sum());
    this.$('.strip').hidden = !this.signs.size;
    this.list();
    this.wake();
  }

  private item(f: Fit): string {
    const p = placeOf(f.lesion.place);
    const [href, title] = this.links.lessons[p.lesson];
    return `<li><p class="n">${
      p.parts.length ? `<button type="button" data-show="${p.id}" aria-label="${esc(nameOf(f.lesion))}: show it in the brain">${esc(nameOf(f.lesion))}</button>` : `<b>${esc(nameOf(f.lesion))}</b>`
    }<a href="${href}" aria-label="Lesson ${p.lesson} ${esc(title)}">${p.lesson}</a></p>
      ${f.missing.length ? `<p class="no">Not explained: ${esc(tell(f.missing))}.</p>` : ''}
      ${f.extra.length ? `<p>You would also expect ${esc(tell(f.extra))}.</p>` : ''}
      ${!f.missing.length && !f.extra.length ? `<p>${esc(p.why)}</p>` : ''}</li>`;
  }
  private list() {
    const box = this.$('.found');
    if (!this.signs.size) {
      box.innerHTML = '<h3>Places that explain it</h3><p class="note">Nothing is marked yet. Mark something, or try one of the patterns above.</p>';
      return;
    }
    const all = this.fits();
    const exact = all.filter((f) => !f.missing.length && !f.extra.length);
    const over = all.filter((f) => !f.missing.length && f.extra.length);
    const part = all.filter((f) => f.missing.length);
    const ul = (l: Fit[]) => `<ul>${l.map((f) => this.item(f)).join('')}</ul>`;
    const parts: string[] = [`<h3>Places that explain it</h3><p class="note">You marked: ${esc(tell([...this.signs]))}.</p>`];
    if (exact.length) parts.push(`<h4 tabindex="-1">This, and nothing more</h4>${ul(exact)}`);
    if (over.length) parts.push(`<h4 tabindex="-1">${exact.length ? 'Possible' : 'It fits'}, but then something else should fail, too</h4>${ul(this.more ? over : over.slice(0, 4))}`);
    if (over.length > 4 && !this.more) parts.push(`<p><button type="button" class="all">Show ${over.length - 4} more</button></p>`);
    if (!exact.length && !over.length) {
      const two = pair([...this.signs]);
      parts.push(
        `<p class="none"><b>No single place explains all of this.</b> ${
          two ? `Two would: ${esc(two.two.map((l) => lower(nameOf(l))).join(' together with '))}.${two.extra.length ? ` But you would also expect ${esc(tell(two.extra))}.` : ''} Doctors look for one cause first, and only then for two.` : 'Two places are not enough either.'
        }</p><h4 tabindex="-1">What comes closest</h4>${ul(part.slice(0, 4))}`,
      );
    }
    box.innerHTML = parts.join('');
  }

  protected picked(): void {}
  reset(): void {
    this.signs.clear();
    this.rule = -1;
    this.view = REST;
    this.show();
  }
  stepOnce(): void {}

  protected scene(): Scene {
    const all = this.fits();
    const full = all.filter((f) => !f.missing.length);
    const best = full[0]?.extra.length ?? 0;
    // The best explanations glow, and the others stay in the list
    const lit = new Map<string, string>();
    const sides = new Map<string, 'left' | 'right'>();
    const names: Scene['names'] = [];
    const add = (l: Lesion, color: string, name = false) => {
      const p = placeOf(l.place);
      for (const [i, id] of p.parts.entries()) {
        const before = sides.get(id);
        const was = lit.has(id);
        lit.set(id, color);
        if (l.hit !== 'both' && (!was || before === l.hit)) sides.set(id, l.hit);
        else sides.delete(id);
        if (name && !i && !names.some((n) => n.id === id)) names.push({ id, text: p.name.split(',')[0] });
      }
    };
    for (const f of full.filter((x) => x.extra.length <= best + 1).slice(0, 5)) add(f.lesion, BEST, f === full[0]);
    const two = this.signs.size && !full.length ? pair([...this.signs]) : null;
    if (two) for (const l of two.two) add(l, BEST, true);
    if (this.shown) {
      const f = all.find((x) => x.lesion.place === this.shown);
      names.length = 0;
      for (const id of placeOf(this.shown).parts) lit.delete(id);
      if (f) add(f.lesion, FOCUS, true);
    }
    return { lit, sides, names, arrows: [], solid: false, lobes: !lit.size };
  }
}
/** "the pons, one half" for the middle of a sentence; names of people keep their capital */
const lower = (s: string): string => (/^(Broca|Wernicke|Area)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

const CSS = /* css */ `
h3 { font-family: var(--font-display); font-size: 1.15em; line-height: 1.25; margin: 0 0 0.3rem; }
h4 { font-family: var(--font-display); font-size: 0.95em; margin: 0.9rem 0 0.35rem; color: var(--text-muted); }
h4:focus { outline: none; }
a { color: var(--accent); font-weight: 600; }
ul { list-style: none; margin: 0; padding: 0; }
.try { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; margin-bottom: 0.7rem; }
.try span { font-size: 0.9em; color: var(--text-muted); margin-right: 0.3rem; }
.try button { min-height: 2.2rem; padding: 0.15rem 0.8rem; font-size: 0.88em; font-weight: 500; white-space: normal; text-align: left; line-height: 1.25; }
.rule { margin: 0 0 1rem; padding: 0.6rem 0.9rem; border-left: 5px solid var(--accent); border-radius: var(--radius-s); background: var(--surface-2); text-wrap: pretty; }
.desk { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); grid-template-areas: 'a b' 'c b'; grid-template-rows: auto 1fr; gap: 0 1.4rem; }
.a { grid-area: a; }
.b { grid-area: b; }
.c { grid-area: c; }
.strip { display: none; }
.brain { scroll-margin-top: 7rem; }
.found:focus { outline: none; }
.note { margin: 0 0 0.7rem; }
.bodies { max-width: 29rem; margin: 0 auto 0.8rem; }
.views2 figure { width: 7.4rem; }
.checks li { display: flex; justify-content: space-between; align-items: center; gap: 0.7rem; padding: 0.25rem 0; border-top: 1px solid var(--border); line-height: 1.3; }
.sides { display: flex; gap: 0.3rem; flex: none; }
.sides button { min-height: 2.2rem; padding: 0.1rem 0.8rem; font-size: 0.88em; font-weight: 500; }
.sides button[aria-pressed='true'] { border-color: #e5484d; background: color-mix(in srgb, #e5484d 20%, var(--surface)); font-weight: 700; }
.brain .stage canvas { aspect-ratio: 1.42; }
.found { margin-top: 1rem; }
.found li { padding: 0.55rem 0.85rem 0.6rem; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--surface-2); margin-bottom: 0.4rem; }
.found li p { margin: 0.15rem 0 0; font-size: 0.94em; text-wrap: pretty; }
.found .n { display: flex; justify-content: space-between; gap: 0.8rem; margin: 0; font-size: 1em; font-weight: 600; }
.found .n button { display: inline; min-height: 0; padding: 0; border: 0; border-radius: 3px; background: none; text-align: left; white-space: normal; line-height: 1.3; }
.found .n button:hover { color: var(--accent); }
.found .n a { font-family: var(--font-mono); font-size: 0.86em; font-weight: 500; }
.found .no { color: var(--bad); }
.none { margin: 0.6rem 0 0; text-wrap: pretty; }
@container (min-width: 861px) {
  .brain { position: sticky; top: 4.2rem; z-index: 2; background: var(--surface); padding-bottom: 0.4rem; }
}
@media (max-height: 760px) { .brain { position: static !important; } }
@container (max-width: 860px) {
  .desk { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'a' 'b' 'c'; grid-template-rows: none; row-gap: 1rem; }
  .brain .stage canvas { aspect-ratio: 1.16; }
  .strip { position: sticky; bottom: 0.5rem; z-index: 3; display: flex; justify-content: space-between; align-items: center; gap: 0.8rem; margin: 1rem 0 0; padding: 0.45rem 0.8rem; background: var(--surface-3); border: 1px solid var(--border-strong); border-radius: var(--radius); box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28); font-size: 0.9em; line-height: 1.3; }
  .strip button { min-height: 2.1rem; padding: 0.15rem 0.8rem; flex: none; }
}
`;
if (!customElements.get('nc-lesion')) customElements.define('nc-lesion', LesionElement);
