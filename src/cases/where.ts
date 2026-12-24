import { head } from '../sims/shared/kit';
import { atlasInfo, lookAt } from '../atlas/places';
import { AtlasStage, OFF, STAGE_CSS, type Scene } from '../atlas/stage';
import { esc } from './examine';

/**
 * <nc-where base="/atlas/">: "Where is the damage?" in a case file. Click on the brain to find out what a part is
 * called, then choose an answer; the damaged parts light up. Some damage is not in the brain: then there is only the question.
 */
export interface Question {
  title?: string;
  ask: string;
  options: string[];
  answer: number;
  say: string;
  parts: string[];
  side?: 'left' | 'right';
  look?: [number, number];
  glass?: boolean;
}
const REST: [number, number] = [70, 12];

export class WhereElement extends AtlasStage {
  private q!: Question;
  private base = '';
  private chosen: number | null = null;
  private clicked: string | null = null;
  private waiting?: IntersectionObserver;

  protected build(): void {
    this.q = JSON.parse(this.querySelector('script[type="application/json"]')!.textContent!) as Question;
    this.base = this.getAttribute('base') ?? '';
    this.view = REST;
    const brain = this.q.parts.length > 0;
    this.html(`
      <style>
        ${STAGE_CSS}
        .main { display: grid; gap: 1.1rem; }
        .main.two { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); }
        .q { margin: 0 0 0.7rem; font-weight: 600; font-size: 1.08em; text-wrap: pretty; }
        .options button { min-height: 2.8rem; }
        .options button:disabled { opacity: 1; }
        .options .mark { margin-left: auto; padding-left: 0.6rem; font-size: 0.86em; white-space: nowrap; }
        .is { min-height: 3.2em; margin: 0.7rem 0 0; }
        .is a, .fb a { color: var(--accent); font-weight: 600; }
        .fb { margin-top: 0.9rem; padding: 0.8rem 1rem; border-radius: var(--radius); background: var(--surface-2); border-left: 5px solid var(--accent); }
        .fb p { margin: 0; }
        .fb p + p { margin-top: 0.5rem; }
        @container (max-width: 720px) { .main.two { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head(esc(this.q.title ?? (brain ? 'Where is the damage?' : 'What is behind it?')), brain ? 'Turn the brain and click on parts to learn their names. Then answer' : 'Think of the two lists above')}
        <div class="main${brain ? ' two' : ''}">
          ${brain ? `<div>${this.stageHtml('The model brain.')}${this.underHtml()}<p class="is note" aria-live="polite"></p></div>` : ''}
          <div class="side">
            <p class="q" id="q">${esc(this.q.ask)}</p>
            <div class="options" role="group" aria-labelledby="q">${this.q.options.map((o, i) => `<button type="button" data-o="${i}">${esc(o)}</button>`).join('')}</div>
            <div class="fb" tabindex="-1" hidden></div>
            <div class="row"><button type="button" class="again" hidden>Ask me again</button></div>
          </div>
        </div>
      </div>`);
    this.root.querySelectorAll<HTMLButtonElement>('.options button').forEach((b) => b.addEventListener('click', () => this.answer(Number(b.dataset.o))));
    this.on('.again', 'click', () => {
      this.reset();
      this.root.querySelector<HTMLButtonElement>('.options button')!.focus();
    });
    if (!brain) {
      this.setAttribute('ready', '');
      return;
    }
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

  private answer(i: number): void {
    if (this.chosen !== null) return;
    this.chosen = i;
    const { answer, say, parts } = this.q;
    this.root.querySelectorAll<HTMLButtonElement>('.options button').forEach((b, k) => {
      b.disabled = true;
      if (k === answer) b.classList.add('right');
      else if (k === i) b.classList.add('wrong');
      if (k === answer || k === i) b.insertAdjacentHTML('beforeend', `<span class="mark">${k === answer ? '✓ Right' : '✕ Your answer'}</span>`);
    });
    const fb = this.$('.fb');
    fb.hidden = false;
    fb.innerHTML = `<p><b>${i === answer ? 'Yes.' : 'Not quite.'}</b> ${esc(say)}</p>${
      parts.length ? `<p>In the atlas: ${parts.map((id) => `<a href="${this.base}${id}/">${esc(atlasInfo(id).name)}</a>`).join(', ')}.</p>` : ''
    }`;
    this.$('.again').hidden = false;
    if (parts.length) {
      this.wish = null;
      this.said(null);
      const [turn, tilt] = this.q.look ?? lookAt(parts[0]);
      this.turnTo(this.q.side === 'right' && !this.q.look ? -turn : turn, tilt);
    }
    fb.focus({ preventScroll: true });
  }
  protected picked(id: string | null): void {
    this.said(id);
    this.wake();
  }
  private said(id: string | null): void {
    this.clicked = id;
    const is = this.root.querySelector('.is');
    if (!is) return;
    const i = id ? atlasInfo(id) : null;
    is.innerHTML = i ? `You clicked on: <b>${esc(i.name)}.</b> ${esc(i.job)}` : '';
  }

  reset(): void {
    this.chosen = null;
    this.root.querySelectorAll<HTMLButtonElement>('.options button').forEach((b) => {
      b.disabled = false;
      b.classList.remove('right', 'wrong');
      b.querySelector('.mark')?.remove();
    });
    this.$('.fb').hidden = true;
    this.$('.again').hidden = true;
    if (this.q.parts.length) {
      this.said(null);
      this.wish = null;
      this.turnTo(...REST);
    }
  }
  stepOnce(): void {}

  protected scene(): Scene {
    const { parts, side, glass } = this.q;
    const lit = new Map<string, string>();
    const names: Scene['names'] = [];
    if (this.chosen !== null)
      for (const id of parts) {
        lit.set(id, OFF);
        names.push({ id, text: atlasInfo(id).name });
      }
    if (this.clicked && !lit.has(this.clicked)) {
      if (this.chosen === null) lit.set(this.clicked, '#3b8bff');
      names.push({ id: this.clicked, text: atlasInfo(this.clicked).name });
    }
    const first = this.chosen === null ? this.clicked : parts[0];
    return { lit, names, arrows: [], solid: this.chosen !== null && glass ? false : first ? !!lookAt(first)[2] : true, lobes: true, side: this.chosen !== null ? side : undefined };
  }
}
if (!customElements.get('nc-where')) customElements.define('nc-where', WhereElement);
