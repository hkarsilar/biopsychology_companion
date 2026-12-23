import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { above, best, FAST_D, limitOf, outcome, rng, ROADS, shape, START, thousand, type Outcome, type Roads, type Shape, type World } from './model';

/**
 * <nc-snake-or-stick>: first you are the fast road and decide on a blurred picture, then you set the alarm for 1000 walks.
 *
 * Attributes: preset (start | alarm | cheap | fast | slow), lab-href.
 */
export const SNAKE_PRESETS = ['start', 'alarm', 'cheap', 'fast', 'slow'];
const ROUNDS = 12;
const [PW, PH] = [340, 220];
const COL = { bite: '#d1002c', late: '#e69f00', seen: '#009e73', jump: '#56b4e9' };

export class SnakeOrStickElement extends SimElement {
  private mode: 'walk' | 'set' = 'walk';
  private seed = 259;
  private r = rng(3);
  private s: Shape = shape(this.r, 0.4);
  private did: Outcome | null = null;
  private tally: Record<Outcome, number> = { 'jumped-snake': 0, late: 0, bitten: 0, 'jumped-stick': 0, calm: 0 };
  private nerves = 50;
  private world: World = { ...START };
  private roads: Roads = 'both';
  private best = false;
  private sharp: HTMLCanvasElement | null = null;

