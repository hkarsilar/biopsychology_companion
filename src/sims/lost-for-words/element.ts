import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { PLAIN } from '../shared/brain/palette';
import { codeOf } from '../shared/brain/regions';
import { NAME, obey, ORDERS, repeat, speak, type Damage } from './speech';

/**
 * <nc-lost-for-words>: damage a part of the language network and examine the patient at the bedside.
 *
 * Attributes: preset, damage (none | broca | wernicke | bundle | both), quiz, present, lab-href.
 */

type Test = 'speak' | 'repeat' | 'order';
type Node = 'ear' | 'wernicke' | 'meaning' | 'bundle' | 'broca' | 'mouth';
export const WORDS_PRESETS: Record<string, { damage?: Damage; test?: Test; quiz?: boolean }> = {
  start: { damage: 'none' },
  broca: { damage: 'broca', test: 'speak' },
  wernicke: { damage: 'wernicke', test: 'speak' },
  bundle: { damage: 'bundle', test: 'repeat' },
  global: { damage: 'both', test: 'speak' },
  quiz: { quiz: true },
};
const SENTENCES = [
  'Yesterday my brother was walking to the market because he wanted to buy a kettle.',
  'The capybara is sitting in the pond, and a small bird has landed on its head.',
  'I dropped my keys in the canal when I was talking to a friend.',
  'She baked a cake for the children and forgot to turn off the oven.',
];
const CHOICE: [Damage, string][] = [
  ['none', 'Nothing'],
  ['broca', 'Broca’s area'],
  ['wernicke', 'Wernicke’s area'],
  ['bundle', 'The bundle between them'],
  ['both', 'All of it'],
];
const ORDER_OF_PATIENTS: Damage[] = ['wernicke', 'broca', 'bundle', 'both', 'broca', 'wernicke', 'bundle', 'none'];
/** The way a word takes in each test, and the place where each kind of damage stops or spoils it */
const PATH: Record<Test, Node[]> = {
  speak: ['meaning', 'broca', 'mouth'],
  repeat: ['ear', 'wernicke', 'bundle', 'broca', 'mouth'],
  order: ['ear', 'wernicke', 'meaning'],
};
const hurts = (d: Damage, n: Node) => d === n || (d === 'both' && (n === 'broca' || n === 'wernicke' || n === 'bundle'));

interface Line {
  who: 'you' | 'patient' | 'act';
  words: string[];
  shown: number;
  /** Words per second */
  rate: number;
}

export class LostForWordsElement extends SimElement {
  private damage: Damage = 'none';
  private quiz = false;
  private round = 0;
  private right = 0;
  private guess: Damage | null = null;
  private sentence = SENTENCES[0];
  private test: Test | null = null;
  private lines: Line[] = [];
  private seen: Partial<Record<Test, string>> = {};
  private pic: BrainPicture | null = null;
  private t = 0;
  private voice = false;
  private carry = 0;

