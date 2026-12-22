import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, smoothstep, withAlpha } from '../shared/canvas';
import { better, CAUSES, type Control, type Design, REAL, runTrial, STRONG, type Trial, verdict } from './model';

/**
 * <nc-what-the-tablet-did>: a trial of a tablet. Choose whom to compare with, and find out what the tablet itself does.
 *
 * Attributes: preset (start | nobody | wait | open | small | large | secret), lab-href.
 */
type Tablet = 'real' | 'sugar' | 'strong' | 'secret';
interface Start {
  control: Control;
  blind?: boolean;
  n: number;
  tablet: Tablet;
}
export const TABLET_PRESETS: Record<string, Start> = {
  start: { control: 'dummy', blind: true, n: 100, tablet: 'real' },
  nobody: { control: 'none', n: 100, tablet: 'sugar' },
  wait: { control: 'wait', n: 100, tablet: 'sugar' },
  open: { control: 'dummy', n: 100, tablet: 'sugar' },
  small: { control: 'dummy', blind: true, n: 20, tablet: 'real' },
  large: { control: 'dummy', blind: true, n: 300, tablet: 'real' },
  secret: { control: 'dummy', blind: true, n: 50, tablet: 'secret' },
};
const POWER: Record<Tablet, number> = { real: REAL, sugar: 0, strong: STRONG, secret: 0 };
const [FROM, TO] = [-14, 34];
const [WORKS, OPEN, PILL] = ['#2fa58a', '#8f9bb3', '#a678e2'];
const one = (v: number) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
const points = (v: number) => `${one(v)} point${Math.abs(v).toFixed(1) === '1.0' ? '' : 's'}`;

export class WhatTheTabletDidElement extends SimElement {
  private control: Control = 'dummy';
  private blind = true;
  private n = 100;
  private tablet: Tablet = 'real';
  /** Strength of the secret tablet, and what the reader has said about it */
  private secret = 0;
  private guess: boolean | null = null;
  private score = [0, 0];
  private seen = false;
  private trials: Trial[] = [];
  /** Weeks of the running trial, from 0 to 8 */
  private weeks = 8;
  private random = rng(4);

