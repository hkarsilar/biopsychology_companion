import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { Game, HOLD, Player, RULES, TRAYS, TRIALS, type Cup, type Rule } from './model';

/**
 * <nc-the-rule-has-changed>: put each cup on a tray; the rule is secret and changes without a word.
 *
 * Attributes: preset (start | healthy | frontal), lab-href.
 */
type Who = 'you' | 'healthy' | 'frontal';
export const RULE_PRESETS: Record<string, Who> = { start: 'you', healthy: 'healthy', frontal: 'frontal' };
const COLORS: [string, string][] = [['#e69f00', 'orange'], ['#56b4e9', 'blue'], ['#2fb58a', 'green'], ['#e387b8', 'pink']];
const PATTERNS = ['plain', 'striped', 'dotted', 'checked'];
const NAME: Record<Rule, string> = { colour: 'Colour', pattern: 'Pattern', number: 'Biscuits' };
const INK = '#20242e';

/** A cup on a saucer with biscuits, as a picture */
let uid = 0;
export function cupSvg(q: Cup): string {
  const id = `cup-${++uid}`;
  const body = 'M24 16 H76 C76 40 68 56 50 56 C32 56 24 40 24 16 Z';
  const art = [
    '',
    [30, 40, 50, 60, 70].map((x) => `<path d="M${x} 12 V60" stroke="${INK}" stroke-width="3.6"/>`).join(''),
    [[34, 25], [50, 25], [66, 25], [42, 36], [58, 36], [50, 47]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.7" fill="${INK}"/>`).join(''),
    [0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1, 2, 3, 4].map((j) => ((i + j) % 2 ? '' : `<rect x="${23 + i * 9}" y="${16 + j * 9}" width="9" height="9" fill="${INK}"/>`))).join(''),
  ][q.pattern];
  const n = q.number + 1;
  const biscuits = Array.from({ length: n }, (_, i) => {
    const x = 50 + (i - (n - 1) / 2) * 21;
    return `<circle cx="${x}" cy="85" r="8.6" fill="#c98f4e" stroke="${INK}" stroke-width="1.6"/><circle cx="${x - 3}" cy="83" r="1.3" fill="${INK}"/><circle cx="${x + 3}" cy="87" r="1.3" fill="${INK}"/>`;
  }).join('');
  return `<svg viewBox="0 0 100 98" aria-hidden="true"><defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs><path d="M75 22 C92 20 90 42 71 42" fill="none" stroke="${INK}" stroke-width="8"/><path d="M75 22 C92 20 90 42 71 42" fill="none" stroke="${COLORS[q.colour][0]}" stroke-width="4.6"/><path d="${body}" fill="${COLORS[q.colour][0]}"/><g clip-path="url(#${id})">${art}</g><path d="${body}" fill="none" stroke="${INK}" stroke-width="2.4"/><path d="M18 60 H82 C76 67 24 67 18 60 Z" fill="#f4efe2" stroke="${INK}" stroke-width="2"/>${biscuits}</svg>`;
}
const say = (q: Cup) => `${COLORS[q.colour][1]}, ${PATTERNS[q.pattern]}, ${q.number + 1} biscuit${q.number ? 's' : ''}`;

export class TheRuleHasChangedElement extends SimElement {
  private who: Who = 'you';
  private game = new Game(Math.random);
  private robot: Player | null = null;
  private wait = 0;
  private fast = 1;
  private seed = 3;
  private best: Partial<Record<Who, [number, number, number]>> = {};

