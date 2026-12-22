import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { balance, CARDS, crowd, Dealer, DECKS, HEALTHY, PATIENT, shuffle, START_MONEY, type Card, type Course, type Deck, type Player } from './model';

/**
 * <nc-four-decks>: a card game with two good and two bad decks. Play it, then build a player.
 *
 * Attributes: preset (start | healthy | patient | forgetful), lab-href.
 */
export const DECK_PRESETS: Record<string, Player | null> = { start: null, healthy: HEALTHY, patient: PATIENT, forgetful: { hurt: 1, memory: 3 } };
const LOOK = ['#3d7fc1', '#b5487d', '#c77d0a', '#3a8f6a'];
const HUNCH = [['none', 'I have no idea'], ['hunch', 'I have a feeling'], ['know', 'I know it']] as const;
const [GOOD, BAD] = ['#2fb58a', '#e2654d'];

export class FourDecksElement extends SimElement {
  private mode: 'play' | 'build' = 'play';
  private seed = 5;
  private r = rng(5);
  private dealer = new Dealer(this.r);
  private order: Deck[] = [0, 1, 2, 3];
  private picks: { place: number; card: Card }[] = [];
  private money = START_MONEY;
  private said: string[] = [];
  private player: Player = { ...HEALTHY };
  private own: Course | null = null;
  private groups: { healthy: Course; patient: Course } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .top { margin-bottom: 0.8rem; } .table { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.7rem; } .deck { flex-direction: column; min-height: 9.2rem; border-radius: 12px; color: #fff; background: repeating-linear-gradient(45deg, var(--c), var(--c) 9px, color-mix(in srgb, var(--c) 82%, #000) 9px, color-mix(in srgb, var(--c) 82%, #000) 18px); border: 3px solid #fff; box-shadow: 0 0 0 1px var(--border-strong), 0 4px 0 color-mix(in srgb, var(--c) 55%, #000), 0 8px 0 color-mix(in srgb, var(--c) 45%, #000); padding: 0.4rem; gap: 0.3rem; } .deck:hover { border-color: #ffd166; } .deck:disabled { opacity: 1; } .deck b { font-size: 1.05em; background: rgba(0,0,0,0.62); border-radius: 999px; padding: 0.05rem 0.7rem; } .deck span { background: #fff; color: #17202e; border-radius: 8px; min-height: 3.6em; width: 100%; max-width: 6.5rem; display: grid; place-content: center; line-height: 1.3; font-variant-numeric: tabular-nums; } .deck .up { color: #0b6b48; } .deck .down { color: #a5241a; } .deck small { background: rgba(0,0,0,0.62); border-radius: 6px; padding: 0.1rem 0.4rem; font-weight: 500; white-space: normal; line-height: 1.2; }
        .purse { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.3rem 1.5rem; margin: 1.3rem 0 0.4rem; } .purse b { font-variant-numeric: tabular-nums; font-size: 1.2em; } .hunch { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.4rem 0; padding: 0.6rem 0.8rem; border-radius: 10px; background: var(--accent-soft); } .hunch[hidden] { display: none; } .hunch p { margin: 0; flex: 1 1 100%; } .c-chart { height: 230px; border: 0; background: none; border-radius: 0; margin-top: 0.6rem; } .two { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .say { margin: 0.7rem 0 0; min-height: 6.5em; } .say p { margin: 0 0 0.45rem; } .build .slider:first-child { margin-top: 0; } .kinds { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.8rem; }
        @container (max-width: 640px) { .two { grid-template-columns: minmax(0, 1fr); gap: 0; } .table { gap: 0.4rem; } .deck { min-height: 8.6rem; padding: 0.3rem 0.2rem; font-size: 0.92em; } .deck b { padding: 0.05rem 0.45rem; } .say { min-height: 8em; } }
      </style>
      <div class="sim" part="sim">
        ${head('Four decks', 'Every card pays you something. Some also take something away', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="top">${seg('mode', 'What do you want to do?', [['play', 'Play 60 cards'], ['build', 'Build a player']])}</div>
        <div class="game"><div class="table">${[0, 1, 2, 3].map((i) => `<button type="button" class="deck" data-p="${i}" style="--c:${LOOK[i]}"></button>`).join('')}</div>
        <div class="purse"><span>Your money: <b class="money"></b></span><span class="count"></span></div>
        <div class="hunch" hidden><p>Quick question: do you know which decks are good and which are bad?</p>${HUNCH.map(([k, n]) => `<button type="button" data-h="${k}">${n}</button>`).join('')}</div></div>
        <canvas class="c-chart" role="img"></canvas>
        <div class="two"><div class="caption say" aria-live="polite"></div>
        <div class="build" hidden>${slider('hurt', 'How much does a loss hurt?', 0, 150, 5)}${slider('memory', 'After how many cards is half of it forgotten?', 1, 100, 1)}<div class="kinds"><button type="button" class="as-h">A healthy player</button><button type="button" class="as-p">A player with a damaged vmPFC</button></div></div></div>
        ${footer([['1 to 4', 'take a card'], ['R', 'start again']])}
      </div>`);
    const keys: Record<string, () => void> = {};
    for (const i of [0, 1, 2, 3]) keys[String(i + 1)] = () => this.take(i);
    this.wireTransport(keys);
    this.onRadio('mode', (v) => {
      this.mode = v as 'play' | 'build';
      this.sync();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.deck').forEach((b) => b.addEventListener('click', () => this.take(Number(b.dataset.p))));
    this.root.querySelectorAll<HTMLButtonElement>('.hunch button').forEach((b) =>
      b.addEventListener('click', () => {
        this.said.push(b.dataset.h!);
        this.sync();
        this.root.querySelector<HTMLElement>('.deck:not(:disabled)')?.focus();
      }),
    );
    this.onRange('hurt', (v) => this.make({ ...this.player, hurt: v / 100 }));
    this.onRange('memory', (v) => this.make({ ...this.player, memory: v }));
    this.on('.as-h', 'click', () => this.make({ ...HEALTHY }));
    this.on('.as-p', 'click', () => this.make({ ...PATIENT }));
    this.on('.png', 'click', () => this.savePng([this.$('.c-chart') as HTMLCanvasElement], 'Four decks', 'four-decks.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'play' ? 'start' : this.player.hurt < 0.5 ? 'patient' : this.player.memory < 12 ? 'forgetful' : 'healthy' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = DECK_PRESETS[name];
    this.mode = p ? 'build' : 'play';
    if (p) this.make({ ...p });
    else this.begin();
  }
  reset(): void {
    if (this.mode === 'play') this.begin();
    else this.make({ ...HEALTHY });
  }
  stepOnce(): void {}
  protected tick(): void {
    this.pause();
  }
  private begin() {
    this.seed += 11;
    this.r = rng(this.seed * 6151);
    this.dealer = new Dealer(this.r);
    this.order = shuffle(this.r);
    this.picks = [];
    this.said = [];
    this.money = START_MONEY;
    this.sync();
  }
  private make(p: Player) {
    this.player = p;
    this.own = crowd(p, rng(77), 160);
    this.sync();
  }
  /** After 20, 40 and 60 cards, the player is asked */
  private get asking(): boolean {
    return this.picks.length > 0 && this.picks.length % 20 === 0 && this.said.length < this.picks.length / 20;
  }
  private get over(): boolean {
    return this.picks.length >= CARDS && !this.asking;
  }
  private take(place: number) {
    if (this.mode !== 'play' || this.picks.length >= CARDS || this.asking) return;
    const card = this.dealer.take(this.order[place]);
    this.picks.push({ place, card });
    this.money += card.win - card.loss;
    this.sync();
    if (this.asking) this.root.querySelector<HTMLElement>('.hunch button')?.focus();
  }
  private mine(): number[] {
    const out: number[] = [];
    for (let b = 0; (b + 1) * 10 <= this.picks.length; b++) out.push(this.picks.slice(b * 10, b * 10 + 10).filter((p) => DECKS[this.order[p.place]].good).length / 10);
    return out;
  }

  private playWords(): string {
    const n = this.picks.length;
    if (!n) return '<p><strong>Take a card from any deck.</strong> You begin with 100 coins, and you want to have as many as possible after 60 cards. You may change the deck at any time. The decks are not equal.</p>';
    if (this.over) {
      const g = this.mine();
      const late = (g[4] + g[5]) / 2;
      const share = Math.round(((g[0] + g[1]) / 2) * 100);
      const first = this.said.indexOf('know');
      const before = this.said[0] !== 'know' && (g[2] + g[3]) / 2 >= 0.6;
      const body = late >= 0.65 ? 'At the end, you mostly took the good decks.' : late <= 0.35 ? 'Until the end, you mostly took the bad decks. You are in good company: about one healthy person in five does this.' : 'You went back and forth between good and bad until the end.';
      const know = before && first !== 1 ? ` And look: your hand was already going to the better decks while you still said ${this.said[1] === 'none' ? '“I have no idea”' : '“I have a feeling”'}.` : '';
      return `<p><strong>${this.money} coins.</strong> ${body}${know}</p><p>In the first 20 cards, ${share}% were from good decks. The labels on the decks now show what ten cards bring. Compare your line with the other two.</p>`;
    }
    if (this.asking) return '<p>Answer the question, then go on.</p>';
    const { card } = this.picks[n - 1];
    return `<p>${card.loss ? `You win ${card.win}, and you lose <strong>${card.loss}</strong>.` : `You win <strong>${card.win}</strong>.`}</p>`;
  }
  private buildWords(): string {
    const o = this.own!;
    const p = this.player;
    const end = (o.good[8] + o.good[9]) / 2;
    const res = `After 100 cards, this player has ${o.money >= 0 ? 'won' : 'lost'} ${Math.abs(Math.round(o.money))} coins on average.`;
    if (p.hurt < 0.4) return `<p><strong>A loss does not hurt this player.</strong> So what counts is only that two of the decks pay double. ${res}</p><p>This is what people with damage to the vmPFC do. Many of them can say which decks are bad, and still take the next card from there.</p>`;
    if (p.memory < 12) return `<p><strong>It hurts, and it is forgotten.</strong> After a few cards, the bad deck looks as good as before. ${res} So a warning also needs a memory.</p>`;
    if (end > 0.65) return `<p><strong>This player learns.</strong> Look at the lower picture: the warning comes <em>before</em> the hand reaches a bad deck. ${res}</p>`;
    return `<p>Something in between. ${res} Which of the two sliders matters more?</p>`;
  }
  private sync() {
    const play = this.mode === 'play';
    this.setRadio('mode', this.mode);
    (this.$('.game') as HTMLElement).hidden = !play;
    (this.$('.build') as HTMLElement).hidden = play;
    (this.$('.two') as HTMLElement).style.gridTemplateColumns = play ? 'minmax(0, 1fr)' : '';
    if (!play && !this.own) this.own = crowd(this.player, rng(77), 160);
    const over = this.over;
    if (play) {
      const last = this.picks[this.picks.length - 1];
      this.root.querySelectorAll<HTMLButtonElement>('.deck').forEach((b, i) => {
        const mine = [...this.picks].reverse().find((p) => p.place === i);
        const top = mine ? `<span${last?.place === i ? ' style="outline: 3px solid #ffd166"' : ''}><i class="up" style="font-style:normal">+${mine.card.win}</i>${mine.card.loss ? `<i class="down" style="font-style:normal">−${mine.card.loss}</i>` : ''}</span>` : '<span>?</span>';
        const v = balance(this.order[i]);
        const s = `<b>Deck ${i + 1}</b>${top}${over ? `<small>10 cards: ${v > 0 ? '+' : '−'}${Math.abs(v)}</small>` : ''}`;
        if (b.innerHTML !== s) b.innerHTML = s;
        b.disabled = this.picks.length >= CARDS || this.asking;
      });
      this.text('.money', `${this.money} coins`);
      this.text('.count', `${this.picks.length} of ${CARDS} cards`);
      (this.$('.hunch') as HTMLElement).hidden = !this.asking;
    }
    this.setRange('hurt', Math.round(this.player.hurt * 100), `${Math.round(this.player.hurt * 100)}%`);
    this.setRange('memory', this.player.memory, `${this.player.memory}`);
    const el = this.$('.say');
    const s = play ? this.playWords() : this.buildWords();
    if (el.innerHTML !== s) el.innerHTML = s;
    const list = (v: number[]) => v.map((q) => Math.round(q * 100)).join(', ');
    this.$('.c-chart').setAttribute('aria-label', play ? (over ? `Your cards from good decks, in percent, for every ten cards: ${list(this.mine())}.` : `Your money after ${this.picks.length} cards: ${this.money} coins.`) : `Cards from good decks, in percent, for every ten cards: ${list(this.own!.good)}. Warning before a bad deck: ${list(this.own!.warning)}.`);
    (this.$('.c-chart') as HTMLElement).style.height = play ? '' : '330px';
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', accent: '--accent', surface: '--surface' });
    c.clearRect(0, 0, w, h);
    const play = this.mode === 'play';
    const show = !play || this.over;
    if (show) this.groups ??= { healthy: crowd(HEALTHY, rng(1), 300), patient: crowd(PATIENT, rng(2), 300) };
    if (!show) {
      // While the game runs, the picture must not give away which decks are good
      this.purse(c, w, h, pal);
      return;
    }
    const L = 38;
    const X = (b: number) => L + ((b + 0.5) / 10) * (w - L - 8);
    const plot = (top: number, bottom: number, name: string, lines: { v: number[]; colour: string; dash?: number[]; wide?: number; label?: string }[], ticks: [number, string][]) => {
      const Y = (v: number) => bottom - v * (bottom - top - 22);
      c.font = '600 13px system-ui, sans-serif';
      c.fillStyle = pal.text;
      c.textAlign = 'left';
      c.fillText(name, L, top + 12);
      c.font = '12px system-ui, sans-serif';
      for (const [v, t] of ticks) {
        c.strokeStyle = pal.border;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(L, Y(v));
        c.lineTo(w - 8, Y(v));
        c.stroke();
        c.fillStyle = pal.muted;
        c.textAlign = 'right';
        c.fillText(t, L - 6, Y(v) + 4);
      }
      for (const q of lines) {
        c.strokeStyle = q.colour;
        c.fillStyle = q.colour;
        c.lineWidth = q.wide ?? 2;
        c.setLineDash(q.dash ?? []);
        c.beginPath();
        q.v.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
        c.stroke();
        c.setLineDash([]);
        if (!q.dash)
          q.v.forEach((v, i) => {
            c.beginPath();
            c.arc(X(i), Y(v), 4.5, 0, 7);
            c.fill();
          });
      }
      // Names at the end of the dashed lines, with a border so that they stay readable
      c.textAlign = 'right';
      c.lineJoin = 'round';
      for (const q of lines) {
        if (!q.label) continue;
        const y = Y(q.v[q.v.length - 1]) + (q.colour === BAD ? 17 : -9);
        c.strokeStyle = pal.surface;
        c.lineWidth = 5;
        c.strokeText(q.label, w - 10, y);
        c.fillStyle = pal.text;
        c.fillText(q.label, w - 10, y);
      }
    };
    const g = this.groups;
    const pct: [number, string][] = [[0, '0'], [0.5, '50'], [1, '100']];
    const crowds = (k: 'good' | 'warning') => (show && g ? [{ v: g.healthy[k], colour: GOOD, dash: [6, 5], label: 'healthy players' }, { v: g.patient[k], colour: BAD, dash: [6, 5], label: 'damaged vmPFC' }] : []);
    const mid = play ? h - 22 : (h - 22) * 0.56;
    plot(0, mid, 'Cards from the good decks, %', [...crowds('good'), { v: play ? this.mine() : this.own!.good, colour: pal.accent, wide: 3 }], pct);
    if (!play) plot(mid + 14, h - 22, 'The warning of the body before a bad deck', [...crowds('warning').map((q) => ({ ...q, label: undefined })), { v: this.own!.warning, colour: pal.accent, wide: 3 }], [[0, 'none'], [1, 'a lot']]);
    c.textAlign = 'center';
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    for (let b = 1; b < 10; b += 2) c.fillText(b === 9 ? (w < 460 ? '100' : '100 cards') : `${(b + 1) * 10}`, X(b) + (w - L - 8) / 20 - (b === 9 ? (w < 460 ? 12 : 26) : 0), h - 5);
    c.textAlign = 'left';
  }
  /** The money, card by card */
  private purse(c: CanvasRenderingContext2D, w: number, h: number, pal: { muted: string; text: string; border: string; accent: string }) {
    const line = [START_MONEY];
    for (const p of this.picks) line.push(line[line.length - 1] + p.card.win - p.card.loss);
    const lo = Math.min(0, ...line);
    const hi = Math.max(200, ...line);
    const Y = (v: number) => h - 22 - ((v - lo) / (hi - lo)) * (h - 46);
    const X = (i: number) => 38 + (i / CARDS) * (w - 46);
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('Your money, card by card', 38, 12);
    c.font = '12px system-ui, sans-serif';
    for (const v of [0, 100, 200]) {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(38, Y(v));
      c.lineTo(w - 8, Y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(String(v), 32, Y(v) + 4);
    }
    c.textAlign = 'center';
    for (const i of [20, 40, 60]) c.fillText(i === 60 ? '60 cards' : String(i), X(i) - (i === 60 ? 24 : 0), h - 5);
    c.textAlign = 'left';
    c.strokeStyle = pal.accent;
    c.lineWidth = 2.5;
    c.lineJoin = 'round';
    c.beginPath();
    line.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
    c.stroke();
    c.fillStyle = pal.accent;
    c.beginPath();
    c.arc(X(line.length - 1), Y(line[line.length - 1]), 5, 0, 7);
    c.fill();
  }
}

if (!customElements.get('nc-four-decks')) customElements.define('nc-four-decks', FourDecksElement);
