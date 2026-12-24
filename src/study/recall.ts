import { esc, PracticeElement } from '../practice/base';
import { DRAFTS } from '../practice/store';
import { ago, assign, cards, isRight, LISTS, parseTrial, score, TIMES, verdict, type Answer, type Card, type Guess, type Trial, type Word } from './recall-model';

/**
 * <nc-recall>: learn 16 words, half of them by reading again and half by recalling, and find out tomorrow which half stayed.
 * The state is kept in the browser, so that the test can come a day later.
 */

const SPEEDS = { normal: { name: 'Normal', by: 1 }, slow: { name: 'Slower', by: 1.8 }, hand: { name: 'I press a button', by: 0 } };
type Speed = keyof typeof SPEEDS;

export class RecallElement extends PracticeElement {
  private trial: Trial | null = null;
  private queue: Card[] = [];
  private at = 0;
  private timer = 0;
  private speed: Speed = 'normal';
  private testing: Word[] = [];
  private answers: Record<string, Answer> = {};

  protected extraCss(): string {
    return /* css */ `
      :host { margin: 1.5rem 0; }
      .box { min-height: 19rem; display: grid; align-content: start; }
      .box fieldset { border: 0; padding: 0; margin: 0 0 1rem; }
      .box legend { padding: 0; }
      .h:focus { outline: none; }
      .stage { display: grid; place-content: center; justify-items: center; gap: 0.3rem; min-height: 11rem; text-align: center; }
      .stage .w { font-family: var(--font-display); font-weight: 700; font-size: 2.3em; line-height: 1.15; overflow-wrap: anywhere; }
      .stage .m { font-size: 1.5em; min-height: 1.5em; color: var(--accent); font-weight: 600; }
      .stage .m.q { color: var(--text-faint); }
      .how { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.2rem 1rem; }
      .answer { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
      .answer input { min-height: 2.9rem; width: 14rem; max-width: 100%; padding: 0.3rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius-s); background: var(--surface-2); font-size: 1.1em; }
      .halves { display: grid; gap: 0.8rem 1.4rem; margin: 1rem 0; }
      @container (min-width: 620px) { .halves { grid-template-columns: 1fr 1fr; } }
      .halves h4 { margin: 0 0 0.4rem; font-size: 1em; }
      .halves b { font-family: var(--font-display); font-size: 1.6em; }
      .halves ul { list-style: none; margin: 0.4rem 0 0; padding: 0; display: grid; gap: 0.3rem; }
      .halves li { display: grid; grid-template-columns: 1.3rem 1fr; gap: 0.5rem; align-items: baseline; padding: 0.35rem 0.6rem; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--surface-2); }
      .halves li.ok { border-color: var(--good); }
      .halves li small { grid-column: 2; color: var(--text-muted); line-height: 1.35; }
      .halves .t { color: var(--bad); font-weight: 700; }
      .halves .ok .t { color: var(--good); }
    `;
  }

  protected build(): void {
    this.add('<section class="panel" aria-label="An experiment with your memory"><div class="box"></div></section>');
    // The words must not run on while you look at another tab
    document.addEventListener('visibilitychange', () => {
      if (!this.queue.length || this.speed === 'hand') return;
      if (document.hidden) clearTimeout(this.timer);
      else this.card();
    });
  }

  protected refresh(): void {
    this.trial = this.stored();
    if (!this.trial) this.intro();
    else if (this.trial.tested) this.result();
    else this.wait();
  }

  private stored(): Trial | null {
    try {
      return parseTrial(localStorage.getItem(DRAFTS.memory));
    } catch {
      return null;
    }
  }
  private keep(): void {
    try {
      localStorage.setItem(DRAFTS.memory, JSON.stringify(this.trial));
    } catch {
      /* this browser stores nothing: the experiment lives as long as the page */
    }
  }
  private show(html: string, focus = ''): void {
    this.$('.box').innerHTML = html;
    if (focus) this.$(focus).focus({ preventScroll: true });
  }

  // ---------- Learning ----------