  protected build(): void {
    this.html(`
      <style>
        .c-two { aspect-ratio: ${PW * 2 + 14} / ${PH + 30}; border: 0; background: none; border-radius: 0; } .c-set { aspect-ratio: 720 / 290; border: 0; background: none; border-radius: 0; } .top { margin-bottom: 0.8rem; } .act { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0.7rem 0; align-items: center; } .act button { min-width: 8rem; min-height: 3rem; } .say { min-height: 5.6em; margin: 0.6rem 0 0; } .say p { margin: 0 0 0.4rem; } .g2 { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 1rem; align-items: start; } table { width: 100%; border-collapse: collapse; font-size: 0.9em; margin-top: 0.6rem; } th, td { text-align: left; padding: 0.35rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 400; } td { font-variant-numeric: tabular-nums; } thead th { color: var(--text-muted); } .opt { display: grid; gap: 0.6rem; margin-bottom: 0.7rem; } .opt > div > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; } .key { list-style: none; padding: 0; margin: 0.4rem 0 0; display: flex; flex-wrap: wrap; gap: 0.2rem 1.1rem; font-size: 0.88em; } .key i { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 50%; margin-right: 0.4em; } .key b { font-variant-numeric: tabular-nums; }
        @container (max-width: 640px) { .g2 { grid-template-columns: minmax(0, 1fr); gap: 0; } .c-set { aspect-ratio: 360 / 440; } } @container (max-width: 520px) { .c-two { aspect-ratio: ${PW} / ${PH * 2 + 66}; } }
      </style>
      <div class="sim" part="sim">
        ${head('Snake or stick?', 'The alarm that would rather be wrong than late', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="top">${seg('mode', 'What do you want to do?', [['walk', 'You are the fast road'], ['set', 'Set the alarm for 1000 walks']])}</div>
        <div class="walk">
          <canvas class="c-two" role="img"></canvas>
          <div class="act"><button type="button" class="jump primary">Jump!</button><button type="button" class="stay">Walk on</button><button type="button" class="next primary">Next step</button><span class="count"></span></div>
          <div class="g2"><div class="caption say w-say" aria-live="polite"></div>
          <table><thead><tr><th scope="col"></th><th scope="col">you jumped</th><th scope="col">you walked on</th></tr></thead><tbody><tr><th scope="row">snake</th><td class="t-a"></td><td class="t-b"></td></tr><tr><th scope="row">stick</th><td class="t-c"></td><td class="t-d"></td></tr></tbody></table></div>
        </div>
        <div class="set" hidden>
          <div class="opt"><div><span>Which roads work?</span>${seg('roads', 'Which roads work?', ROADS)}</div><div><span>How bad is a bite?</span>${seg('bite', 'How bad is a bite?', [['1000', 'as bad as 1000 jumps for nothing'], ['20', 'as bad as 20 (a harmless snake)']])}</div></div>
          <canvas class="c-set" role="img"></canvas>
          <ul class="key"></ul>
          <div class="g2"><div>${slider('nerves', 'How nervous is the alarm of the fast road?', 0, 100, 1)}<div class="act"><button type="button" class="find">Show the best setting</button></div></div><div class="caption say s-say" aria-live="polite"></div></div>
        </div>
        ${footer([['J', 'jump'], ['W', 'walk on'], ['N', 'next step'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ j: () => this.act(true), w: () => this.act(false), n: () => this.next() });
    this.onRadio('mode', (v) => {
      this.mode = v as 'walk' | 'set';
      this.sync();
    });
    this.on('.jump', 'click', () => this.act(true));
    this.on('.stay', 'click', () => this.act(false));
    this.on('.next', 'click', () => {
      this.next();
      (this.$('.jump') as HTMLElement).focus();
    });
    this.onRadio('roads', (v) => {
      this.roads = v as Roads;
      this.best = false;
      this.sync();
    });
    this.onRadio('bite', (v) => {
      this.world = { ...this.world, bite: Number(v) };
      this.best = false;
      this.sync();
    });
    this.onRange('nerves', (v) => {
      this.nerves = v;
      this.sync();
    });
    this.on('.find', 'click', () => {
      this.best = true;
      this.nerves = best(this.world, this.roads);
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$(this.mode === 'walk' ? '.c-two' : '.c-set') as HTMLCanvasElement], 'Snake or stick?', 'snake-or-stick.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'walk' ? 'start' : this.roads !== 'both' ? this.roads : this.world.bite < 1000 ? 'cheap' : 'alarm' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.mode = name === 'start' ? 'walk' : 'set';
    this.roads = name === 'fast' || name === 'slow' ? name : 'both';
    this.world = { ...START, bite: name === 'cheap' ? 20 : START.bite };
    this.nerves = 50;
    this.best = false;
    if (this.mode === 'walk') this.begin();
    this.sync();
  }
  reset(): void {
    const old = this.mode;
    this.applyPreset('start');
    this.mode = old;
    this.begin();
    this.sync();
  }
  stepOnce(): void {
    this.next();
  }
  protected tick(): void {
    this.pause();
  }
  private get rounds(): number {
    return Object.values(this.tally).reduce((a, b) => a + b, 0);
  }
  private begin() {
    this.seed += 7;
    this.r = rng(this.seed * 7919);
    for (const k of Object.keys(this.tally) as Outcome[]) this.tally[k] = 0;
    this.deal();
  }
  private deal() {
    this.s = shape(this.r, 0.4);
    this.did = null;
    this.sharp = null;
  }
  private next() {
    if (this.mode !== 'walk' || !this.did) return;
    if (this.rounds >= ROUNDS) this.begin();
    else this.deal();
    this.sync();
  }
  private act(jump: boolean) {
    if (this.mode !== 'walk' || this.did) return;
    this.did = outcome({ ...this.s, feels: jump ? 9 : -9 }, 0, 'both', this.r());
    this.tally[this.did]++;
    this.sync();
    (this.$('.next') as HTMLElement).focus();
  }

  private walkWords(): string {
    const t = this.tally;
    if (!this.did) return this.rounds ? '<p>The next one. Jump, or walk on?</p>' : '<p><strong>You are the amygdala.</strong> The fast road gives you only this: a blurred picture, very early. If you wait for the sharp one, a snake may be quicker than you. Jump, or walk on?</p>';
    const say = {
      'jumped-snake': '<strong>A snake!</strong> Your foot was in the air before anybody in the cortex knew why.',
      late: '<strong>A snake.</strong> You did not see it. The slow road did, a quarter of a second later, and this time it was still early enough.',
      bitten: '<strong>A snake, and it was faster.</strong> The slow road knew it too, but too late.',
      'jumped-stick': '<strong>A stick.</strong> The slow road calls the alarm off. The price: one jump, and a little sweat.',
      calm: '<strong>A stick.</strong> You walked on, and nobody will ever thank you for it.',
    }[this.did];
    if (this.rounds < ROUNDS) return `<p>${say}</p>`;
    const missed = t.late + t.bitten;
    const end = missed === 0 ? 'You missed no snake.' : `You missed ${missed} ${missed === 1 ? 'snake' : 'snakes'}, and ${t.bitten || 'none'} of them did bite.`;
    return `<p>${say}</p><p><strong>Twelve steps are done.</strong> ${end} You jumped ${t['jumped-stick']} ${t['jumped-stick'] === 1 ? 'time' : 'times'} for nothing. Is that a good alarm? Go to “Set the alarm”.</p>`;
  }
  private setWords(): string {
    const w = this.world;
    const q = thousand(limitOf(this.nerves), w, this.roads);
    const alarms = q.jumps + w.snakes - this.missed();
    const of = alarms > 0 ? Math.round((q.jumps / alarms) * 100) : 0;
    if (this.roads === 'slow') return '<p><strong>Only the slow road.</strong> No jump is ever for nothing, because it always sees sharply. But it is always late, and 4 of 10 snakes bite. The slider does nothing here.</p>';
    if (this.roads === 'fast') return `<p><strong>Only the fast road.</strong> Nobody says “it was only a stick”, so after each of the ${Math.round(q.jumps)} jumps for nothing, the heart goes on racing. And when the alarm misses a snake, there is no second chance.</p>`;
    if (this.best && this.nerves === best(w, this.roads))
      return w.bite >= 1000
        ? `<p><strong>This is the best setting: ${this.nerves}.</strong> It is wrong nearly every time: of 100 alarms, ${of} are for nothing. And it is still right to be so nervous, because a jump costs little and a bite costs a lot.</p>`
        : `<p><strong>This is the best setting: ${this.nerves}.</strong> If the snakes are harmless, it does not pay to jump at every stick. The same eyes, the same forest, another alarm.</p>`;
    return this.nerves > 80 ? '<p><strong>Everything is a snake.</strong> You will not be bitten, and you will hardly get through the forest.</p>' : this.nerves < 20 ? '<p><strong>Very cool.</strong> Hardly a jump for nothing. Now count the red dots.</p>' : `<p>At this setting, ${of} of 100 alarms are for nothing. Is this bad? Look for the setting that costs least.</p>`;
  }
  private missed(): number {
    return this.world.snakes * (1 - (this.roads === 'slow' ? 0 : above(limitOf(this.nerves), FAST_D)));
  }
  private sync() {
    const walk = this.mode === 'walk';
    (this.$('.walk') as HTMLElement).hidden = !walk;
    (this.$('.set') as HTMLElement).hidden = walk;
    this.setRadio('mode', this.mode);
    const put = (sel: string, s: string) => {
      const el = this.$(sel);
      if (el.innerHTML !== s) el.innerHTML = s;
    };
    if (walk) {
      const t = this.tally;
      for (const [k, v] of [['.jump', !this.did], ['.stay', !this.did], ['.next', !!this.did]] as const) (this.$(k) as HTMLElement).style.display = v ? '' : 'none';
      const full = this.rounds >= ROUNDS;
      this.text('.next', full ? 'Another twelve' : 'Next step');
      this.text('.count', `Step ${Math.min(ROUNDS, this.rounds + (this.did ? 0 : 1))} of ${ROUNDS}`);
      put('.w-say', this.walkWords());
      this.text('.t-a', String(t['jumped-snake']));
      this.text('.t-b', `${t.late + t.bitten}${t.bitten ? `, bitten: ${t.bitten}` : ''}`);
      this.text('.t-c', String(t['jumped-stick']));
      this.text('.t-d', String(t.calm));
      this.$('.c-two').setAttribute('aria-label', this.did ? `The sharp picture shows a ${this.s.snake ? 'snake' : 'stick'}.` : `A blurred, long shape on the forest floor. ${this.s.wave > 0.62 ? 'It is strongly curved.' : this.s.wave > 0.4 ? 'It is curved.' : 'It is nearly straight.'}`);
    } else {
      this.setRadio('roads', this.roads);
      this.setRadio('bite', String(this.world.bite));
      this.setRange('nerves', this.nerves, `${this.nerves}`);
      (this.$('.nerves') as HTMLInputElement).disabled = this.roads === 'slow';
      put('.s-say', this.setWords());
      const q = thousand(limitOf(this.nerves), this.world, this.roads);
      const seen = this.world.snakes - this.missed();
      const f = (v: number) => (v < 10 ? v.toFixed(1) : v.toFixed(0));
      put('.key', `<li><i style="background:${COL.bite}"></i><b>${f(q.bites)}</b> bites</li><li><i style="background:${COL.late}"></i><b>${f(this.missed() - q.bites)}</b> snakes seen just in time</li><li><i style="background:${COL.seen}"></i><b>${f(seen)}</b> jumps away from a snake</li><li><i style="background:${COL.jump}"></i><b>${f(q.jumps)}</b> jumps for nothing</li>`);
      this.$('.c-set').setAttribute('aria-label', `1000 shapes on the path, 10 of them snakes: ${f(q.bites)} bites and ${f(q.jumps)} jumps for nothing. The total cost is ${Math.round(q.cost)}, and the lowest possible one is ${Math.round(thousand(limitOf(best(this.world, this.roads)), this.world, this.roads).cost)}.`);
    }
    this.render();
  }

  protected render(): void {
    if (this.mode === 'walk') this.pictures();
    else this.chart();
  }
  private pictures() {
    const cv = this.$('.c-two') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', panel: '--surface-2', border: '--border' });
    const tall = h > w;
    const z = tall ? w / PW : w / (PW * 2 + 14);
    c.clearRect(0, 0, w, h);
    this.sharp ??= picture(this.s, this.seed * 100 + this.rounds);
    const fs = 13.5;
    const at = [[0, 0], tall ? [0, (PH + 36) * z] : [(PW + 14) * z, 0]];
    ['The fast road, after 0.12 seconds', 'The slow road, after 0.35 seconds'].forEach((name, i) => {
      const [x, y] = at[i];
      c.fillStyle = pal.text;
      c.font = `600 ${fs}px system-ui, sans-serif`;
      c.fillText(name, x, y + fs + 1);
      const top = y + 24 * Math.max(z, 0.9);
      const [pw, ph] = [PW * z, PH * z];
      c.save();
      c.beginPath();
      c.roundRect(x, top, pw, ph, 12);
      c.clip();
      if (i === 0) {
        // Few pixels, no colour, then drawn large: this is all that the fast road gets
        const small = document.createElement('canvas');
        small.width = 24;
        small.height = 15;
        const s = small.getContext('2d')!;
        s.imageSmoothingEnabled = true;
        s.imageSmoothingQuality = 'high';
        const mid = document.createElement('canvas');
        mid.width = 96;
        mid.height = 60;
        const g = mid.getContext('2d')!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(this.sharp!, 0, 0, 96, 60);
        s.drawImage(mid, 0, 0, 24, 15);
        const im = s.getImageData(0, 0, 24, 15);
        for (let k = 0; k < im.data.length; k += 4) {
          const v = 0.3 * im.data[k] + 0.59 * im.data[k + 1] + 0.11 * im.data[k + 2];
          im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.min(255, v * 1.05);
        }
        s.putImageData(im, 0, 0);
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = 'high';
        c.drawImage(small, x, top, pw, ph);
      } else if (this.did) c.drawImage(this.sharp!, x, top, pw, ph);
      else {
        c.fillStyle = pal.panel;
        c.fillRect(x, top, pw, ph);
        c.fillStyle = pal.muted;
        c.textAlign = 'center';
        c.font = `${fs}px system-ui, sans-serif`;
        c.fillText('still on its way through the cortex', x + pw / 2, top + ph / 2);
        c.textAlign = 'left';
      }
      c.restore();
    });
  }
  private chart() {
    const cv = this.$('.c-set') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', panel: '--surface-2', border: '--border', accent: '--accent' });
    const tall = h > w;
    c.clearRect(0, 0, w, h);
    const world = this.world;
    const q = thousand(limitOf(this.nerves), world, this.roads);
    // 1000 shapes
    const cols = 40;
    const rows = 1000 / cols;
    const gw = tall ? w : w * 0.5;
    const gh = tall ? h * 0.52 : h - 24;
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('1000 long shapes on the path', 0, 13);
    const d = Math.min(gw / cols, (gh - 4) / rows);
    const b = Math.round(q.bites);
    const late = Math.round(this.missed()) - b;
    const seen = world.snakes - b - late;
    const jumps = Math.round(q.jumps);
    for (let i = 0; i < 1000; i++) {
      const [x, y] = [((i % cols) + 0.5) * d, 26 + (Math.floor(i / cols) + 0.5) * d];
      const k = i < b ? 'bite' : i < b + late ? 'late' : i < b + late + seen ? 'seen' : i < world.snakes + jumps ? 'jump' : null;
      c.fillStyle = k ? COL[k] : withAlpha(pal.muted, 0.35);
      c.beginPath();
      c.arc(x, y, d * (i < world.snakes ? 0.5 : k ? 0.38 : 0.28), 0, 7);
      c.fill();
    }
    // The cost of every setting
    const X0 = tall ? 8 : w * 0.57;
    const Y0 = tall ? h * 0.52 + 40 : 0;
    const gw2 = w - X0 - 8;
    const base = h - 40;
    const top = Y0 + 26;
    c.fillStyle = pal.text;
    c.font = '600 13px system-ui, sans-serif';
    c.fillText('What each setting costs', X0, Y0 + 13);
    const costs = Array.from({ length: 101 }, (_, i) => thousand(limitOf(i), world, this.roads).cost);
    const most = Math.max(...costs) * 1.05;
    const X = (i: number) => X0 + (i / 100) * gw2;
    const Y = (v: number) => base - (v / most) * (base - top);
    c.strokeStyle = pal.border;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(X0, base);
    c.lineTo(X0 + gw2, base);
    c.stroke();
    c.strokeStyle = pal.text;
    c.lineWidth = 2.5;
    c.beginPath();
    costs.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
    c.stroke();
    if (this.best && this.roads !== 'slow') {
      const k = best(world, this.roads);
      c.strokeStyle = COL.seen;
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(X(k), top);
      c.lineTo(X(k), base);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = pal.text;
      c.font = '12.5px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('best', Math.min(Math.max(X(k), X0 + 46), X0 + gw2 - 76), base + 18);
    }
    if (this.roads !== 'slow') {
      c.fillStyle = pal.accent;
      c.beginPath();
      c.arc(X(this.nerves), Y(costs[this.nerves]), 8, 0, 7);
      c.fill();
    }
    c.font = '12.5px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.textAlign = 'left';
    c.fillText('cool', X0, base + 18);
    c.textAlign = 'right';
    c.fillText('nervous', X0 + gw2, base + 18);
    c.textAlign = 'left';
  }
}

/** The forest floor with one long thing on it, 680 x 440 */
function picture(s: Shape, seed: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = PW * 2;
  cv.height = PH * 2;
  const c = cv.getContext('2d')!;
  const r = rng(seed * 31 + 1);
  c.scale(2, 2);
  c.fillStyle = '#6f6247';
  c.fillRect(0, 0, PW, PH);
  const leaves = ['#8a6b3c', '#a17c45', '#7a5a34', '#94864f', '#5f6d3d', '#b08a52'];
  for (let i = 0; i < 150; i++) {
    c.save();
    c.translate(r() * PW, r() * PH);
    c.rotate(r() * 7);
    c.globalAlpha = 0.75;
    c.fillStyle = leaves[Math.floor(r() * leaves.length)];
    const z = 7 + r() * 9;
    c.beginPath();
    c.moveTo(-z, 0);
    c.quadraticCurveTo(0, -z * 0.7, z, 0);
    c.quadraticCurveTo(0, z * 0.7, -z, 0);
    c.fill();
    c.strokeStyle = 'rgba(50,35,15,0.35)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-z, 0);
    c.lineTo(z, 0);
    c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
  c.translate(PW / 2, PH / 2);
  c.rotate(s.turn);
  const N = 90;
  const long = 236;
  const amp = 4 + 34 * s.wave;
  const P = (u: number): [number, number] => [(u - 0.5) * long * (1 - 0.18 * s.wave), Math.sin(u * s.bends * Math.PI * 2 + s.tone * 6) * amp * (0.75 + 0.25 * Math.sin(u * 5))];
  const thick = (u: number) => (s.snake ? 9.5 * Math.min(1, 0.25 + u * 2.6) * (u > 0.93 ? 0.85 : 1) : 8.6 - 2.6 * u + 0.8 * Math.sin(u * 23));
  const body = (extra: number, dx: number, dy: number) => {
    const L: [number, number][] = [];
    const R: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const [x, y] = P(u);
      const [x2, y2] = P(Math.min(1, u + 0.01));
      const [x1, y1] = P(Math.max(0, u - 0.01));
      const l = Math.hypot(x2 - x1, y2 - y1) || 1;
      const t = thick(u) + extra;
      L.push([x - ((y2 - y1) / l) * t + dx, y + ((x2 - x1) / l) * t + dy]);
      R.push([x + ((y2 - y1) / l) * t + dx, y - ((x2 - x1) / l) * t + dy]);
    }
    c.beginPath();
    [...L, ...R.reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  c.fillStyle = 'rgba(20,14,6,0.4)';
  body(1, 4, 6);
  c.fill();
  if (s.snake) {
    const col = s.tone > 0.5 ? ['#8d8467', '#33291c'] : ['#9a7d55', '#3a2616'];
    c.fillStyle = col[0];
    body(0, 0, 0);
    c.fill();
    // The zigzag on the back
    c.strokeStyle = col[1];
    c.lineWidth = 5;
    c.lineJoin = 'miter';
    c.beginPath();
    for (let i = 0; i <= 44; i++) {
      const u = 0.03 + (i / 44) * 0.87;
      const [x, y] = P(u);
      const [x2, y2] = P(u + 0.01);
      const l = Math.hypot(x2 - x, y2 - y) || 1;
      const k = (i % 2 ? 1 : -1) * 3.6 * Math.min(1, u * 4);
      const [px, py] = [x - ((y2 - y) / l) * k, y + ((x2 - x) / l) * k];
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.stroke();
    const [hx, hy] = P(1);
    const [bx, by] = P(0.96);
    c.save();
    c.translate(hx, hy);
    c.rotate(Math.atan2(hy - by, hx - bx));
    c.strokeStyle = '#1c1210';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(16, 0);
    c.lineTo(26, 0);
    c.lineTo(31, -4);
    c.moveTo(26, 0);
    c.lineTo(31, 4);
    c.stroke();
    c.fillStyle = col[0];
    c.beginPath();
    c.moveTo(-8, -8);
    c.bezierCurveTo(-2, -15, 14, -11, 19, 0);
    c.bezierCurveTo(14, 11, -2, 15, -8, 8);
    c.fill();
    c.fillStyle = '#c0392b';
    for (const m of [-1, 1]) {
      c.beginPath();
      c.arc(8, m * 6.4, 2.2, 0, 7);
      c.fill();
    }
    c.restore();
  } else {
    // Two short twigs, then the wood
    c.strokeStyle = '#5b4229';
    c.lineCap = 'butt';
    for (const [u, side, z] of [[0.3 + 0.2 * s.tone, 1, 24], [0.72, -1, 17]] as const) {
      const [x, y] = P(u);
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + z * 0.8, y + side * z);
      c.stroke();
    }
    c.fillStyle = '#7a5a3a';
    body(0, 0, 0);
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(40,24,10,0.55)';
    c.lineWidth = 1.3;
    for (let k = -3; k <= 3; k++) {
      c.beginPath();
      for (let i = 0; i <= N; i++) {
        const [x, y] = P(i / N);
        const q = y + k * 2.7 + Math.sin(i * 0.9 + k * 2) * 0.9;
        if (i) c.lineTo(x, q);
        else c.moveTo(x, q);
      }
      c.stroke();
    }
    c.restore();
    for (const u of [0, 1]) {
      const [x, y] = P(u);
      c.fillStyle = '#d9bd8e';
      c.beginPath();
      c.ellipse(x, y, 3, thick(u) * 0.95, 0, 0, 7);
      c.fill();
    }
  }
  return cv;
}

if (!customElements.get('nc-snake-or-stick')) customElements.define('nc-snake-or-stick', SnakeOrStickElement);
