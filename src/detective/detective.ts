import { head } from '../sims/shared/kit';
import { atlasInfo, lookAt } from '../atlas/places';
import { AtlasStage, FOCUS, OFF, STAGE_CSS, type Scene } from '../atlas/stage';
import { esc } from '../cases/examine';
import { DRAFTS } from '../practice/store';
import { body, CHART_CSS, face, KEY_HTML, KINDS, sights, stateOf, type Face } from './chart';
import { idOf, lesions, LEVELS, nameOf, placeOf, PLACES, same, sideWord, signsOf, ZONES, type Lesion, type Level } from './model';
import { dice, fill, LAST_NUMBER, patient, today, type Patient } from './patient';
import { against, fitting, minutes, next, resultOf, shortest, stars, testOf, testsFor, type Group } from './tests';

/**
 * <nc-detective>: a patient with one damaged place in the nervous system. The student asks for tests, crosses out the
 * places that no longer fit, and names the one that is left. In the brain, all open places glow: it gets darker as the
 * student gets closer. A number stands for a patient, so that a whole class can examine the same one.
 */
interface Links {
  atlas: string;
  /** Lesson number: address and title */
  lessons: Record<string, [string, string]>;
  /** Part of the brain: people with damage there */
  cases: Record<string, [string, string][]>;
}
const GLOW = '#ffb84d';
const HELP_MINUTES = 2;
const GROUPS: Group[] = ['Talk', 'Eyes', 'Face and limbs', 'Skin', 'Movement', 'Thinking'];
const SKIN = ['#f3cfb3', '#e0ac84', '#c68a60', '#8d5a3b', '#f7dcc7'];
const HAIR = ['#2b2320', '#5b3a24', '#a8702f', '#d9b25a', '#8f8f96', '#7a2f1d'];
const SHIRT = ['#3f7fa6', '#5a8f63', '#9a5b8c', '#b0653a', '#4d5a8a'];

const readFound = (): Record<string, number> => {
  try {
    const x = JSON.parse(localStorage.getItem(DRAFTS.found) ?? '{}') as unknown;
    if (!x || typeof x !== 'object') return {};
    return Object.fromEntries(Object.entries(x).filter(([k, v]) => PLACES.some((p) => p.id === k) && [1, 2, 3].includes(v as number))) as Record<string, number>;
  } catch {
    return {};
  }
};

export class DetectiveElement extends AtlasStage {
  private links!: Links;
  private p!: Patient;
  private looks!: Face;
  private daily = false;
  private done: string[] = [];
  private out = new Set<string>();
  private helped = 0;
  private wrong: Lesion[] = [];
  private naming = false;
  private over: 'found' | 'told' | null = null;
  private shown: string | null = null;
  private waiting?: IntersectionObserver;