  private intro(list = 0): void {
    this.show(`
      <h3>Learn 16 words in two ways</h3>
      <p>The parts of the brain have old Latin and Greek names. You will see 16 of these words with their meaning. After that, you practise one half by <strong>reading them again</strong>, and the other half by <strong>recalling them</strong>. The computer decides by chance which word goes where, and both halves get exactly the same time.</p>
      <p>This takes about four minutes. Tomorrow you come back for a short test. The page remembers everything in your browser.</p>
      <fieldset><legend>How fast?</legend><div class="seg">${(Object.keys(SPEEDS) as Speed[]).map((s) => `<label><input type="radio" name="speed" value="${s}" ${s === this.speed ? 'checked' : ''} />${SPEEDS[s].name}</label>`).join('')}</div></fieldset>
      <div class="go"><button type="button" class="primary begin">Start</button></div>`);
    this.listen('.begin', 'click', () => {
      this.speed = this.$<HTMLInputElement>('input[name="speed"]:checked').value as Speed;
      const ways = assign(LISTS[list]!, Math.random);
      this.trial = { list, ways, learned: 0, guess: 'same' };
      this.queue = cards(LISTS[list]!, ways, Math.random);
      this.at = 0;
      this.show(`
        <div class="how small muted"><span class="what" role="status"></span><span class="n"></span></div>
        <div class="stage" tabindex="-1"><span class="w" lang="la"></span><span class="m"></span></div>
        <div class="row" style="justify-content:center"><button type="button" class="primary on" hidden>Next</button><button type="button" class="stop">Stop</button></div>`, '.stage');
      this.listen('.stop', 'click', () => {
        clearTimeout(this.timer);
        this.queue = [];
        this.refresh();
      });
      this.listen('.on', 'click', () => this.step());
      this.card();
    });
  }

  /** Show the card; with a timer, everything goes on by itself. */
  private card(open = false): void {
    clearTimeout(this.timer);
    const c = this.queue[this.at]!;
    const ask = c.way === 'recall' && !open;
    this.$('.what').textContent = !c.round ? 'Read each word with its meaning.' : c.way === 'read' ? 'Read it again.' : 'What does it mean? Say it to yourself.';
    this.$('.n').textContent = `${this.at + 1} of ${this.queue.length}`;
    this.$('.w').textContent = c.word.word;
    const m = this.$('.m');
    m.textContent = ask ? '?' : c.word.means;
    m.classList.toggle('q', ask);
    if (this.speed === 'hand') {
      const on = this.$('.on');
      on.hidden = false;
      on.textContent = ask ? 'Show the meaning' : 'Next';
      this.say(ask ? c.word.word : `${c.word.word}: ${c.word.means}`);
      return;
    }
    const s = !c.round ? TIMES.first : c.way === 'read' ? TIMES.practice : open ? TIMES.practice - TIMES.cue : TIMES.cue;
    this.timer = window.setTimeout(() => this.step(), s * 1000 * SPEEDS[this.speed].by);
  }
  private step(): void {
    const c = this.queue[this.at]!;
    if (c.way === 'recall' && this.$('.m').classList.contains('q')) return this.card(true);
    if (++this.at < this.queue.length) return this.card();
    this.queue = [];
    this.trial!.learned = Date.now();
    this.ask();
  }

  private ask(): void {
    this.show(`
      <h3 tabindex="-1" class="h">One question before you go</h3>
      <p>You have read eight words again and again, and you have recalled the other eight. Of which half will you know more tomorrow?</p>
      <div class="options">
        <button type="button" data-g="read">The words that I read again</button>
        <button type="button" data-g="recall">The words that I recalled</button>
        <button type="button" data-g="same">There will be no difference</button>
      </div>`, '.h');
    this.all<HTMLElement>('[data-g]').forEach((b) =>
      b.addEventListener('click', () => {
        this.trial!.guess = b.dataset.g as Guess;
        this.keep();
        this.wait(true);
      }),
    );
  }

  // ---------- The test ----------