  protected build(): void {
    this.html(`
      <style>
        .bar > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; } .bar { margin-bottom: 0.8rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 0.8rem; align-items: start; }
        .c-brain { aspect-ratio: 1.16; }
        .talk { border: 1px solid var(--border); border-radius: var(--radius-m, 12px); padding: 0.8rem; height: 17.5rem; overflow-y: auto; display: flex; flex-direction: column; gap: 0.55rem; background: var(--bg); }
        .talk p { margin: 0; padding: 0.5rem 0.75rem; border-radius: 14px; max-width: 92%; }
        .you { align-self: flex-end; background: var(--accent-soft, #2a2550); border-bottom-right-radius: 4px !important; }
        .patient { align-self: flex-start; background: var(--surface-2, #1d2740); border-bottom-left-radius: 4px !important; }
        .act { align-self: flex-start; font-style: italic; color: var(--text-muted); padding-left: 0 !important; }
        .talk small { display: block; font-size: 0.78em; color: var(--text-muted); font-style: normal; }
        .hint { color: var(--text-muted); }
        .tests { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.6rem; margin: 0.9rem 0 0; }
        .tests label { font-size: 0.88em; color: var(--text-muted); display: block; margin-bottom: 0.2rem; }
        .line { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
        .line input[type=text], .line select { flex: 1 1 15rem; min-width: 0; font: inherit; padding: 0.45rem 0.6rem; border-radius: 10px; border: 1px solid var(--border); background: var(--bg); color: var(--text); }
        table { border-collapse: collapse; width: 100%; margin: 0.9rem 0 0; } td, th { text-align: left; padding: 0.35rem 0.6rem 0.35rem 0; border-top: 1px solid var(--border); font-weight: 400; vertical-align: top; } th { font-weight: 600; width: 34%; }
        .quizbox { margin-top: 0.8rem; min-height: 0; } .quizbox .row { margin-top: 0.5rem; }
        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } .talk { height: 13.5rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Lost for words', 'Damage the language network, then sit down at the bed and talk.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar"><span>What is damaged?</span>${seg('damage', 'What is damaged', CHOICE)}</div>
        <p class="wait">Loading the brain…</p>
        <div class="show" hidden>
          <div class="main">
            <figure><canvas class="c-brain" role="img" aria-label="The left hemisphere from outside, with the ways of a word"></canvas><figcaption class="cap"></figcaption></figure>
            <div>
              <div class="talk" tabindex="0" role="region" aria-label="The conversation"></div>
              <p class="sr" aria-live="polite"></p>
              <div class="caption said" style="margin: 0.8rem 0 0"></div>
            </div>
          </div>
          <div class="tests">
            <div><label for="w-sentence">The sentence. Change it if you like, but keep it in English.</label>
              <div class="line"><input type="text" id="w-sentence" class="sentence" maxlength="120" autocomplete="off" /><button type="button" class="other">Another one</button></div></div>
            <div class="line"><button type="button" class="b-speak primary">Let the patient tell this</button><button type="button" class="b-repeat primary">Let the patient repeat it</button></div>
            <div class="line"><select class="which" aria-label="Order or question"></select><button type="button" class="b-order primary">Give the order</button></div>
          </div>
          <div class="caption quizbox" hidden></div>
          <table><caption class="sr">What you found out</caption><tbody>
            <tr><th scope="row">Speaks freely</th><td class="r-speak"></td></tr>
            <tr><th scope="row">Repeats</th><td class="r-repeat"></td></tr>
            <tr><th scope="row">Understands</th><td class="r-order"></td></tr></tbody></table>
        </div>
        <div class="opts row">${toggle('quiz', 'Hide the damage', 'New patients: find out what is wrong')}${'speechSynthesis' in window ? toggle('voice', 'Read the patient aloud', 'With the voice of your device') : ''}</div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.$('.which').innerHTML = ORDERS.map((o, i) => `<option value="${i}">${o.text}</option>`).join('');
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('damage', (v) => {
      this.damage = v as Damage;
      this.clear();
    });
    this.on('.quiz', 'change', (e) => {
      this.quiz = (e.target as HTMLInputElement).checked;
      this.round = 0;
      this.right = 0;
      if (this.quiz) this.next();
      else this.clear();
    });
    if ('speechSynthesis' in window) this.on('.voice', 'change', (e) => (this.voice = (e.target as HTMLInputElement).checked));
    this.on('.sentence', 'input', (e) => (this.sentence = (e.target as HTMLInputElement).value));
    this.on('.other', 'click', () => {
      this.sentence = SENTENCES[(SENTENCES.indexOf(this.sentence) + 1) % SENTENCES.length];
      this.sync();
    });
    for (const t of ['speak', 'repeat', 'order'] as const) this.on(`.b-${t}`, 'click', () => this.examine(t));
    this.on('.png', 'click', () => this.savePng([this.$('.c-brain') as HTMLCanvasElement], 'Lost for words', 'language.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ damage: this.quiz ? null : this.damage, quiz: this.quiz ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const d = this.getAttribute('damage');
    if (d && d in NAME) this.damage = d as Damage;
    if (this.hasAttribute('quiz')) this.applyPreset('quiz');
    this.sync();
    void BrainPicture.load('lateral').then(
      (p) => {
        this.pic = p;
        this.$('.wait').hidden = true;
        this.$('.show').hidden = false;
        this.sync();
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = WORDS_PRESETS[name] ?? WORDS_PRESETS.start;
    this.sentence = SENTENCES[0];
    this.quiz = !!p.quiz;
    this.round = 0;
    this.right = 0;
    this.damage = p.damage ?? 'none';
    if (this.quiz) this.next();
    else this.clear();
    if (p.test) this.examine(p.test);
  }
  reset(): void {
    this.applyPreset(this.quiz ? 'quiz' : 'start');
  }
  stepOnce(): void {}
  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.voice) speechSynthesis.cancel();
  }

  /** A new patient, or new damage: nothing has been tested yet */
  private clear() {
    if (this.voice) speechSynthesis.cancel();
    this.pause();
    this.lines = [];
    this.seen = {};
    this.test = null;
    this.guess = null;
    this.t = 0;
    this.sync();
  }
  private next() {
    this.damage = ORDER_OF_PATIENTS[this.round % ORDER_OF_PATIENTS.length];
    this.sentence = SENTENCES[this.round % SENTENCES.length];
    this.clear();
  }

  private examine(test: Test) {
    if (this.voice) speechSynthesis.cancel();
    for (const l of this.lines) l.shown = l.words.length;
    this.test = test;
    const say = (who: Line['who'], text: string, rate = 0) => this.lines.push({ who, words: text.split(' '), shown: rate ? 0 : 1e9, rate });
    let heard = '';
    if (test === 'order') {
      const o = ORDERS[Number((this.$('.which') as HTMLSelectElement).value)];
      const r = obey(o, this.damage);
      say('you', o.text);
      heard = `The patient ${r.what}.`;
      say('act', heard, 6);
      this.seen.order = `${r.ok ? '✓' : '✗'} “${o.text}” The patient ${r.what}.`;
    } else {
      const s = this.sentence.trim() || SENTENCES[0];
      const a = test === 'speak' ? speak(s, this.damage) : repeat(s, this.damage);
      say('you', test === 'speak' ? `Can you tell me this in your own words? (You show pictures of: “${s}”)` : `Please repeat after me: ${s}`);
      say('patient', a.text, a.speed / 60);
      heard = a.text;
      const ok = this.damage === 'none' || (test === 'speak' && this.damage === 'bundle');
      const how = this.damage === 'none' ? 'without a problem' : a.speed > 100 ? (this.damage === 'bundle' ? 'fluent, with a few slips that the patient notices' : 'fluent, but the words are wrong') : this.damage === 'bundle' ? 'the sounds change places' : this.damage === 'both' ? 'nearly nothing' : 'slow, only the main words';
      this.seen[test] = `${ok ? '✓' : '✗'} About ${a.speed} words a minute: ${how}`;
      if (this.voice) {
        const u = new SpeechSynthesisUtterance(a.text.replace(/…/g, this.damage === 'wernicke' ? ',' : '. '));
        u.lang = 'en-GB';
        u.rate = Math.min(1.25, Math.max(0.6, a.speed / 150));
        speechSynthesis.speak(u);
      }
    }
    this.lines = this.lines.slice(-6);
    this.t = 0;
    this.carry = 0;
    this.text('.sr[aria-live]', test === 'order' ? heard : `The patient says: ${heard}`);
    if (this.reducedMotion) {
      for (const l of this.lines) l.shown = l.words.length;
      this.t = 9;
    } else this.play();
    this.sync();
  }

  protected tick(dt: number): void {
    this.t += dt;
    const l = this.lines[this.lines.length - 1];
    // The patient waits until the word has made its way through the brain
    if (l && l.shown < l.words.length && this.t > 1.1) {
      this.carry += dt * l.rate;
      if (this.carry >= 1) {
        l.shown += Math.floor(this.carry);
        this.carry %= 1;
        this.chat();
      }
    } else if (this.t > 3.2 && (!l || l.shown >= l.words.length)) this.pause();
  }

  private chat() {
    const el = this.$('.talk');
    el.innerHTML = this.lines.length
      ? this.lines
          .map((l) => {
            const text = l.words.slice(0, l.shown).join(' ').replace(/&/g, '&amp;').replace(/</g, '&lt;');
            return l.who === 'act' ? (l.shown ? `<p class="act">${text}</p>` : '') : `<p class="${l.who}"><small>${l.who === 'you' ? 'You' : 'Patient'}</small>${text || '…'}</p>`;
          })
          .join('')
      : `<p class="hint">${this.quiz ? 'A new patient. Use the three tests below, then decide.' : 'Choose the damage above, then use the three tests below.'}</p>`;
    el.scrollTop = el.scrollHeight;
  }

  private sync() {
    this.setRadio('damage', this.damage);
    this.$('.bar').hidden = this.quiz;
    this.setChecked('quiz', this.quiz);
    const s = this.$('.sentence') as HTMLInputElement;
    if (s.value !== this.sentence) s.value = this.sentence;
    for (const t of ['speak', 'repeat', 'order'] as const) this.text(`.r-${t}`, this.seen[t] ?? 'Not tested yet');
    const known = !this.quiz || this.guess !== null;
    this.text('.said', known ? `${NAME[this.damage][0]}. ${NAME[this.damage][1]}` : 'You do not know yet what is damaged. Talk with the patient.');
    this.text('.cap', known ? 'The left hemisphere from outside. The dot is a word on its way.' : 'The left hemisphere from outside. The damage is hidden.');
    this.card();
    this.chat();
    this.render();
  }

  private card() {
    const el = this.$('.quizbox');
    el.hidden = !this.quiz;
    if (!this.quiz) return;
    const tested = Object.keys(this.seen).length;
    if (this.guess === null) {
      el.innerHTML = `<strong>Patient ${this.round + 1}. What is damaged?</strong> ${tested < 3 ? `You have done ${tested} of the 3 tests.` : 'You have done all three tests.'}
        <div class="row">${CHOICE.map(([d, l]) => `<button type="button" data-d="${d}">${l}</button>`).join('')}</div>`;
      el.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
        b.addEventListener('click', () => {
          this.guess = b.dataset.d as Damage;
          if (this.guess === this.damage) this.right++;
          this.sync();
        }),
      );
    } else {
      const ok = this.guess === this.damage;
      el.innerHTML = `<strong>${ok ? 'Right!' : 'Not this time.'} ${NAME[this.damage][0]}.</strong> ${WHY[this.damage]} You have ${this.right} of ${this.round + 1} right.
        <div class="row"><button type="button" class="primary">Next patient</button></div>`;
      el.querySelector('button')!.addEventListener('click', () => {
        this.round++;
        this.next();
      });
    }
  }

  protected render(): void {
    const p = this.pic;
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    if (!p || this.$('.show').hidden || !cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body', accent: '--accent', bad: '--bad' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const known = !this.quiz || this.guess !== null;
    const d = known ? this.damage : 'none';
    const [B, W] = [codeOf('broca'), codeOf('wernicke')];
    p.paint(PLAIN, (c) => (c === B ? (hurts(d, 'broca') ? '#54505a' : '#f2a65e') : c === W ? (hurts(d, 'wernicke') ? '#54505a' : '#77b7ee') : null), d);
    const wide = Math.min(w * 0.9, (h * 0.84) * p.aspect);
    const [x0, y0] = [(w - wide) / 2, h * 0.115];
    p.draw(ctx, x0, y0, wide);
    const high = wide / p.aspect;
    const at = (u: number, v: number): [number, number] => [x0 + u * wide, y0 + v * high];
    const b = p.centre('broca') ?? [0.27, 0.5];
    const a = p.centre('wernicke') ?? [0.63, 0.52];
    const N: Record<Node, [number, number]> = {
      broca: at(b[0], b[1]),
      wernicke: at(a[0], a[1]),
      bundle: at((a[0] + b[0]) / 2 + 0.05, Math.min(a[1], b[1]) - 0.2),
      meaning: at(0.47, -0.055),
      ear: at(0.47, 0.98),
      mouth: at(0.05, 0.93),
    };
    const size = Math.max(11, Math.min(14.5, w / 38));
    /** The way from one node to the next as a curve */
    const curve = (from: Node, to: Node): [number, number][] => {
      const [p0, p2] = [N[from], N[to]];
      const mid: [number, number] = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2];
      const key = `${from}-${to}`;
      const c: [number, number] = key === 'wernicke-bundle' ? [N.wernicke[0] + wide * 0.02, N.bundle[1] - high * 0.02] : key === 'bundle-broca' ? [N.broca[0] + wide * 0.03, N.bundle[1] - high * 0.01] : key === 'wernicke-meaning' ? [mid[0] + wide * 0.24, mid[1] - high * 0.02] : key === 'meaning-broca' ? [mid[0] - wide * 0.15, mid[1]] : mid;
      return Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        return [0, 1].map((k) => (1 - t) ** 2 * p0[k] + 2 * t * (1 - t) * c[k] + t * t * p2[k]) as [number, number];
      });
    };
    const lay = (pts: [number, number][], color: string, width: number, dash: number[] = []) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.setLineDash([]);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ways: [Node, Node][] = [['ear', 'wernicke'], ['wernicke', 'bundle'], ['bundle', 'broca'], ['broca', 'mouth'], ['wernicke', 'meaning'], ['meaning', 'broca']];
    const active = this.test ? PATH[this.test] : null;
    const inUse = (f: Node, t: Node) => !!active && active.some((n, i) => n === f && active[i + 1] === t);
    for (const [f, t] of ways) {
      const pts = curve(f, t);
      const cut = hurts(d, 'bundle') && (f === 'bundle' || t === 'bundle');
      const lit = inUse(f, t);
      lay(pts, 'rgba(16,20,34,0.85)', lit ? 9 : 7);
      lay(pts, cut ? '#8a8593' : lit ? '#ffd166' : '#ffffff', lit ? 5 : 3, cut ? [5, 8] : []);
    }
    // Names
    const tag = (n: Node, text: string, dx: number, dy: number, fill: string, ink: string) => {
      ctx.font = `600 ${size}px ${pal.font}`;
      const tw = ctx.measureText(text).width + size * 1.1;
      const x = Math.min(w - tw / 2 - 3, Math.max(tw / 2 + 3, N[n][0] + dx));
      const y = Math.min(h - size * 0.9 - 2, Math.max(size * 0.95, N[n][1] + dy));
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, y - size * 0.82, tw, size * 1.64, size * 0.6);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5);
    };
    const dark = '#1b2233';
    tag('meaning', 'what you want to say', 0, 0, '#e9e2ff', dark);
    tag('ear', 'ear', 0, size * 0.2, '#e8ecf4', dark);
    tag('mouth', 'mouth', 0, 0, '#e8ecf4', dark);
    tag('broca', 'Broca’s area', -wide * 0.03, size * 2.1, hurts(d, 'broca') ? '#54505a' : '#f2a65e', hurts(d, 'broca') ? '#ffffff' : dark);
    tag('wernicke', 'Wernicke’s area', wide * 0.09, size * 2.2, hurts(d, 'wernicke') ? '#54505a' : '#77b7ee', hurts(d, 'wernicke') ? '#ffffff' : dark);
    tag('bundle', 'arcuate fasciculus', wide * 0.01, -size * 0.1, hurts(d, 'bundle') ? '#54505a' : '#ffffff', hurts(d, 'bundle') ? '#ffffff' : dark);
    // Damage
    for (const n of ['broca', 'wernicke', 'bundle'] as const) {
      if (!hurts(d, n)) continue;
      const [x, y] = n === 'bundle' ? curve('bundle', 'broca')[13] : N[n];
      const r = size * 0.75;
      for (const [c, lw] of [[dark, 7], ['#ff7b72', 3.6]] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(x - r, y - r);
        ctx.lineTo(x + r, y + r);
        ctx.moveTo(x + r, y - r);
        ctx.lineTo(x - r, y + r);
        ctx.stroke();
      }
    }
    // The word on its way
    if (active && known && this.t < 3) {
      const pts = active.slice(1).flatMap((n, i) => curve(active[i], n));
      const stop = active.findIndex((n) => hurts(d, n));
      const k = Math.min(1, this.t / 1.6);
      const last = pts.length - 1;
      const [x, y] = pts[Math.round(k * last)];
      const spoiled = stop >= 0 && k * last >= Math.max(0, stop) * 25 - 1;
      ctx.fillStyle = withAlpha(spoiled ? '#ff7b72' : '#ffd166', 0.35);
      ctx.beginPath();
      ctx.arc(x, y, size * 1.25, 0, 7);
      ctx.fill();
      ctx.fillStyle = spoiled ? '#ff7b72' : '#ffd166';
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (spoiled) for (let i = 0; i < 14; i++) ctx.lineTo(x + Math.cos((i * Math.PI) / 7) * size * (i % 2 ? 0.45 : 0.95), y + Math.sin((i * Math.PI) / 7) * size * (i % 2 ? 0.45 : 0.95));
      else ctx.arc(x, y, size * 0.6, 0, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

const WHY: Record<Damage, string> = {
  none: 'Speaking, repeating and understanding all worked, so the network is whole.',
  broca: 'The speech was slow and the small words were gone, but easy orders were followed.',
  wernicke: 'The speech was fluent but empty, and the orders were not understood.',
  bundle: 'Speech and understanding were nearly fine. Only repeating fell apart.',
  both: 'Nothing worked: no speech, no repeating, no understanding.',
};

if (!customElements.get('nc-lost-for-words')) customElements.define('nc-lost-for-words', LostForWordsElement);