  protected build(): void {
    this.html(`
      <style>
        .set { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.5rem 1.4rem; margin-bottom: 0.8rem; align-items: start; } .set .l { display: block; font-size: 0.85em; color: var(--text-muted); } .c-dots { height: 400px; } .c-all { height: 220px; margin-top: 0.8rem; } .legend { margin-top: 0.5rem; min-height: 1.5em; }
        .q { margin: 0.9rem 0 0; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; } .q .l { font-weight: 600; } .q .right { border-color: #2fb58a; box-shadow: 0 0 0 1px #2fb58a; } .q .wrong { border-color: #e2654d; box-shadow: 0 0 0 1px #e2654d; } .q button:disabled { opacity: 1; } .say { margin: 0.8rem 0 0; min-height: 6.2em; } .say p { margin: 0 0 0.45rem; }
        @container (max-width: 700px) { .set { grid-template-columns: minmax(0, 1fr); } .say { min-height: 11em; } }
      </style>
      <div class="sim" part="sim">
        ${head('What did the tablet do?', 'People with a depression take a tablet for eight weeks, and they get better. But was it the tablet?', '<div class="transport"><button class="step primary" type="button">One trial</button><button class="many" type="button">Twenty trials</button><button class="reset" type="button" aria-label="Clear all trials" title="Clear all trials">↺</button></div>')}
        <div class="set"><div><span class="l">Compare the people who get the tablet</span>${seg('control', 'Compare the people who get the tablet', [['none', 'with nobody'], ['wait', 'with a waiting list'], ['dummy', 'with a dummy tablet']])}${toggle('blind', 'Nobody knows who gets what', 'not the people, and not those who measure them')}</div>
        <div><span class="l">The tablet is</span>${seg('tablet', 'The tablet is', [['real', 'like the real ones'], ['sugar', 'only sugar'], ['strong', 'very strong'], ['secret', 'a secret']])}${slider('n', 'People in each group', 10, 300, 10)}</div></div>
        <canvas class="c-dots" role="img"></canvas>
        <div class="legend">${CAUSES.map((c) => `<span><i style="background:${c.colour}"></i>${c.name}</span>`).join('')}</div>
        ${toggle('seen', 'Show what no study can see', 'why these people got better: four reasons, and only the last one is the tablet')}
        <canvas class="c-all" role="img"></canvas>
        <div class="q"><span class="l">Does the secret tablet work?</span><button type="button" data-g="1">Yes, a little</button><button type="button" data-g="0">No, it is sugar</button><button class="next" type="button">Next secret tablet</button><span class="sc"></span></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['.', 'one trial'], ['T', 'twenty trials'], ['V', 'show what no study can see'], ['R', 'clear']])}
      </div>`);
    this.wireTransport({ t: () => this.go(20), v: () => this.reveal(!this.seen) });
    this.on('.many', 'click', () => this.go(20));
    this.onRadio('control', (v) => {
      this.control = v as Control;
      this.sync();
    });
    this.onRadio('tablet', (v) => {
      this.tablet = v as Tablet;
      this.fresh();
    });
    this.onRange('n', (v) => {
      this.n = v;
      this.sync();
    });
    this.on('.blind', 'change', (e) => {
      this.blind = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.seen', 'change', (e) => this.reveal((e.target as HTMLInputElement).checked));
    this.root.querySelectorAll<HTMLButtonElement>('[data-g]').forEach((b) =>
      b.addEventListener('click', () => {
        this.guess = b.dataset.g === '1';
        this.score[1]++;
        if (this.guess === this.secret > 0) this.score[0]++;
        this.sync();
      }),
    );
    this.on('.next', 'click', () => this.fresh());
    this.on('.png', 'click', () => this.savePng(['.c-dots', '.c-all'].map((s) => this.$(s) as HTMLCanvasElement), 'What did the tablet do?', 'what-did-the-tablet-do.png'));
    this.on('.link', 'click', () => {
      const k = Object.keys(TABLET_PRESETS).find((name) => {
        const p = TABLET_PRESETS[name];
        return p.control === this.control && p.tablet === this.tablet && p.n === this.n && !!p.blind === this.blind;
      });
      void this.copyLinkWith({ preset: k ?? 'start' });
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = TABLET_PRESETS[name] ?? TABLET_PRESETS.start;
    Object.assign(this, { control: p.control, blind: !!p.blind, n: p.n, tablet: p.tablet, seen: false });
    this.random = rng(name.length * 7 + 4);
    this.score = [0, 0];
    this.setRadio('control', this.control);
    this.setRadio('tablet', this.tablet);
    this.fresh();
  }
  private fresh() {
    this.trials = [];
    this.weeks = 8;
    this.guess = null;
    if (this.tablet === 'secret') {
      this.secret = this.random() < 0.5 ? 0 : REAL;
      this.seen = false;
    }
    this.pause();
    this.sync();
  }
  reset(): void {
    if (this.tablet === 'secret') {
      // The same secret tablet, but all trials are gone
      this.trials = [];
        this.weeks = 8;
      this.pause();
      this.sync();
    } else this.fresh();
  }
  private reveal(on: boolean) {
    this.seen = on && !(this.tablet === 'secret' && this.guess === null);
    this.sync();
  }
  private get design(): Design {
    return { n: this.n, control: this.control, blind: this.blind, power: this.tablet === 'secret' ? this.secret : POWER[this.tablet] };
  }
  private add() {
    this.trials.push(runTrial(this.random, this.design));
    if (this.trials.length > 200) this.trials.shift();
  }
  /** One trial is shown week by week; many trials just appear */
  private go(count: number) {
    if (this.reducedMotion || count > 1) for (let i = 0; i < count; i++) this.add();
    if (this.reducedMotion || count > 1) this.weeks = 8;
    else {
      this.add();
      this.weeks = 0;
    }
    if (this.weeks < 8) this.play();
    else this.pause();
    this.sync();
  }
  stepOnce(): void {
    this.go(1);
  }
  protected tick(dt: number): void {
    this.weeks = Math.min(8, this.weeks + dt * 4.5);
    if (this.weeks >= 8) {
      this.pause();
      this.sync();
    } else this.render();
  }

  private last = () => this.trials[this.trials.length - 1] as Trial | undefined;
  private words(): string {
    const t = this.last();
    const secret = this.tablet === 'secret';
    if (secret && this.guess !== null) {
      const right = this.guess === this.secret > 0;
      const used = this.trials.reduce((s, q) => s + q.groups.length * q.design.n, 0);
      return `<p><strong>${right ? 'Yes' : 'No'}: it was ${this.secret ? 'a real antidepressant, and it takes away about two points more than a dummy' : 'only sugar'}.</strong> ${right ? `You needed ${used} people to find this out.` : ''} ${this.fair() ? 'In a good trial, everybody gets the same time, the same care and the same hope. What is left over is the tablet.' : 'Look at your comparison again: did both groups get the same time, the same care and the same hope?'} The people also need to be many, because two points are easily lost among a hundred different lives.</p>`;
    }
    if (!t) return secret ? '<p><strong>Somebody gives you a tablet and does not say what is in it.</strong> It is either a real antidepressant or sugar. Run as many trials as you like, choose the comparison and the number of people, and then decide.</p>' : `<p><strong>All of these people have a depression, and all of them take a tablet for eight weeks.</strong> Before and after, somebody measures how ill they are, on a scale from 0 to 52 points. Start a trial.</p>`;
    if (this.weeks < 8) return `<p><strong>The eight weeks go by.</strong> Every dot is one person. To the right means better, and to the left means worse.</p>`;
    const { n, control, blind } = t.design;
    const [a, b] = t.groups;
    const says = `<strong>This study says: the tablet takes away ${points(t.says)}.</strong> `;
    if (control === 'none') return `<p>${says}Before: ill. After: much better. It looks wonderful. But what would have happened to the same people without the tablet? This study cannot know. ${this.tablet === 'sugar' ? 'In fact, there was only sugar in it.' : ''} Compare with somebody.</p>`;
    const other = `<strong>With the tablet, people got better by ${points(better(a))}, and the others by ${points(better(b))}.</strong> The difference is ${points(t.says)}. `;
    if (control === 'wait') return `<p>${other}Time and chance were the same for both groups, so they are out of the sum. But the people on the list only waited. Nobody took care of them, and they did not hope for anything. ${this.tablet === 'sugar' ? 'So even sugar looks like a medicine.' : ''}</p>`;
    const half = `At least half of the points gone: ${a.half} of ${n} with the tablet, and ${b.half} of ${n} with the dummy. `;
    if (!blind) return `<p>${other}Both groups took a tablet and saw a doctor. But they knew what they got, and so did the people who measured them. Some hope went to one side only${this.tablet === 'sugar' ? ', and that alone makes sugar look better than sugar' : ''}.</p>`;
    const v = verdict(t);
    const sure = v === 'works' ? `Chance alone can hardly do this: the true value is probably between ${one(t.low)} and ${one(t.high)}. ` : `But this can also be chance: the true value may be anything between ${one(t.low)} and ${one(t.high)}. `;
    const tail = secret ? 'What do you say? Or do you want more trials, or more people?' : this.tablet === 'sugar' ? (v === 'works' ? 'And it is chance: there was only sugar in it. This happens in a few of a hundred trials.' : 'Now the comparison is fair, and sugar does not look like a medicine any more.') : v === 'works' ? half : n < 150 ? 'The tablet does work, but this study is too small to see it. Take more people.' : 'The tablet does work, but this time chance was against it. Run it again.';
    return `<p>${other}${sure}${tail}</p>`;
  }
  private fair = () => this.control === 'dummy' && this.blind;
  private sync() {
    const dummy = this.control === 'dummy';
    this.setRange('n', this.n, String(this.n));
    const box = this.$('.blind') as HTMLInputElement;
    box.disabled = !dummy;
    this.setChecked('blind', dummy && this.blind);
    const secret = this.tablet === 'secret';
    const closed = secret && this.guess === null;
    (this.$('.seen') as HTMLInputElement).disabled = closed;
    this.setChecked('seen', this.seen);
    this.$('.legend').hidden = !this.seen;
    this.$('.q').hidden = !secret;
    this.root.querySelectorAll<HTMLButtonElement>('[data-g]').forEach((b) => {
      const mine = b.dataset.g === '1';
      b.disabled = this.guess !== null || !this.trials.length;
      b.classList.toggle('right', this.guess !== null && mine === this.secret > 0);
      b.classList.toggle('wrong', this.guess === mine && mine !== this.secret > 0);
    });
    this.$('.next').hidden = this.guess === null;
    this.text('.sc', this.score[1] ? `${this.score[0]} of ${this.score[1]} right` : '');
    const s = this.words();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const t = this.last();
    this.$('.c-dots').setAttribute('aria-label', t ? `One dot per person, by how many points they got better. ${t.groups.map((g, i) => `${this.names(t)[i]}: ${points(better(g))} on average${this.seen ? `, made of ${CAUSES.map((c, k) => `${c.short} ${one(g.causes[k])}`).join(', ')}` : ''}`).join('. ')}.` : 'No trial yet.');
    const works = this.trials.filter((q) => verdict(q) === 'works').length;
    this.$('.c-all').setAttribute('aria-label', this.trials.length ? `${this.trials.length} trial${this.trials.length > 1 ? 's' : ''} so far. ${works} of them say that the tablet works. The last one says ${points(t!.says)}, between ${one(t!.low)} and ${one(t!.high)}.` : 'No trials yet.');
    this.render();
  }
  private names = (t: Trial) => ['tablet', t.design.control === 'wait' ? 'waiting list' : 'dummy tablet'];

  protected render(): void {
    this.dots();
    this.all();
  }
  private dots() {
    const cv = this.$('.c-dots') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', line: '--border', body: '--surface-2', bg: '--bg' });
    c.clearRect(0, 0, w, h);
    const [L, R] = [12, w - 12];
    const X = (v: number) => L + ((clamp(v, FROM, TO) - FROM) / (TO - FROM)) * (R - L);
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (let v = -10; v <= 30; v += 10) {
      c.strokeStyle = v ? pal.line : pal.muted;
      c.lineWidth = v ? 1 : 1.5;
      c.beginPath();
      c.moveTo(X(v), 24);
      c.lineTo(X(v), h - 24);
      c.stroke();
      c.fillStyle = pal.muted;
      c.fillText(v < 0 ? `−${-v}` : v ? `+${v}` : '0', X(v), h - 8);
    }
    c.textAlign = 'left';
    c.fillText('worse', X(FROM), 15);
    c.textAlign = 'right';
    c.fillText(w < 480 ? 'points better' : 'points better after eight weeks', X(TO), 15);
    const t = this.last();
    if (!t) {
      c.textAlign = 'center';
      c.font = '600 15px system-ui, sans-serif';
      c.fillStyle = pal.text;
      c.fillText('No trial yet', w / 2, h / 2);
      return;
    }
    const go = smoothstep(0, 1, this.weeks / 8);
    const names = this.names(t);
    const rows = t.groups.length;
    const each = (h - 48) / rows;
    const means = t.groups.map(better);
    t.groups.forEach((g, k) => {
      const bar = 18;
      const base = 24 + each * (k + 1) - bar - 16;
      const room = Math.min(each, 210) - bar - 42;
      const now = g.start.map((v, i) => (v - g.end[i]) * go);
      // As wide as a dot, so that dots stand on each other
      const most = (size: number) => {
        const bins = new Map<number, number>();
        let top = 0;
        for (const v of g.start.map((q, i) => q - g.end[i])) {
          const b = Math.round((X(v) - L) / size);
          bins.set(b, (bins.get(b) ?? 0) + 1);
          top = Math.max(top, bins.get(b)!);
        }
        return top * size;
      };
      let size = 11;
      while (size > 3 && most(size) > room) size -= 0.5;
      const high = new Map<number, number>();
      c.fillStyle = k ? withAlpha(OPEN, 0.95) : withAlpha(PILL, 0.95);
      for (const v of now) {
        const b = Math.round((X(v) - L) / size);
        const up = high.get(b) ?? 0;
        high.set(b, up + 1);
        // While everybody still stands at zero, the pile is taller than the picture
        const y = base - size / 2 - Math.min(up * size, room + 8);
        c.beginPath();
        c.arc(L + b * size, y, size * 0.44, 0, 7);
        c.fill();
      }
      c.fillStyle = pal.text;
      c.textAlign = 'left';
      c.font = '600 13px system-ui, sans-serif';
      const title = `${names[k][0].toUpperCase()}${names[k].slice(1)}`;
      c.fillText(title, L, base - room - 6 + (rows === 1 ? 0 : 4));
      c.font = '12px system-ui, sans-serif';
      c.fillStyle = pal.muted;
      c.fillText(`${g.start.length} people`, L, base - room + 10 + (rows === 1 ? 0 : 4));
      // The average, as a bar from zero
      const m = means[k] * go;
      const y = base + 4;
      if (this.seen && this.weeks >= 8) {
        let at = 0;
        g.causes.forEach((v, i) => {
          c.fillStyle = CAUSES[i].colour;
          if (v > 0.05) c.fillRect(X(at), y, X(at + v) - X(at) - 1, bar);
          at += Math.max(0, v);
        });
      } else {
        c.fillStyle = withAlpha(pal.text, 0.55);
        c.fillRect(X(0), y, X(m) - X(0), bar);
      }
      c.fillStyle = pal.text;
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(`${one(m)}${w < 480 ? '' : ' on average'}`, (k && this.weeks >= 8 ? X(Math.max(...means)) : X(m)) + 7, y + 14);
    });
    if (rows === 2 && this.weeks >= 8) {
      // The difference between the two averages
      const [p, q] = [X(means[0]), X(means[1])];
      c.strokeStyle = pal.text;
      c.lineWidth = 1.5;
      c.setLineDash([4, 4]);
      for (const [x, k] of [[p, 0], [q, 1]] as const) {
        c.beginPath();
        c.moveTo(x, 24 + each * (k + 1) - 12);
        c.lineTo(x, k ? 24 + each + 8 : h - 26);
        c.stroke();
      }
      c.setLineDash([]);
    }
  }
  private all() {
    const cv = this.$('.c-all') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', line: '--border', bg: '--bg', body: '--surface-2' });
    c.clearRect(0, 0, w, h);
    const [L, R, T, B] = [12, w - 12, 30, h - 24];
    const [lo, hi] = [-8, 16];
    const X = (v: number) => L + ((clamp(v, lo, hi) - lo) / (hi - lo)) * (R - L);
    c.font = '600 12.5px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.textAlign = 'left';
    c.fillText(w < 480 ? 'What all your trials say' : 'What all your trials say about the tablet, in points', L, 17);
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (let v = -5; v <= 15; v += 5) {
      c.strokeStyle = v ? pal.line : pal.muted;
      c.lineWidth = v ? 1 : 1.5;
      c.beginPath();
      c.moveTo(X(v), T);
      c.lineTo(X(v), B);
      c.stroke();
      c.fillStyle = pal.muted;
      c.fillText(v < 0 ? `−${-v}` : v ? `+${v}` : '0', X(v), h - 8);
    }
    const running = this.weeks < 8;
    const list = (running ? this.trials.slice(0, -1) : this.trials).slice(-40);
    const gap = Math.min(16, (B - T - 10) / Math.max(1, list.length));
    list.forEach((t, i) => {
      const y = T + 8 + i * gap;
      const works = verdict(t) === 'works';
      c.strokeStyle = c.fillStyle = works ? WORKS : withAlpha(OPEN, 0.95);
      c.lineWidth = Math.min(2.5, gap * 0.4);
      c.beginPath();
      c.moveTo(X(t.low), y);
      c.lineTo(X(t.high), y);
      c.stroke();
      const s = Math.min(5, Math.max(2.4, gap * 0.42));
      const { control, blind } = t.design;
      c.beginPath();
      if (control === 'dummy' && blind) c.arc(X(t.says), y, s, 0, 7);
      else if (control === 'dummy') for (const [q, r] of [[0, -1.4], [1.4, 0], [0, 1.4], [-1.4, 0]]) c.lineTo(X(t.says) + q * s, y + r * s);
      else if (control === 'wait') c.rect(X(t.says) - s, y - s, 2 * s, 2 * s);
      else for (const [q, r] of [[0, -1.3], [1.3, 1], [-1.3, 1]]) c.lineTo(X(t.says) + q * s, y + r * s);
      c.fill();
    });
    if (this.seen) {
      const v = this.design.power;
      c.strokeStyle = CAUSES[3].colour;
      c.lineWidth = 2;
      c.setLineDash([6, 4]);
      c.beginPath();
      c.moveTo(X(v), T - 4);
      c.lineTo(X(v), B);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = pal.text;
      c.textAlign = 'left';
      const text = 'the truth';
      const tw = c.measureText(text).width + 10;
      c.fillStyle = pal.body;
      roundRect(c, X(v) + 6, B - 22, tw, 18, 5);
      c.fill();
      c.fillStyle = pal.text;
      c.fillText(text, X(v) + 11, B - 9);
    }
    // What the marks mean
    const kinds: [string, (x: number, y: number) => void][] = [
      ['dummy, nobody knows', (x, y) => c.arc(x, y, 4.5, 0, 7)],
      ['dummy, but known', (x, y) => [[0, -6], [6, 0], [0, 6], [-6, 0]].forEach(([q, r]) => c.lineTo(x + q, y + r))],
      ['waiting list', (x, y) => c.rect(x - 4, y - 4, 8, 8)],
      ['nobody', (x, y) => [[0, -5], [5, 4], [-5, 4]].forEach(([q, r]) => c.lineTo(x + q, y + r))],
    ];
    const used = kinds.filter((_, i) => list.some((t) => [t.design.control === 'dummy' && t.design.blind, t.design.control === 'dummy' && !t.design.blind, t.design.control === 'wait', t.design.control === 'none'][i]));
    if (used.length > 1) {
      used.forEach(([name, draw], i) => {
        const y = T + 12 + i * 17;
        c.font = '12px system-ui, sans-serif';
        const x = R - c.measureText(name).width - 14;
        c.fillStyle = withAlpha(pal.bg, 0.8);
        c.fillRect(x - 10, y - 8, R - x + 10, 17);
        c.fillStyle = pal.muted;
        c.beginPath();
        draw(x, y);
        c.fill();
        c.textAlign = 'left';
        c.fillText(name, x + 11, y + 4);
      });
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-what-the-tablet-did')) customElements.define('nc-what-the-tablet-did', WhatTheTabletDidElement);