  protected build(): void {
    this.links = JSON.parse(this.querySelector('script[type="application/json"]')!.textContent!) as Links;
    this.view = [58, 16];
    const q = new URLSearchParams(location.search);
    const level = Number(q.get('level'));
    const n = Number(q.get('patient'));
    const asked = q.has('patient') && Number.isInteger(n) && n >= 0 && n <= LAST_NUMBER;
    this.html(`
      <style>${STAGE_CSS}${CHART_CSS}${CSS}</style>
      <div class="sim" part="sim">
        ${head('Neuro detective', 'One place in the nervous system is damaged. Test, cross out, and name it')}
        <div class="levels" role="group" aria-label="How many places can it be?">${LEVELS.map((l) => `<button type="button" data-level="${l.n}"><b>${l.n}. ${l.name}</b><small>${l.blurb}</small></button>`).join('')}</div>
        <div class="end" tabindex="-1" hidden></div>
        <div class="desk"><div class="a">
          <section class="who" aria-label="The patient"></section>
          <section class="chart" aria-label="What you know so far"></section>
          <section aria-labelledby="h-tests"><h3 id="h-tests" tabindex="-1">Tests</h3><p class="note">Each one takes time. Which ones do you really need?</p><div class="tests"></div></section>
        </div><div class="b">
          <div class="brain">${this.stageHtml('A model brain in which every place that you have not crossed out glows.')}</div>
          ${this.underHtml()}<p class="note hid"></p>
          <section class="list" aria-labelledby="h-board"><h3 id="h-board" tabindex="-1">Suspects</h3><p class="note rule"></p>
            <div class="tools"><div class="seg" role="radiogroup" aria-label="What a click does"><label><input type="radio" name="mode" value="out" checked />Cross out</label><label><input type="radio" name="mode" value="name" />Name the place</label></div>
            <button type="button" class="help">Ask a colleague (${HELP_MINUTES} min)</button></div>
            <div class="hint" tabindex="-1" hidden></div>
            <div class="board"></div>
            <p class="row"><button type="button" class="give">Tell me the answer</button></p>
          </section>
        </div></div>
        <div class="strip"><span class="time"></span><span class="count"></span><span class="jump"><button type="button" data-to="h-tests">Tests</button><button type="button" data-to="h-board">Suspects</button></span><button type="button" class="primary last" hidden></button></div>
      </div>`);
    this.root.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) => b.addEventListener('click', () => this.meet(Number(b.dataset.level) as Level, this.random())));
    this.root.querySelectorAll<HTMLButtonElement>('[data-to]').forEach((b) =>
      b.addEventListener('click', () => {
        const h = this.$(`#${b.dataset.to}`);
        h.scrollIntoView({ behavior: this.reducedMotion ? 'auto' : 'smooth', block: 'start' });
        h.focus({ preventScroll: true });
      }),
    );
    this.on('.tests', 'click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
      if (b) this.test(b.dataset.t!);
    });
    this.on('.board', 'click', (e) => this.board(e.target as HTMLElement));
    this.on('.board', 'pointerover', (e) => this.point((e.target as HTMLElement).closest<HTMLElement>('[data-place]')?.dataset.place ?? null));
    this.on('.board', 'pointerleave', () => this.point(null));
    this.onRadio('mode', (v) => {
      this.naming = v === 'name';
      this.paintBoard();
    });
    this.on('.help', 'click', () => this.help());
    this.on('.give', 'click', () => this.finish('told'));
    this.on('.last', 'click', () => this.name(this.open()[0]));
    this.on('.who', 'click', (e) => this.menu(e));
    this.on('.end', 'click', (e) => this.menu(e));
    this.meet((level === 2 || level === 3 ? level : 1) as Level, asked ? n : today(), !asked);
    // The brain is not small: load it when the student comes near it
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

  private random = (): number => Math.floor(Math.random() * (LAST_NUMBER + 1));
  private menu(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]');
    if (!b) return;
    if (b.dataset.do === 'next') this.meet(this.p.level, this.random(), false, true);
    else if (b.dataset.do === 'today') this.meet(this.p.level, today(), true, true);
    else if (b.dataset.do === 'link') void this.copy(b);
    else if (b.dataset.do === 'all') this.everything();
  }

  /** A link with the number, so that somebody else gets the same patient */
  private async copy(b: HTMLElement) {
    const u = new URL(location.pathname, location.href);
    u.searchParams.set('level', String(this.p.level));
    u.searchParams.set('patient', String(this.p.number));
    const was = b.textContent;
    try {
      await navigator.clipboard.writeText(u.toString());
      b.textContent = 'Link copied';
    } catch {
      prompt('Copy this link:', u.toString());
    }
    setTimeout(() => (b.textContent = was), 2000);
  }

  /** A new patient sits down. */
  private meet(level: Level, number: number, daily = false, focus = false) {
    this.p = patient(level, number);
    this.daily = daily;
    const r = dice(number * 31 + 7);
    const pick = <T>(l: T[]): T => l[Math.floor(r() * l.length)];
    this.looks = { skin: pick(SKIN), hair: this.p.person.age > 62 ? HAIR[4] : pick(HAIR), style: Math.floor(r() * 4), shirt: pick(SHIRT) };
    this.done = [];
    this.out.clear();
    this.wrong = [];
    this.helped = 0;
    this.over = null;
    this.shown = null;
    this.naming = false;
    this.setRadio('mode', 'out');
    this.$('.end').hidden = true;
    this.$('.hint').hidden = true;
    this.root.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.level) === level)));
    const u = new URL(location.href);
    if (daily) u.searchParams.delete('patient');
    else u.searchParams.set('patient', String(number));
    u.searchParams.set('level', String(level));
    history.replaceState(history.state, '', u);
    this.wish = null;
    this.view = [58, 16];
    this.paintWho();
    this.paintChart();
    this.paintTests();
    this.paintBoard();
    this.wake();
    if (focus) {
      const h = this.$('.who h3');
      h.focus({ preventScroll: true });
      this.scrollIntoView({ block: 'start' });
    }
  }
  private say = (t: string): string => esc(fill(t, this.p.person.he, this.p.lesion.hit));
  private open = (): Lesion[] => lesions(this.p.level).filter((l) => !this.out.has(idOf(l)));
  private used = (): number => minutes(this.done) + this.helped * HELP_MINUTES;

  private paintWho() {
    const { person: q, says, number, lesion } = this.p;
    const found = readFound();
    const n = Object.keys(found).length;
    this.$('.who').innerHTML = `${face(this.looks, new Set(this.done), signsOf(lesion))}
      <div><h3 tabindex="-1">${esc(q.name)}, ${q.age}, ${esc(q.job)}</h3>
      <p class="says">${esc(says)}</p>
      <p class="note">${this.daily ? 'The patient of the day: the same one for everybody.' : `Patient ${number}.`} You have found ${n} of ${PLACES.length} places so far.</p></div>
      <p class="row"><button type="button" data-do="next">Another patient</button>${this.daily ? '' : '<button type="button" data-do="today">Patient of the day</button>'}<button type="button" data-do="link">Copy link</button></p>`;
  }
  private paintChart() {
    const signs = signsOf(this.p.lesion);
    const tests = testsFor(this.p.level).map((t) => t.id);
    const state = stateOf(this.done, signs);
    const kinds = KINDS.filter((k) => k.id !== 'pain' || tests.includes('pin'));
    this.$('.chart').innerHTML = `<div class="bodies" style="--n: ${kinds.length}">${kinds.map((k) => body(k.id, state, false, this.p.level > 1)).join('')}</div>
      ${sights(state)}${KEY_HTML}<p class="note mid">You look at ${this.say('{him}')}, so R, ${this.say('{his}')} right side, is on your left.</p>`;
  }

  private paintTests() {
    const { level, lesion } = this.p;
    const tests = testsFor(level);
    this.$('.tests').innerHTML = GROUPS.map((g) => {
      const l = tests.filter((t) => t.group === g);
      return l.length
        ? `<h4>${g}</h4><ul>${l
            .map((t) => {
              const done = this.done.includes(t.id);
              const r = done || this.over ? resultOf(t.id, lesion) : null;
              return `<li class="${r ? (r.bad ? 'bad' : 'ok') : ''}${done ? '' : ' un'}"><button type="button" class="t" data-t="${t.id}"${done || this.over ? ' aria-disabled="true"' : ''}><span>${this.say(t.name)}</span><small>${t.min} min</small></button>${
                r && (done || this.p === this.all) ? `<p><b>${r.bad ? '✕' : '✓'}</b> ${this.say(r.say)}</p>` : ''
              }</li>`;
            })
            .join('')}</ul>`
        : '';
    }).join('');
  }
  /** The patient whose tests are all shown, after the end */
  private all: Patient | null = null;
  private everything() {
    this.all = this.p;
    this.paintTests();
    this.$('.chart').querySelector('.bodies')!.scrollIntoView({ block: 'nearest' });
    const h = this.$('#h-tests');
    h.scrollIntoView({ block: 'start' });
    h.focus({ preventScroll: true });
  }

  private test(id: string) {
    if (this.over || this.done.includes(id)) return;
    this.done.push(id);
    this.$('.hint').hidden = true;
    this.paintTests();
    this.paintChart();
    this.$('.who .face').outerHTML = face(this.looks, new Set(this.done), signsOf(this.p.lesion));
    this.paintBar();
    this.root.querySelector<HTMLElement>(`[data-t="${id}"]`)!.focus({ preventScroll: true });
    this.announce(fill(resultOf(id, this.p.lesion).say, this.p.person.he, this.p.lesion.hit), true);
  }

  private paintBoard() {
    const all = lesions(this.p.level);
    this.$('.desk').classList.toggle('over', !!this.over);
    this.$('.list').hidden = !!this.over;
    if (this.over) return this.paintBar();
    this.$('.rule').textContent = this.naming ? 'Click on the place that is damaged, and on the right side.' : 'Cross out everything that does not fit, until one is left. The brain gets darker as you go.';
    this.$('.board').classList.toggle('naming', this.naming);
    this.$('.board').innerHTML = ZONES.map((z, zi) => {
      const here = z.ids.filter((id) => all.some((l) => l.place === id));
      if (!here.length) return '';
      const zone = all.filter((l) => here.includes(l.place));
      const gone = zone.every((l) => this.out.has(idOf(l)));
      return `<div class="zone"><h4>${z.name}</h4>${this.naming ? '' : `<button type="button" class="small" data-zone="${zi}">${gone ? 'Bring back' : 'Cross out'} all${here.length > 1 ? ` ${here.length}` : ''}</button>`}</div><ul>${here
        .map((id) => {
          const p = placeOf(id);
          const mine = all.filter((l) => l.place === id);
          const dead = mine.every((l) => this.out.has(idOf(l)));
          return `<li data-place="${id}" class="${dead ? 'dead' : ''}"><div>${
            p.parts.length ? `<button type="button" class="nm" data-show="${id}" aria-label="${esc(p.name)}: show it in the brain">${esc(p.name)}</button>` : `<b class="nm">${esc(p.name)}</b>`
          }<small>${esc(p.where)}</small></div><div class="sides">${mine
            .map((l) => {
              const out = this.out.has(idOf(l));
              const no = this.wrong.some((w) => same(w, l));
              const word = `${out ? '<i aria-hidden="true">✕</i> ' : ''}${sideWord(l)}`;
              const full = esc(nameOf(l).endsWith(sideWord(l)) ? nameOf(l) : `${nameOf(l)}, ${sideWord(l)}`);
              const what = this.naming ? `aria-label="It is this: ${full}"` : `aria-pressed="${out}" aria-label="${full}: crossed out"`;
              return `<button type="button" class="s${out ? ' out' : ''}${no ? ' no' : ''}" data-l="${idOf(l)}" ${what}>${word}</button>`;
            })
            .join('')}</div></li>`;
        })
        .join('')}</ul>`;
    }).join('');
    this.paintBar();
  }
  private paintBar() {
    const open = this.open();
    const min = this.used();
    this.text('.time', `${min} ${min === 1 ? 'minute' : 'minutes'}`);
    this.text('.count', `${open.length} of ${lesions(this.p.level).length} left`);
    const last = this.$('.last');
    last.hidden = !!this.over || open.length !== 1;
    if (open.length === 1) last.textContent = `It is this: ${nameOf(open[0])}`;
    this.$('.strip').hidden = !!this.over;
    const unseen = [...new Set(open.filter((l) => !placeOf(l.place).parts.length).map((l) => placeOf(l.place).name.toLowerCase()))];
    this.$('.hid').hidden = !!this.over;
    this.text('.hid', !unseen.length ? '' : `Still possible, but not in this model: ${unseen.join(', ')}.`);
    this.wake();
  }

  private lesionOf = (id: string): Lesion => lesions(this.p.level).find((l) => idOf(l) === id)!;
  private board(at: HTMLElement) {
    const b = at.closest<HTMLElement>('button');
    if (!b) return;
    const { l, zone, show } = b.dataset;
    if (show) {
      this.shown = show;
      const [turn, tilt] = lookAt(placeOf(show).parts[0]);
      this.turnTo(turn, tilt);
      this.$('.brain').scrollIntoView({ behavior: this.reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
      return;
    }
    if (this.over) return;
    if (l && this.naming) return this.name(this.lesionOf(l));
    const group = l ? [this.lesionOf(l)] : lesions(this.p.level).filter((x) => ZONES[Number(zone)].ids.includes(x.place));
    const back = group.every((x) => this.out.has(idOf(x)));
    for (const x of group) {
      if (back) this.out.delete(idOf(x));
      else this.out.add(idOf(x));
    }
    this.$('.hint').hidden = true;
    this.paintBoard();
    this.root.querySelector<HTMLElement>(l ? `[data-l="${l}"]` : `[data-zone="${zone}"]`)!.focus({ preventScroll: true });
  }
  private point(id: string | null) {
    const now = id && placeOf(id).parts.length ? id : null;
    if (now === this.shown) return;
    this.shown = now;
    this.wake();
  }

  private hint(html: string) {
    const h = this.$('.hint');
    h.innerHTML = html;
    h.hidden = false;
    h.focus({ preventScroll: true });
    h.scrollIntoView({ behavior: this.reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  }
  /** What the test would have shown with damage at this place */
  private clash(l: Lesion): string {
    const t = against(l, this.p.lesion, this.done)!;
    return `With damage there, “${this.say(testOf(t).about)}” would have looked different: ${this.say(resultOf(t, l).say)}`;
  }
  /** A colleague looks at the board: first at mistakes, then at what is left to do. */
  private help() {
    this.helped++;
    const { level, lesion } = this.p;
    const fit = fitting(level, lesion, this.done);
    const lost = fit.find((l) => this.out.has(idOf(l)));
    const stale = this.open().filter((l) => !fit.some((x) => same(x, l)));
    const by = next(level, fit, this.done);
    if (lost && this.done.length) this.hint(`<p><b>Look again:</b> you crossed out “${esc(nameOf(lost))}”. But it fits everything that you have seen so far.</p>`);
    else if (lost) this.hint(`<p><b>Slowly:</b> you have done no test yet, so you cannot cross out anything.</p>`);
    else if (stale.length) this.hint(`<p><b>You can cross out more:</b> ${stale.length === 1 ? 'one place does' : `${stale.length} places do`} not fit any more, for example “${esc(nameOf(stale[0]))}”. ${this.clash(stale[0])}</p>`);
    else if (by) this.hint(`<p><b>Your board is right.</b> ${fit.length} are still possible. What would help now is a look at ${esc(testOf(by).about)}.</p>`);
    else this.hint(`<p><b>You have it.</b> Only one place is left, so name it.</p>`);
    this.paintBar();
  }

  private name(l: Lesion) {
    if (this.over) return;
    const { level, lesion } = this.p;
    if (same(l, lesion)) return this.finish('found');
    if (!this.wrong.some((w) => same(w, l))) this.wrong.push(l);
    const why = against(l, lesion, this.done);
    const more = fitting(level, lesion, this.done).length - 1;
    this.hint(
      `<p><b>The scan shows nothing there.</b> ${esc(nameOf(l))}: ${
        why ? `that did not fit. ${this.clash(l)}` : more > 1 ? `it fits what you have seen so far, but so do ${more} other places. Do another test first.` : 'it fits what you have seen so far, but one other place does, too.'
      }</p>`,
    );
    this.out.add(idOf(l));
    this.naming = false;
    this.setRadio('mode', 'out');
    this.paintBoard();
  }

  private finish(how: 'found' | 'told') {
    const { level, lesion, person } = this.p;
    this.over = how;
    this.shown = null;
    const p = placeOf(lesion.place);
    const used = this.used();
    const way = shortest(level, lesion);
    const n = Math.max(1, stars(level, lesion, this.done, this.wrong.length + 1) - (this.helped > 1 ? 1 : 0));
    if (how === 'found')
      try {
        const f = readFound();
        f[p.id] = Math.max(f[p.id] ?? 0, n);
        localStorage.setItem(DRAFTS.found, JSON.stringify(f));
      } catch {
        /* private window: nothing is kept */
      }
    const people = [...new Map(p.parts.flatMap((x) => this.links.cases[x] ?? [])).entries()].slice(0, 3);
    const [href, title] = this.links.lessons[p.lesson];
    const bad = testsFor(level).filter((t) => resultOf(t.id, lesion).bad);
    this.$('.end').innerHTML = `
      ${how === 'found' ? `<p class="stars" role="img" aria-label="${n} of 3 stars">${'★'.repeat(n)}<span>${'★'.repeat(3 - n)}</span></p>` : ''}
      <h3>${how === 'found' ? 'Yes, there it is' : 'It was here'}: ${esc(nameOf(lesion))}</h3>
      <p>${esc(p.why)}</p>
      <p><b>What fails:</b> ${bad.map((t) => esc(t.about)).join('; ')}.</p>
      <p>${how === 'found' ? `You needed ${used} ${used === 1 ? 'minute' : 'minutes'}${this.helped ? ' with your colleague' : ''}. ` : ''}Somebody who always takes the test that tells the most needs ${minutes(way)} ${minutes(way) === 1 ? 'minute' : 'minutes'}: ${way.map((t) => this.say(testOf(t).about)).join(', then ')}. With a good look at what ${esc(person.name)} said, you can be even faster.</p>
      <ul class="more"><li>Lesson <a href="${href}">${p.lesson} ${esc(title)}</a></li>${p.parts.length ? `<li>In the atlas: ${p.parts.map((x) => `<a href="${this.links.atlas}${x}/">${esc(atlasInfo(x).name)}</a>`).join(', ')}</li>` : ''}${
        people.length ? `<li>Real people with damage there: ${people.map(([h, w]) => `<a href="${h}">${esc(w)}</a>`).join(', ')}</li>` : ''
      }</ul>
      <p class="row"><button type="button" class="primary" data-do="next">Next patient</button><button type="button" data-do="all">What would the other tests show?</button><button type="button" data-do="link">Copy link to this patient</button></p>`;
    this.$('.end').hidden = false;
    const count = Object.keys(readFound()).length;
    this.text('.who .note', `You have found ${count} of ${PLACES.length} places so far.`);
    this.paintTests();
    this.paintBoard();
    if (p.parts.length) {
      const [turn, tilt] = lookAt(p.parts[0]);
      this.turnTo(lesion.hit === 'right' ? -turn : turn, tilt);
    }
    const end = this.$('.end');
    end.focus({ preventScroll: true });
    end.scrollIntoView({ behavior: this.reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  protected picked(): void {}
  reset(): void {
    this.meet(this.p.level, this.p.number, this.daily);
  }
  stepOnce(): void {}

  protected scene(): Scene {
    const lit = new Map<string, string>();
    const sides = new Map<string, 'left' | 'right'>();
    const names: Scene['names'] = [];
    const show = (l: Lesion[], color: string) => {
      for (const id of new Set(l.flatMap((x) => placeOf(x.place).parts))) {
        const hits = new Set(l.filter((x) => placeOf(x.place).parts.includes(id)).map((x) => x.hit));
        lit.set(id, color);
        if (hits.size === 1 && !hits.has('both')) sides.set(id, [...hits][0] as 'left' | 'right');
      }
    };
    if (this.over) {
      show([this.p.lesion], OFF);
      for (const id of placeOf(this.p.lesion.place).parts) names.push({ id, text: atlasInfo(id).name });
    } else {
      show(this.open(), GLOW);
      if (this.shown) {
        for (const id of placeOf(this.shown).parts) {
          lit.set(id, FOCUS);
          sides.delete(id);
        }
        names.push({ id: placeOf(this.shown).parts[0], text: placeOf(this.shown).name.split(',')[0] });
      }
    }
    return { lit, sides, names, arrows: [], solid: false };
  }
}

const CSS = /* css */ `
h3 { font-family: var(--font-display); font-size: 1.15em; line-height: 1.25; margin: 0 0 0.3rem; }
h3, .end { scroll-margin-top: 5rem; }
h3:focus, .end:focus, .hint:focus { outline: none; }
h4 { font-family: var(--font-display); font-size: 0.95em; margin: 0; color: var(--text-muted); }
a { color: var(--accent); font-weight: 600; }
ul { list-style: none; margin: 0; padding: 0; }
.levels { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; margin-bottom: 1rem; }
.levels button { display: block; text-align: left; white-space: normal; border-radius: var(--radius); padding: 0.55rem 0.8rem; font-weight: 400; }
.levels b { display: block; font-family: var(--font-display); }
.levels small { color: var(--text-muted); font-size: 0.84em; line-height: 1.3; display: block; }
.who { display: grid; grid-template-columns: 7.5rem 1fr; gap: 0.7rem 1rem; align-items: start; }
.chart { margin: 1rem 0 1.2rem; }
.brain { scroll-margin-top: 7rem; }
.brain .stage canvas { aspect-ratio: 1.42; }
.hid { margin: 0.5rem 0 0; min-height: 2.6em; }
.list { margin-top: 0.8rem; }
.face { display: block; width: 100%; height: auto; border-radius: var(--radius); background: var(--surface-2); border: 1px solid var(--border); }
.says { font-size: 1.08em; margin: 0 0 0.5rem; text-wrap: pretty; }
.who .note { margin: 0; }
.who .row { grid-column: 1 / -1; margin: 0; }
.who button { min-height: 2.2rem; padding: 0.2rem 0.8rem; font-size: 0.92em; }
.bodies { max-width: 25rem; margin: 0 auto 0.6rem; }
.mid { text-align: center; margin: 0.3rem 0 0; }
.desk { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); gap: 1.4rem; }
.desk .note { margin: 0 0 0.6rem; }
.tests h4 { margin: 0.8rem 0 0.35rem; }
.tests li { border: 1px solid var(--border); border-left: 5px solid var(--border-strong); border-radius: var(--radius-s); background: var(--surface-2); margin-bottom: 0.4rem; }
.tests li.ok:not(.un) { border-left-color: var(--good); }
.tests li.bad:not(.un) { border-left-color: var(--bad); }
.t { width: 100%; justify-content: space-between; text-align: left; white-space: normal; border: 0; background: none; border-radius: var(--radius-s); font-weight: 600; padding: 0.4rem 0.75rem; line-height: 1.3; }
.t:hover:not([aria-disabled]) { background: var(--accent-soft); }
.t[aria-disabled] { cursor: default; }
.t small { font-weight: 400; color: var(--text-muted); flex: none; font-family: var(--font-mono); font-size: 0.8em; }
.tests li p { margin: 0; padding: 0 0.75rem 0.6rem; text-wrap: pretty; }
.tests li.ok b { color: var(--good); }
.tests li.bad b { color: var(--bad); }
.tools { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.6rem; }
.tools .seg { margin: 0; }
.tools button { min-height: 2.3rem; padding: 0.2rem 0.8rem; font-size: 0.92em; }
.hint { padding: 0.65rem 0.9rem; border-radius: var(--radius-s); background: var(--surface-2); border-left: 5px solid var(--warn); margin-bottom: 0.7rem; }
.hint p { margin: 0; }
.zone { display: flex; justify-content: space-between; align-items: center; margin: 0.75rem 0 0.35rem; min-height: 1.9rem; }
.small { min-height: 1.9rem; padding: 0.05rem 0.7rem; font-size: 0.82em; font-weight: 500; background: none; }
.board li { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.35rem 0.4rem 0.35rem 0.75rem; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--surface-2); margin-bottom: 0.35rem; }
.board li:hover { border-color: var(--border-strong); }
.board small { display: block; color: var(--text-muted); font-size: 0.82em; line-height: 1.25; }
.nm { display: inline; padding: 0; margin: 0; min-height: 0; border: 0; background: none; border-radius: 3px; font-weight: 600; text-align: left; white-space: normal; line-height: 1.25; }
button.nm:hover { color: var(--accent); }
.sides { display: flex; gap: 0.3rem; flex: none; }
.s { min-height: 2.3rem; padding: 0.1rem 0.75rem; font-size: 0.9em; border-color: color-mix(in srgb, #ffb84d 65%, var(--border-strong)); background: color-mix(in srgb, #ffb84d 14%, var(--surface)); }
.s.out { background: none; border-color: var(--border); border-style: dashed; color: var(--text-muted); font-weight: 400; text-decoration: line-through; }
.s i { font-style: normal; }
.naming .s { border-color: var(--accent); background: var(--accent-soft); }
.naming .s.out { background: none; }
.s.no { border-color: var(--bad); }
.dead > div:first-child { opacity: 0.72; }
.dead .nm { text-decoration: line-through; text-decoration-thickness: 1px; font-weight: 400; }
.strip { position: sticky; bottom: 0.5rem; z-index: 3; display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 1.1rem; margin-top: 1rem; padding: 0.5rem 0.9rem; background: var(--surface-3); border: 1px solid var(--border-strong); border-radius: var(--radius); box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28); font-weight: 600; }
.strip .count { color: var(--text-muted); font-weight: 400; }
.strip button { min-height: 2.2rem; padding: 0.2rem 0.85rem; }
.strip .last { margin-left: auto; white-space: normal; }
.jump { display: none; gap: 0.4rem; margin-left: auto; }
.end { margin-bottom: 1.1rem; padding: 1rem 1.2rem; border: 2px solid var(--good); border-radius: var(--radius); background: color-mix(in srgb, var(--good) 8%, var(--surface)); }
.end h3 { font-size: 1.35em; }
.end p { margin: 0.4rem 0; text-wrap: pretty; }
.stars { font-size: 1.7em; line-height: 1; color: var(--warn); letter-spacing: 0.1em; margin: 0 0 0.4rem; }
.stars span { opacity: 0.25; }
.more { margin: 0.6rem 0; }
.more li { margin: 0.2rem 0; }
/* The brain stays in view while the places are crossed out below it */
@container (min-width: 861px) {
  .brain { position: sticky; top: 4.2rem; z-index: 2; background: var(--surface); padding-bottom: 0.4rem; }
}
@media (max-height: 760px) { .brain { position: static !important; } }
@container (max-width: 860px) {
  .desk { grid-template-columns: 1fr; }
  .desk.over .b { order: -1; }
  .brain .stage canvas { aspect-ratio: 1.16; }
  .jump { display: flex; }
  h3, .end { scroll-margin-top: 7rem; }
  .levels { grid-template-columns: 1fr; gap: 0.35rem; }
  .levels button { padding: 0.4rem 0.8rem; }
  .strip .last { margin-left: 0; width: 100%; }
}
@container (max-width: 460px) {
  .who { grid-template-columns: 5.6rem 1fr; gap: 0.8rem; }
  .strip { padding: 0.4rem 0.7rem; gap: 0.3rem 0.8rem; font-size: 0.92em; }
  .strip button { padding: 0.2rem 0.65rem; }
}
`;
if (!customElements.get('nc-detective')) customElements.define('nc-detective', DetectiveElement);
