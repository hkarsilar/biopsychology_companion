import { esc } from '../practice/base';
import { findWords, words } from './model';
import { ESSAY_KINDS, MARKS, type Essay } from './types';

export const markCss = /* css */ `
.essay-q { margin: 0 0 1rem; }
.essay-q ol { margin: 0.6rem 0 0; padding-left: 1.5rem; }
.essay-q li { margin: 0.35rem 0; padding-left: 0.2rem; }
.kind { display: inline-block; font-size: 0.82em; font-weight: 700; color: var(--accent); margin: 0 0 0.3rem; }
.task summary { cursor: pointer; font-weight: 700; margin-bottom: 0.5rem; }
.marking h3 { margin-top: 1.2rem; }
.two-col { display: grid; gap: 1rem 1.4rem; }
@container (min-width: 820px) { .two-col { grid-template-columns: 1fr 1fr; align-items: start; } .two-col > .mine { position: sticky; top: 5rem; } }
.paper-text { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 28rem; overflow: auto; padding: 0.8rem 1rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); line-height: 1.6; }
.paper-text.none { white-space: normal; color: var(--text-muted); }
mark { background: color-mix(in srgb, var(--accent) 30%, transparent); color: inherit; border-radius: 3px; padding: 0 0.1em; box-shadow: 0 2px 0 var(--accent); }
.points { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
.points li { border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); padding: 0.55rem 0.7rem 0.65rem; }
.points li.lit { border-color: var(--accent); background: var(--accent-soft); }
.points .look { display: grid; grid-template-columns: auto 1fr; gap: 0.6rem; width: 100%; min-height: 0; padding: 0.15rem; border: 0; border-radius: var(--radius-s); background: none; text-align: left; white-space: normal; font-weight: 400; line-height: 1.45; align-items: start; justify-content: start; }
.points .look:hover .say { text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 0.2em; }
.no { display: inline-grid; place-items: center; width: 1.6em; height: 1.6em; border-radius: 50%; background: var(--surface-3); font-family: var(--font-mono); font-size: 0.88em; font-weight: 600; flex: none; }
.lit .no, .piece.lit .no { background: var(--accent); color: var(--accent-ink); }
.give { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 0.7rem; margin: 0.5rem 0 0 2.4rem; }
.give .seg { margin: 0; }
.give .seg label { min-height: 2.2rem; padding: 0.2rem 0.75rem; font-family: var(--font-mono); }
.sum-line { font-size: 1.15em; margin: 1rem 0; }
.sum-line b { font-family: var(--font-display); font-size: 1.35em; }
.piece { margin: 0 0 0.5rem; padding: 0.5rem 0.7rem; border-left: 4px solid var(--border-strong); border-radius: 0 var(--radius-s) var(--radius-s) 0; }
.piece.lit { border-left-color: var(--accent); background: var(--accent-soft); }
.piece .no { float: right; margin: 0 0 0.2rem 0.6rem; }
.trap { border-left: 4px solid var(--warn); padding: 0.2rem 0 0.2rem 0.8rem; margin-top: 1rem; }
`;

/** The question of an essay, with its parts as a), b), c) */
export const question = (e: Essay): string => `<div class="essay-q"><p>${esc(e.q)}</p><ol type="a">${e.parts.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>`;

let made = 0;

/**
 * Students mark their own essay: for each point of the checklist, they read their text again and decide.
 * Then a good answer appears. A click on a point shows where it is in both texts.
 */
export class Marking {
  private marks: (number | null)[];
  private lit = -1;
  private readonly id = ++made;

  constructor(
    private readonly host: HTMLElement,
    private readonly essay: Essay,
    private readonly text: string,
    private readonly changed: (sum: number, marks: (number | null)[]) => void,
    /** Marks from an earlier visit */
    before: (number | null)[] = [],
  ) {
    this.marks = essay.points.map((p, i) => {
      const m = before[i] ?? null;
      return m !== null && m >= 0 && m <= p.marks ? m : null;
    });
    this.build();
  }