  protected build(): void {
    this.html(`
      <style>
        .table { display: grid; grid-template-columns: 9rem 1fr; gap: 1rem; align-items: center; background: var(--bg); border: 1px solid var(--border); border-radius: 12px; padding: 0.8rem; margin: 0.8rem 0; } .mine { text-align: center; } .mine svg { width: 7.6rem; height: auto; } .mine p, .trays p { margin: 0 0 0.3rem; font-size: 0.86em; color: var(--text-muted); } .trays > div { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; }
        .trays button { padding: 0.4rem 0.2rem; background: var(--surface); flex-direction: column; gap: 0; border-radius: 12px; } .trays svg { width: 100%; max-width: 6.2rem; height: auto; } .trays button.used { outline: 3px solid var(--accent); }
        svg { background: #f8f5ec; border-radius: 10px; padding: 4px; box-sizing: border-box; }
        .verdict { min-height: 2.1em; font-family: var(--font-display); font-size: 1.25em; font-weight: 700; margin: 0; } .verdict.yes { color: var(--good, #3ecf8e); } .verdict.no { color: var(--bad, #ff6b6b); }
        .c-line { height: 132px; border-radius: 12px; } .two { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 0.9rem; margin-top: 0.7rem; } .say { min-height: 6.5em; margin: 0; } table { width: 100%; border-collapse: collapse; font-size: 0.88em; } th, td { text-align: left; padding: 0.3rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 400; } thead th { color: var(--text-muted); } td { text-align: right; } thead th + th { text-align: right; }
        @container (max-width: 620px) { .table { grid-template-columns: 1fr; } .mine svg { width: 6.4rem; } .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The rule has changed', `${TRIALS} cups, four trays. You only hear “yes” or “no”.`, '<div class="transport"><button class="go primary" type="button">Go on</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('who', 'Who plays?', [['you', 'You'], ['healthy', 'A healthy person'], ['frontal', 'A person with a damaged frontal lobe']])}
        <div class="table">
          <div class="mine"><p>This cup</p><div class="cup"></div></div>
          <div class="trays"><p>Which tray does it belong to?</p><div>${TRAYS.map((q, i) => `<button type="button" data-t="${i}" aria-label="Tray ${i + 1}: ${say(q)}">${cupSvg(q)}</button>`).join('')}</div></div>
        </div>
        <p class="verdict" aria-live="polite"></p>
        <canvas class="c-line" role="img"></canvas>
        <div class="two"><div class="caption say"></div>
        <table><thead><tr><th scope="col">Who</th><th scope="col">Right</th><th scope="col">Rules found</th><th scope="col">Stuck</th></tr></thead><tbody></tbody></table></div>
        ${footer([['1 2 3 4', 'tray'], ['R', 'start again']])}
      </div>`);
    const keys: Record<string, () => void> = {};
    TRAYS.forEach((_, i) => (keys[String(i + 1)] = () => this.mineTo(i)));
    this.wireTransport(keys);
    this.root.querySelectorAll<HTMLButtonElement>('.trays button').forEach((b) => b.addEventListener('click', () => this.mineTo(Number(b.dataset.t))));
    this.onRadio('who', (v) => this.begin(v as Who));
    this.on('.go', 'click', () => {
      if (this.game.over) return this.begin(this.who);
      if (this.playing) {
        // A second press: do not wait for the rest
        this.pause();
        while (!this.game.over) this.robotTurn();
        this.sync();
      } else this.play();
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-line') as HTMLCanvasElement], 'The rule has changed', 'the-rule-has-changed.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(RULE_PRESETS).find((k) => RULE_PRESETS[k] === this.who)! }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.begin(RULE_PRESETS[name] ?? 'you');
  }
  reset(): void {
    this.begin(this.who);
  }
  stepOnce(): void {
    if (this.robot && !this.game.over) this.robotTurn();
    this.sync();
  }
  private begin(who: Who) {
    this.pause();
    this.who = who;
    this.seed += 7;
    const r = rng(this.seed * 7919);
    this.game = new Game(r);
    this.robot = who === 'you' ? null : new Player(r, HOLD[who]);
    this.wait = 0;
    this.fast = 1;
    this.setRadio('who', who);
    this.sync();
  }
  private mineTo(i: number) {
    if (this.who !== 'you' || this.game.over) return;
    this.game.put(i);
    this.sync();
  }
  private robotTurn() {
    const g = this.game;
    this.robot!.hear(g.put(this.robot!.choose(g.cup)).right);
  }
  protected tick(dt: number): void {
    if (!this.robot || this.game.over) {
      this.pause();
      return this.sync();
    }
    this.wait += dt;
    if (this.wait < 0.55 / this.fast) return;
    this.wait = 0;
    this.fast = Math.min(6, this.fast * 1.06);
    this.robotTurn();
    if (this.game.over) this.pause();
    this.sync();
  }

  private words(): string {
    const g = this.game;
    const n = g.turns.length;
    if (this.who === 'you') {
      if (!n) return '<strong>Put the cup on one of the four trays.</strong> There is a rule, but nobody tells you what it is. You only hear “yes” or “no”. And from time to time, without a word, the rule changes.';
      if (g.over) return `<strong>Done. You found ${g.changes} rules, and ${g.stuck} times you stayed with an old one.</strong> The line above now shows the secret rule. Next: let the other two people play.`;
      if (n < 6) return 'What could the rule be? A cup and a tray can have the same colour, the same pattern, or the same number of biscuits.';
      return g.turns.at(-1)!.right ? 'Go on in the same way, as long as you hear “yes”.' : 'A “no” can mean two things: a wrong guess, or a rule that has changed. Try something else.';
    }
    if (!n) return this.who === 'healthy' ? '<strong>A typical healthy adult.</strong> Press “Go on” and look at the line: how many cups does it take until the player lets go of the old rule?' : '<strong>A person whose frontal lobes are damaged, with a normal IQ.</strong> The first rule is no problem. But what happens after it changes?';
    if (this.who === 'healthy') return g.over ? `<strong>${g.changes} rules found.</strong> After each change there are one or two mistakes, and then the player tries something new. This is called set shifting.` : 'After a “no” or two, this player tries another rule.';
    if (g.stuck >= 2) return `<strong>“It is not the ${NAME[g.old ?? 'colour'].toLowerCase()} any more”, says the patient, and puts the cup there again.</strong> This is perseveration: an action goes on although it is known to be wrong.${g.over ? ` ${g.stuck} times here.` : ''}`;
    return g.over ? `<strong>${g.stuck} times stuck, ${g.changes} rules found.</strong> Start again: every run is a little different.` : 'The first rule goes well.';
  }
  private sync() {
    const g = this.game;
    const last = g.turns.at(-1);
    if (g.over) this.best[this.who] = [g.turns.filter((t) => t.right).length, g.changes, g.stuck];
    this.$('.cup').innerHTML = g.over ? '' : cupSvg(g.cup);
    const mine = this.$('.mine') as HTMLElement;
    mine.setAttribute('aria-label', g.over ? 'No cups left' : say(g.cup));
    mine.setAttribute('role', 'img');
    this.root.querySelectorAll<HTMLButtonElement>('.trays button').forEach((b, i) => {
      b.disabled = this.who !== 'you' || g.over;
      b.classList.toggle('used', this.who !== 'you' && last?.tray === i);
    });
    const v = this.$('.verdict');
    v.className = `verdict ${last ? (last.right ? 'yes' : 'no') : ''}`;
    v.textContent = last ? `${last.right ? '✓ Yes' : '✗ No'}${g.over ? ', and that was the last cup.' : `. Cup ${g.turns.length + 1} of ${TRIALS}${this.who === 'you' ? `: ${say(g.cup)}` : ''}`}` : this.who === 'you' ? `Cup 1 of ${TRIALS}: ${say(g.cup)}` : '';
    const go = this.$('.go') as HTMLButtonElement;
    go.style.display = this.who === 'you' && !g.over ? 'none' : '';
    go.textContent = g.over ? 'Play again' : this.playing ? 'To the end' : g.turns.length ? 'Go on' : 'Let them play';
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const rows = (['you', 'healthy', 'frontal'] as Who[]).map((w) => `<tr><th scope="row">${{ you: 'You', healthy: 'Healthy', frontal: 'Frontal damage' }[w]}</th>${[0, 1, 2].map((i) => `<td>${this.best[w]?.[i] ?? ''}</td>`).join('')}</tr>`).join('');
    if (this.$('tbody').innerHTML !== rows) this.$('tbody').innerHTML = rows;
    this.$('.c-line').setAttribute('aria-label', `${g.turns.length} of ${TRIALS} cups sorted. ${g.turns.filter((t) => t.right).length} right, ${g.changes} rules found, ${g.stuck} times stuck to an old rule.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-line') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const g = this.game;
    const left = 74;
    const step = (w - left - 12) / TRIALS;
    const row = (h - 34) / 3;
    c.font = '13px system-ui, sans-serif';
    c.textBaseline = 'middle';
    RULES.forEach((q, i) => {
      const y = 10 + i * row;
      c.fillStyle = withAlpha(pal.muted, 0.1);
      roundRect(c, left, y + 2, w - left - 12, row - 4, 5);
      c.fill();
      c.fillStyle = pal.text;
      c.textAlign = 'left';
      c.fillText(NAME[q], 10, y + row / 2);
    });
    const open = this.who !== 'you' || g.over;
    g.turns.forEach((t, i) => {
      const x = left + i * step;
      if (open) {
        c.fillStyle = withAlpha(pal.accent, 0.3);
        c.fillRect(x, 12 + RULES.indexOf(t.rule) * row, step + 0.5, row - 4);
      }
      const cx = x + step / 2;
      if (t.used === null) {
        c.fillStyle = pal.muted;
        c.fillText('?', cx - 3, h - 14);
        return;
      }
      const cy = 10 + (RULES.indexOf(t.used) + 0.5) * row;
      const r = Math.min(6.5, step * 0.42);
      c.lineWidth = 2;
      if (t.right) {
        c.fillStyle = '#2fb58a';
        c.beginPath();
        c.arc(cx, cy, r, 0, 7);
        c.fill();
      } else {
        c.strokeStyle = t.stuck ? '#e0463c' : pal.text;
        c.lineWidth = t.stuck ? 3 : 1.8;
        c.beginPath();
        c.moveTo(cx - r * 0.8, cy - r * 0.8);
        c.lineTo(cx + r * 0.8, cy + r * 0.8);
        c.moveTo(cx + r * 0.8, cy - r * 0.8);
        c.lineTo(cx - r * 0.8, cy + r * 0.8);
        c.stroke();
      }
    });
    c.fillStyle = pal.muted;
    c.textAlign = 'left';
    c.fillText(w > 520 ? `Which rule was used, cup by cup. ● yes, ✗ no${open ? '. Violet: the secret rule. Red: stuck' : ''}` : `● yes, ✗ no${open ? ', red: stuck' : ''}`, 10, h - 11);
  }
}

if (!customElements.get('nc-the-rule-has-changed')) customElements.define('nc-the-rule-has-changed', TheRuleHasChangedElement);