  private wait(fresh = false): void {
    const t = this.trial!;
    const hours = (Date.now() - t.learned) / 3_600_000;
    this.show(`
      <h3 tabindex="-1" class="h">${fresh ? 'Now forget about it until tomorrow' : 'Are you ready for the test?'}</h3>
      <p>${fresh ? 'Do not practise the words. ' : `You learned the 16 words ${ago(hours)} ago. `}${hours < 12 ? 'The test tells you most after at least one night. Right after learning, both halves often look the same, or reading even looks better.' : 'It takes about two minutes. Do not look them up before.'}</p>
      <div class="go"><button type="button" class="${hours < 12 ? '' : 'primary '}test">${hours < 12 ? 'Take the test now anyway' : 'Take the test'}</button><button type="button" class="over">Start again with new words</button></div>`, fresh ? '.h' : '');
    this.listen('.test', 'click', () => {
      this.testing = LISTS[t.list]!.map((w) => ({ w, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.w);
      this.answers = {};
      this.at = 0;
      this.show(`
        <div class="how small muted"><span>What does it mean?</span><span class="n"></span></div>
        <div class="stage"><span class="w" id="tw" lang="la"></span></div>
        <form class="answer"><input type="text" aria-labelledby="tw" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next" /><button type="submit" class="primary">Next</button></form>
        <p class="small muted" style="text-align:center;margin-top:0.8rem">Nothing comes to mind? Leave it empty and go on.</p>`);
      this.listen('.answer', 'submit', (e) => {
        e.preventDefault();
        const w = this.testing[this.at]!;
        const text = this.$<HTMLInputElement>('.answer input').value.trim().slice(0, 60);
        this.answers[w.word] = { text, ok: isRight(text, w) };
        if (++this.at < this.testing.length) return this.question();
        t.answers = this.answers;
        t.tested = Date.now();
        this.keep();
        this.result(true);
      });
      this.question();
    });
    this.listen('.over', 'click', () => this.intro((t.list + 1) % LISTS.length));
  }
  private question(): void {
    this.$('.w').textContent = this.testing[this.at]!.word;
    this.$('.n').textContent = `${this.at + 1} of ${this.testing.length}`;
    const i = this.$<HTMLInputElement>('.answer input');
    i.value = '';
    i.focus({ preventScroll: true });
  }

  // ---------- The result ----------

  private result(fresh = false): void {
    const t = this.trial!;
    const s = score(t);
    const half = (way: 'read' | 'recall') => `
      <div><h4>${way === 'read' ? 'Read again' : 'Recalled'}: <b>${s[way]}</b> of ${s.of}</h4><ul>${LISTS[t.list]!.filter((w) => t.ways[w.word] === way)
        .map((w) => {
          const a = t.answers![w.word]!;
          return `<li class="${a.ok ? 'ok' : ''}"><span class="t">${a.ok ? '✓' : '✗'}</span><span><strong lang="la">${esc(w.word)}</strong>: ${esc(w.means)}${a.ok ? '' : ` <span class="small muted">(${a.text ? `you wrote “${esc(a.text)}”` : 'no answer'})</span>`}</span><small>${esc(w.where)}${a.ok || !a.text ? '' : ` <button type="button" class="mine" data-w="${esc(w.word)}" style="min-height:1.9rem;padding:0.1rem 0.7rem;font-size:1em">My answer was right</button>`}</small></li>`;
        })
        .join('')}</ul></div>`;
    this.show(`
      <h3 tabindex="-1" class="h">Your memory after ${ago(s.hours)}</h3>
      <p class="says" role="status">${verdict(s, t.guess)}</p>
      <div class="halves">${half('recall')}${half('read')}</div>
      <p class="small muted">This is one person with sixteen words, so chance has a lot to say here. If it came out the other way round, this does not prove much, and the same is true if it came out as expected. Do it again with the other list, or put the results of your whole group together.</p>
      <div class="go"><button type="button" class="over">Do it again with other words</button></div>`, fresh ? '.h' : '');
    this.all<HTMLElement>('.mine').forEach((b) =>
      b.addEventListener('click', () => {
        t.answers![b.dataset.w!]!.ok = true;
        this.keep();
        this.result(true);
      }),
    );
    this.listen('.over', 'click', () => this.intro((t.list + 1) % LISTS.length));
  }
}

if (!customElements.get('nc-recall')) customElements.define('nc-recall', RecallElement);