  private build(): void {
    const e = this.essay;
    const n = words(this.text);
    this.host.innerHTML = `
      <div class="marking">
        <details class="task"><summary>Read the question again</summary>${question(e)}</details>
        <div class="two-col">
          <div class="mine">
            <h3>Your answer${n ? ` <span class="small muted">${n} words</span>` : ''}</h3>
            ${n ? `<div class="paper-text" tabindex="0" role="region" aria-label="Your answer"></div>` : '<div class="paper-text none">Nothing is written here. If you wrote on paper, take your page now. If you had no answer, read the points and try to say each of them in your own words.</div>'}
          </div>
          <div>
            <h3>What earns marks</h3>
            <p class="small muted">Read your answer as if somebody else had written it. Give a point only if it is really on the page, and not if you just knew it.${n ? ' Click on a point to see where you may have made it.' : ''}</p>
            <ol class="points">
              ${e.points
                .map(
                  (p, i) => `<li data-p="${i}">
                <button type="button" class="look" aria-pressed="false"><span class="no" aria-hidden="true">${i + 1}</span><span class="say">${esc(p.say)}</span></button>
                <div class="give"><div class="seg" role="radiogroup" aria-label="Marks for point ${i + 1}">${Array.from({ length: p.marks + 1 }, (_, m) => `<label><input type="radio" name="p${this.id}-${i}" value="${m}" ${this.marks[i] === m ? 'checked' : ''} />${m}</label>`).join('')}</div><span class="small muted found"></span></div>
              </li>`,
                )
                .join('')}
            </ol>
          </div>
        </div>
        <p class="sum-line" role="status"></p>
        <p><button type="button" class="primary show">Show a good answer</button></p>
        <div class="model" hidden>
          <h3 tabindex="-1">A good answer</h3>
          <p class="small muted">The numbers show which point each piece earns. Your answer may use other words and another order.</p>
          ${e.model.map(([t, at]) => `<div class="piece" data-p="${at}">${at >= 0 ? `<span class="no" aria-label="Point ${at + 1}">${at + 1}</span>` : ''}${esc(t)}</div>`).join('')}
          <p class="trap"><strong>What often goes wrong:</strong> ${esc(e.trap)}</p>
        </div>
      </div>`;
    this.host.querySelectorAll<HTMLElement>('.points li').forEach((li) => {
      const i = Number(li.dataset.p);
      li.querySelector('.look')!.addEventListener('click', () => this.light(this.lit === i ? -1 : i));
      li.querySelectorAll<HTMLInputElement>('input').forEach((r) =>
        r.addEventListener('change', () => {
          this.marks[i] = Number(r.value);
          this.changed(this.sum(), this.marks);
        }),
      );
      if (n) {
        const found = findWords(this.text, e.points[i]!.words).length;
        li.querySelector('.found')!.textContent = found ? `${found === 1 ? 'One word' : `${found} words`} to look at` : 'No typical word found';
      }
    });
    const show = this.host.querySelector<HTMLButtonElement>('.show')!;
    show.addEventListener('click', () => {
      const m = this.host.querySelector<HTMLElement>('.model')!;
      m.hidden = false;
      show.parentElement!.hidden = true;
      m.querySelector('h3')!.focus();
    });
    this.write();
    this.sum();
  }

  private write(): void {
    const box = this.host.querySelector('.paper-text:not(.none)');
    if (!box) return;
    const at = this.lit < 0 ? [] : findWords(this.text, this.essay.points[this.lit]!.words);
    let out = '';
    let last = 0;
    for (const [a, b] of at) {
      out += `${esc(this.text.slice(last, a))}<mark>${esc(this.text.slice(a, b))}</mark>`;
      last = b;
    }
    box.innerHTML = out + esc(this.text.slice(last));
    const first = box.querySelector('mark');
    if (first) box.scrollTop = Math.max(0, first.offsetTop - (box as HTMLElement).offsetTop - 60);
  }

  private light(i: number): void {
    this.lit = i;
    this.host.querySelectorAll<HTMLElement>('[data-p]').forEach((el) => el.classList.toggle('lit', i >= 0 && Number(el.dataset.p) === i));
    this.host.querySelectorAll('.look').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    this.write();
  }

  private sum(): number {
    const given = this.marks.filter((m) => m !== null);
    const sum = given.reduce((a, b) => a + b, 0);
    const left = this.marks.length - given.length;
    this.host.querySelector('.sum-line')!.innerHTML = given.length ? `<b>${sum}</b> of ${MARKS} marks${left ? `, <span class="muted">${left} ${left === 1 ? 'point is' : 'points are'} still open</span>` : ''}` : `<span class="muted">Decide for each point how many marks your answer earns.</span>`;
    return sum;
  }
}

export const kindLine = (e: Essay): string => `<span class="kind">${ESSAY_KINDS[e.kind].name}</span>`;
