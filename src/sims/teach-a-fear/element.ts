import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { click } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { brake, cues, FRESH, MOST, PEOPLE, PLANS, play, STEPS, type Mind, type Shown, type Step, type Who } from './model';

/**
 * <nc-teach-a-fear>: build an experiment out of pictures, a horn, nights and rooms, and see what a volunteer learns.
 *
 * Attributes: preset (start | over | night | room | block | amygdala | vmpfc | hippocampus), lab-href.
 */
export const FEAR_PRESETS = Object.keys(PLANS);
const [WIDTH, HEIGHT] = [720, 236];
const [TW, TH] = [380, 440];
const BLUE = '#3d7fc1';
const YELLOW = '#e3a81c';
const INK = '#20242e';
const FEAR = '#d1495b';
const SAFE = '#2f8f6b';

export class TeachAFearElement extends SimElement {
  private plan: Step[] = [];
  private who: Who = 'healthy';
  private shown: Shown[] = [];
  /** Position in the plan; the fraction is the time inside the step */
  private at = 0;
  private guess = 50;
  private four = false;
  private horned = -1;

  protected build(): void {
    this.html(`
      <style>
        .c-scene { aspect-ratio: ${WIDTH} / ${HEIGHT}; border-radius: 12px; } .c-graph { height: 172px; border: 0; background: none; border-radius: 0; margin-top: 0.6rem; } .set { margin-bottom: 0.7rem; } .set > span, .lab { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.25rem; } .add { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; } .add button { font-weight: 500; font-size: 0.92em; padding: 0.3rem 0.7rem; } .add .toggle { margin: 0; } .i { display: inline-block; width: 0.85em; height: 0.85em; flex: none; } .i.b { background: ${BLUE}; } .i.y { background: ${YELLOW}; border-radius: 50%; }
        .plan { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; min-height: 2.7rem; margin: 0.1rem 0 0.8rem; padding: 0; list-style: none; } .plan button { font-weight: 500; font-size: 0.88em; min-height: 2.1rem; padding: 0.15rem 0.6rem; border-radius: 8px; } .plan .x { color: var(--text-muted); } .say { min-height: 6.4em; margin: 0.7rem 0 0; } .say p { margin: 0 0 0.45rem; } .foot { display: grid; grid-template-columns: minmax(0, 0.75fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .foot .slider { margin-top: 0.7rem; }
        @container (max-width: 640px) { .foot { grid-template-columns: minmax(0, 1fr); gap: 0; } } @container (max-width: 520px) { .c-scene { aspect-ratio: ${TW} / ${TH}; } .c-graph { height: 150px; } }
      </style>
      <div class="sim" part="sim">
        ${head('Teach a fear', 'A picture, and then a terribly loud horn. Plan your own experiment', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="step" type="button">One step</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="set"><span>Who is your volunteer?</span>${seg('who', 'Who is your volunteer?', PEOPLE)}</div>
        <div class="set"><span>Add to the plan</span><div class="add">${STEPS.map(([s, n]) => `<button type="button" data-s="${s}">${icon(s)}${n}</button>`).join('')}${toggle('four', 'four at a time')}</div></div>
        <span class="lab">The plan. Press a card to take one away.</span>
        <ol class="plan" aria-label="The plan"></ol>
        <canvas class="c-scene" role="img"></canvas>
        <canvas class="c-graph" role="img"></canvas>
        <div class="foot">${slider('guess', 'Your guess: how much sweat at the last picture?', 0, 100, 5)}<div class="caption say" aria-live="polite"></div></div>
        ${footer([['Space', 'play or pause'], ['.', 'one step'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('who', (v) => {
      this.who = v as Who;
      this.fresh();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.add button').forEach((b) =>
      b.addEventListener('click', () => {
        const s = b.dataset.s as Step;
        const n = this.four && s !== 'night' && s !== 'room' ? 4 : 1;
        for (let i = 0; i < n && this.plan.length < MOST; i++) this.plan.push(s);
        this.fresh();
      }),
    );
    this.on('.four', 'change', (e) => (this.four = (e.target as HTMLInputElement).checked));
    this.on('.plan', 'click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b) return;
      const i = Number(b.dataset.i);
      this.plan.splice(i, 1);
      this.fresh();
      const all = [...this.root.querySelectorAll<HTMLButtonElement>('.plan button')];
      (all.find((q) => Number(q.dataset.i) <= i && i < Number(q.dataset.i) + Number(q.dataset.n)) ?? all[all.length - 1])?.focus();
    });
    this.onRange('guess', (v) => {
      this.guess = v;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-scene') as HTMLCanvasElement, this.$('.c-graph') as HTMLCanvasElement], 'Teach a fear', 'teach-a-fear.png'));
    this.on('.link', 'click', () => {
      const same = FEAR_PRESETS.find((k) => PLANS[k].plan.join() === this.plan.join() && (PLANS[k].who ?? 'healthy') === this.who);
      void this.copyLinkWith({ preset: same ?? 'start' });
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = PLANS[name] ?? PLANS.start;
    this.plan = [...p.plan];
    this.who = p.who ?? 'healthy';
    this.guess = 50;
    this.fresh();
  }
  reset(): void {
    this.applyPreset('start');
  }
  /** A new plan: back to the first picture */
  private fresh() {
    this.pause();
    this.at = 0;
    this.horned = -1;
    this.shown = play(this.plan, this.who);
    this.sync();
  }
  private get done(): boolean {
    return this.at >= this.plan.length;
  }
  stepOnce(): void {
    this.pause();
    if (this.done) this.at = 0;
    else this.at = Math.floor(this.at) + 1;
    this.sync();
  }
  protected onPlayState(): void {
    if (this.playing && this.done) this.at = 0;
    if (this.playing && this.reducedMotion) {
      this.at = this.plan.length;
      this.playing = false;
    }
    super.onPlayState();
    this.sync();
  }
  protected tick(dt: number): void {
    const old = Math.floor(this.at);
    this.at = Math.min(this.plan.length, this.at + dt / (this.plan.length > 10 ? 0.7 : 1));
    const i = Math.floor(this.at);
    if (this.at - i > 0.5 && this.horned !== i && this.plan[i]?.endsWith('+')) {
      this.horned = i;
      if (soundOn()) click(150, 0.25);
    }
    if (this.done) {
      this.pause();
      this.sync();
    } else if (i !== old) this.sync();
    else this.render();
  }
  /** The mind before the step that is running, or at the end */
  private get mind(): Mind {
    const i = Math.min(this.plan.length, Math.floor(this.at));
    return i > 0 ? this.shown[i - 1].mind : FRESH();
  }

  private words(): string {
    const { plan, who } = this;
    if (!plan.length) return '<p><strong>An empty plan.</strong> Add some pictures. A horn after a picture is what teaches the fear.</p>';
    if (!this.done) {
      const i = Math.floor(this.at);
      if (this.at === 0) return '<p><strong>First your guess.</strong> The electrodes on the fingers measure sweat, in the moment <em>before</em> a horn can sound. So they show what this person expects. Then press “Play”.</p>';
      const s = plan[i];
      return `<p>Step ${i + 1} of ${plan.length}: ${STEPS.find((q) => q[0] === s)![1]}.</p>`;
    }
    const last = [...this.shown].reverse().find((s) => s.sweat !== null);
    if (!last) return '<p>No pictures, no sweat.</p>';
    const v = Math.round(last.sweat! * 100);
    const m = last.mind;
    const list = cues(last.step);
    const off = Math.abs(v - this.guess);
    const you = `<p>At the last picture: <strong>${v}</strong>. You said ${this.guess}${off <= 10 ? ', well done' : ''}.</p>`;
    const knows = who === 'hippocampus' ? '“Pictures? I have never been here before.”' : m.heard.b + m.heard.y ? `“After ${m.heard.b >= m.heard.y ? 'blue' : 'yellow'}, the horn comes${m.quiet.b + m.quiet.y > 2 ? '. Well, not any more' : ''}.”` : '“Nothing happened.”';
    const net = list.reduce((a, c) => a + m.fear[c], 0);
    const nightAt = plan.lastIndexOf('night');
    const lastRoom = plan.lastIndexOf('room');
    const tail = plan.length - 1;
    const held = list.reduce((a, c) => a + m.safe[c].kept[0] + m.safe[c].kept[1] + m.safe[c].today[0] + m.safe[c].today[1], 0);
    let s: string;
    if (!plan.some((q) => q.endsWith('+'))) s = 'Without a horn, there is nothing to learn. The pictures are only pictures.';
    else if (who === 'amygdala') s = `<strong>No sweat, not once.</strong> But ask this person: ${knows} The knowledge is there. The fear is not.`;
    else if (last.step.endsWith('+')) s = `<strong>The first steps are the biggest.</strong> A horn teaches only as much as it surprises, and the last one was no surprise any more. ${who === 'hippocampus' ? `Ask this person what happened: ${knows} But the fingers know.` : ''}`;
    else if (last.step === 'Y' && !plan.includes('Y+') && plan.includes('BY+') && m.fear.b > 0.6 && v < 30) s = '<strong>Nearly nothing!</strong> Yellow came with the horn six times. But blue had already announced it, so yellow brought no news. The brain does not count pairs. It learns from surprise.';
    else if (nightAt >= 0 && nightAt >= tail - 1 && held > 0.02 && net > 0.5)
      s = who === 'vmpfc' ? '<strong>Everything is back.</strong> Yesterday, this person learned that it is over, as fast as anybody. But without the vmPFC, the lesson is gone by the morning.' : '<strong>A part of it has come back over night,</strong> without any new horn. So the fear had never been deleted. It was only held down, and a part of the brake is gone in the morning.';
    else if (lastRoom >= 0 && lastRoom >= tail - 1 && net > 0.5 && held > 0.02)
      s = who === 'hippocampus' ? '<strong>No difference between the rooms.</strong> Without hippocampi, nobody tells the brake where we are. So here it works everywhere. Practical, but only if the danger is really over everywhere.' : '<strong>Back in the first room, back to fear.</strong> “It is over” was learned next door, and it belongs to that room. The fear itself has no address.';
    else if (v < 20 && net > 0.5) s = `<strong>Calm again. But look at the amygdala:</strong> its bar is nearly as full as before. Nothing was deleted. The vmPFC has learned a second thing, “it is over”, and holds the first one down.${who === 'vmpfc' ? ' Even here, for the moment. Now add a night and one more blue.' : ' Add a night, or go to the other room, and then show blue once more.'}`;
    else if (net > 0.3 && held > 0.02) s = 'The fear is becoming smaller, one quiet picture after the other. It takes longer than learning it.';
    else if (v > 40) s = 'This picture has a history with the horn, and the fingers remember it.';
    else s = 'Hardly any sweat: this picture has never announced a horn.';
    return `${you}<p>${s}</p>`;
  }
  private sync() {
    this.setRadio('who', this.who);
    this.setRange('guess', this.guess, `${this.guess}`);
    (this.$('.guess') as HTMLInputElement).disabled = this.at > 0;
    const groups: { s: Step; i: number; n: number }[] = [];
    this.plan.forEach((s, i) => {
      const g = groups[groups.length - 1];
      if (g && g.s === s) g.n++;
      else groups.push({ s, i, n: 1 });
    });
    const now = Math.floor(this.at);
    const markup = groups
      .map((g) => {
        const name = STEPS.find((q) => q[0] === g.s)![1];
        const on = this.at > 0 && !this.done && now >= g.i && now < g.i + g.n;
        return `<li><button type="button" data-i="${g.i}" data-n="${g.n}"${on ? ' aria-current="step" style="border-color: var(--accent)"' : ''}>${icon(g.s)}${name}${g.n > 1 ? ` × ${g.n}` : ''}<span class="x" aria-hidden="true">−</span></button></li>`;
      })
      .join('');
    if (this.$('.plan').innerHTML !== markup) this.$('.plan').innerHTML = markup;
    this.root.querySelectorAll<HTMLButtonElement>('.add button').forEach((b) => (b.disabled = this.plan.length >= MOST));
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const seen = this.shown.slice(0, Math.floor(this.at)).filter((q) => q.sweat !== null);
    this.$('.c-graph').setAttribute('aria-label', `Sweat at each picture, 0 to 100: ${seen.map((q) => Math.round(q.sweat! * 100)).join(', ') || 'nothing yet'}.`);
    const m = this.mind;
    this.$('.c-scene').setAttribute('aria-label', `A volunteer in front of a screen, in the ${m.room ? 'cold' : 'warm'} room. Amygdala: blue ${Math.round(m.fear.b * 100)}, yellow ${Math.round(m.fear.y * 100)}. The brake in this room: blue ${Math.round(brake(m, 'b', this.who) * 100)}, yellow ${Math.round(brake(m, 'y', this.who) * 100)}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-scene') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const tall = cv.offsetHeight > cv.offsetWidth * 0.8;
    const z = w / (tall ? TW : WIDTH);
    const fs = Math.max(13, 11.5 / z);
    c.save();
    c.scale(z, z);
    this.room(c);
    c.save();
    c.translate(tall ? 0 : 372, tall ? 236 : 0);
    this.circuit(c, tall ? 380 : 348, tall ? 204 : 236, fs);
    c.restore();
    c.restore();
    this.graph();
  }
  /** 0 to 372 x 236: the volunteer in one of two rooms */
  private room(c: CanvasRenderingContext2D) {
    const i = Math.floor(this.at);
    const f = this.at - i;
    const run = this.at > 0 && !this.done;
    const step = run ? this.plan[i] : null;
    const { room } = step === 'room' && f > 0.5 ? { room: 1 - this.mind.room } : this.mind;
    const list = step ? cues(step) : [];
    const pic = list.length && f < 0.86;
    const horn = !!step?.endsWith('+') && f > 0.5 && f < 0.86;
    const wet = pic ? this.shown[i].sweat! * Math.min(1, f * 4) : 0;
    const [W, H] = [380, 236];
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    c.fillStyle = room ? '#cfdde8' : '#f0e2c8';
    c.fillRect(0, 0, W, 180);
    c.fillStyle = room ? '#9fb0bf' : '#c9a57c';
    c.fillRect(0, 180, W, H);
    if (room) {
      // The cold room: a window
      c.fillStyle = '#7ea6c9';
      c.fillRect(40, 26, 76, 72);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 5;
      c.strokeRect(40, 26, 76, 72);
      c.beginPath();
      c.moveTo(78, 26);
      c.lineTo(78, 98);
      c.stroke();
    } else {
      // The warm room: a plant and a stripe on the wall
      c.fillStyle = '#e2c79c';
      c.fillRect(0, 62, W, 12);
      c.fillStyle = '#a9553c';
      c.beginPath();
      c.moveTo(26, 152);
      c.lineTo(62, 152);
      c.lineTo(56, 188);
      c.lineTo(32, 188);
      c.fill();
      c.fillStyle = '#4f8a55';
      for (const a of [-1.1, -0.6, -0.1, 0.4, 0.9]) {
        c.save();
        c.translate(44, 154);
        c.rotate(a);
        c.beginPath();
        c.ellipse(0, -30, 8, 32, 0, 0, 7);
        c.fill();
        c.restore();
      }
    }
    // Table, screen, loudspeaker
    c.fillStyle = '#7b5a3c';
    c.fillRect(196, 172, 184, 11);
    c.fillStyle = '#2b2f3a';
    roundRect(c, 266, 66, 92, 84, 6);
    c.fill();
    c.fillRect(304, 150, 16, 22);
    c.fillStyle = pic ? '#f7f7f4' : '#454b5a';
    c.fillRect(273, 73, 78, 70);
    if (pic) {
      const two = list.length > 1;
      if (list.includes('b')) {
        c.fillStyle = BLUE;
        c.fillRect(two ? 279 : 292, two ? 92 : 88, two ? 30 : 40, two ? 30 : 40);
      }
      if (list.includes('y')) {
        c.fillStyle = YELLOW;
        c.beginPath();
        c.arc(two ? 331 : 312, 107, two ? 16 : 21, 0, 7);
        c.fill();
      }
    }
    c.fillStyle = '#5d6473';
    c.beginPath();
    c.moveTo(300, 22);
    c.lineTo(276, 8);
    c.lineTo(276, 54);
    c.lineTo(300, 40);
    c.lineTo(314, 40);
    c.lineTo(314, 22);
    c.fill();
    if (horn) {
      c.strokeStyle = FEAR;
      c.lineWidth = 4;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(276, 31, 14 + k * 12 + ((f * 40) % 12), Math.PI - 0.7, Math.PI + 0.7);
        c.stroke();
      }
    }
    // The volunteer, from the side
    const jump = horn ? -6 : 0;
    c.save();
    c.translate(148, 92 + jump - wet * 3);
    c.fillStyle = '#4d6c9c';
    c.beginPath();
    c.moveTo(-46, 150);
    c.bezierCurveTo(-50, 70, -34, 40, -4, 38 - wet * 5);
    c.bezierCurveTo(26, 42, 34, 70, 34, 150);
    c.fill();
    c.strokeStyle = '#4d6c9c';
    c.lineWidth = 20;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(8, 62);
    c.quadraticCurveTo(22, 92, 62, 74 - jump + wet * 3);
    c.stroke();
    c.fillStyle = '#cf9a74';
    c.fillRect(-14, 18, 24, 26);
    c.beginPath();
    c.ellipse(0, 0, 27, 31, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(25, -4);
    c.lineTo(35, 7);
    c.lineTo(24, 10);
    c.fill();
    c.fillStyle = '#4b3324';
    c.beginPath();
    c.moveTo(20, -21);
    c.bezierCurveTo(4, -44, -34, -36, -30, 4);
    c.bezierCurveTo(-28, 20, -14, 22, -12, 6);
    c.bezierCurveTo(-10, -8, 0, -14, 20, -21);
    c.fill();
    c.fillStyle = '#ffffff';
    const big = 1 + 0.6 * Math.max(wet, horn ? 1 : 0);
    c.beginPath();
    c.ellipse(16, -4, 4.4, 3.4 * big, 0, 0, 7);
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(17.6, -4, 2.3, 0, 7);
    c.fill();
    c.strokeStyle = '#7a3f30';
    c.lineWidth = 2;
    c.beginPath();
    if (horn) c.ellipse(20, 17, 3, 5, 0, 0, 7);
    else {
      c.moveTo(13, 17 + wet * 2);
      c.lineTo(24, 16);
    }
    c.stroke();
    c.restore();
    // Hand with electrodes, and drops
    c.fillStyle = '#cf9a74';
    roundRect(c, 206, 158, 36, 13, 6);
    c.fill();
    c.fillStyle = INK;
    c.fillRect(226, 156, 6, 16);
    c.fillRect(235, 157, 5, 14);
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(231, 172);
    c.bezierCurveTo(236, 214, 270, 214, 300, 204);
    c.stroke();
    c.fillStyle = '#56a5dc';
    const n = Math.round(wet * 9);
    for (let k = 0; k < n; k++) {
      const x = k < 4 ? 207 + k * 7 : 130 + ((k * 23) % 40);
      const y = k < 4 ? 151 - (k % 2) * 5 : 66 + ((k * 13) % 22);
      c.beginPath();
      c.arc(x, y, 3.2, 0, 7);
      c.fill();
    }
    // The meter
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#5d6473';
    c.lineWidth = 2;
    roundRect(c, 296, 192, 74, 32, 6);
    c.fill();
    c.stroke();
    c.fillStyle = '#56a5dc';
    c.fillRect(302, 202, 62 * wet, 12);
    if (step === 'night') {
      const d = Math.sin(Math.min(1, f) * Math.PI);
      c.fillStyle = withAlpha('#0c1230', 0.85 * Math.min(1, d * 1.6));
      c.fillRect(0, 0, W, H);
      c.fillStyle = withAlpha('#f6e9b0', Math.min(1, d * 1.6));
      c.beginPath();
      c.arc(190, 90, 26, 0, 7);
      c.fill();
      c.fillStyle = withAlpha('#0c1230', Math.min(1, d * 1.6));
      c.beginPath();
      c.arc(202, 82, 24, 0, 7);
      c.fill();
    }
    c.restore();
  }
  /** The two memories, and who is missing */
  private circuit(c: CanvasRenderingContext2D, w: number, h: number, fs: number) {
    const m = this.mind;
    c.fillStyle = '#f4f1e8';
    c.fillRect(0, 0, w, h);
    c.save();
    c.scale(w / 348, h / 236);
    const lost = (k: Who) => this.who === k;
    const box = (x: number, y: number, bw: number, bh: number, name: string, gone: boolean, colour: string) => {
      c.fillStyle = gone ? '#dcd6c8' : '#ffffff';
      c.strokeStyle = gone ? '#a39d8e' : colour;
      c.lineWidth = 2.5;
      c.setLineDash(gone ? [6, 5] : []);
      roundRect(c, x, y, bw, bh, 10);
      c.fill();
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = INK;
      c.textAlign = 'left';
      c.font = `700 ${fs}px system-ui, sans-serif`;
      c.fillText(name, x + 10, y + 6 + fs);
    };
    const bar = (x: number, y: number, long: number, a: number, b: number, colour: string, cue: 'b' | 'y') => {
      c.fillStyle = cue === 'b' ? BLUE : YELLOW;
      if (cue === 'b') c.fillRect(x, y - 6, 12, 12);
      else {
        c.beginPath();
        c.arc(x + 6, y, 6.5, 0, 7);
        c.fill();
      }
      c.fillStyle = '#e6e0d2';
      c.fillRect(x + 20, y - 6, long, 12);
      c.fillStyle = colour;
      c.fillRect(x + 20, y - 6, long * Math.min(1, a), 12);
      c.fillStyle = withAlpha(colour, 0.5);
      c.fillRect(x + 20 + long * Math.min(1, a), y - 6, long * Math.min(1 - Math.min(1, a), b), 12);
    };
    const arrow = (x0: number, y0: number, x1: number, y1: number, colour: string, stop: boolean, strong: number) => {
      c.strokeStyle = withAlpha(colour, 0.3 + 0.7 * strong);
      c.fillStyle = c.strokeStyle;
      c.lineWidth = 2 + 4 * strong;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      if (stop) {
        c.moveTo(x1 - 9, y1);
        c.lineTo(x1 + 9, y1);
      }
      c.stroke();
      if (stop) return;
      c.beginPath();
      c.moveTo(x1, y1 + 8);
      c.lineTo(x1 - 7, y1 - 4);
      c.lineTo(x1 + 7, y1 - 4);
      c.fill();
    };
    const top = Math.max(brake(m, 'b', this.who), brake(m, 'y', this.who));
    arrow(248, 86, 248, 116, SAFE, true, lost('vmpfc') ? 0 : Math.min(1, top));
    box(180, 10, 158, 76, 'vmPFC: “over”', lost('vmpfc'), SAFE);
    const s = (k: 'b' | 'y'): [number, number] => {
      const q = m.safe[k];
      const f = this.who === 'hippocampus' ? 1 : 0.12;
      return [q.kept[m.room] + f * q.kept[1 - m.room], q.today[m.room] + f * q.today[1 - m.room]];
    };
    bar(190, 46, 118, ...s('b'), SAFE, 'b');
    bar(190, 68, 118, ...s('y'), SAFE, 'y');
    box(10, 10, 148, 76, 'Hippocampus', lost('hippocampus'), '#7b4fc9');
    c.font = `${fs * 0.95}px system-ui, sans-serif`;
    c.fillStyle = INK;
    c.fillText(lost('hippocampus') ? 'where are we?' : m.room ? 'the cold room' : 'the warm room', 20, 52);
    c.fillStyle = m.room ? '#cfdde8' : '#f0e2c8';
    c.strokeStyle = '#8d8878';
    c.lineWidth = 1.5;
    if (!lost('hippocampus')) {
      c.fillRect(20, 60, 126, 16);
      c.strokeRect(20, 60, 126, 16);
    }
    c.strokeStyle = withAlpha('#7b4fc9', lost('hippocampus') ? 0.15 : 0.8);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(159, 48);
    c.lineTo(178, 48);
    c.stroke();
    box(120, 122, 218, 78, 'Amygdala: “horn!”', lost('amygdala'), FEAR);
    bar(132, 158, 174, m.fear.b, 0, FEAR, 'b');
    bar(132, 180, 174, m.fear.y, 0, FEAR, 'y');
    c.fillStyle = INK;
    c.textAlign = 'right';
    c.font = `${fs * 0.95}px system-ui, sans-serif`;
    c.fillText('pictures and horn', 112, 150);
    c.fillText('meet here', 112, 150 + fs * 1.2);
    const net = Math.max(0, ...(['b', 'y'] as const).map((k) => m.fear[k] - brake(m, k, this.who)));
    arrow(248, 201, 248, 218, FEAR, false, Math.min(1, net));
    c.textAlign = 'right';
    c.fillStyle = INK;
    c.fillText('to heart, skin, HPA axis', 234, 226);
    c.textAlign = 'left';
    c.restore();
  }
  private graph() {
    const cv = this.$('.c-graph') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', border: '--border', text: '--text', accent: '--accent', surface: '--surface' });
    const [L, T, B] = [34, 26, 22];
    const n = Math.max(8, this.plan.length);
    const slot = (w - L - 4) / n;
    const Y = (v: number) => h - B - v * (h - B - T);
    c.clearRect(0, 0, w, h);
    c.font = '12px system-ui, sans-serif';
    let room = 0;
    this.plan.forEach((s, i) => {
      if (s === 'room') room = 1 - room;
      if (!room) return;
      c.fillStyle = withAlpha('#56b4e9', 0.16);
      c.fillRect(L + i * slot, T - 8, slot + 0.5, h - B - T + 8);
    });
    for (const v of [0, 0.5, 1]) {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(L, Y(v));
      c.lineTo(w - 4, Y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(String(v * 100), L - 6, Y(v) + 4);
    }
    c.textAlign = 'left';
    c.fillStyle = pal.text;
    c.font = '600 13px system-ui, sans-serif';
    c.fillText('Sweat before the horn', L, 13);
    c.font = '12px system-ui, sans-serif';
    const wide = Math.min(30, slot * 0.7);
    let lastPic = -1;
    this.plan.forEach((s, i) => {
      const x = L + (i + 0.5) * slot;
      const list = cues(s);
      if (list.length) lastPic = i;
      if (s === 'night' || s === 'room') {
        c.strokeStyle = pal.muted;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(x, T - 4);
        c.lineTo(x, Y(0));
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = pal.muted;
        c.textAlign = 'center';
        c.fillText(s === 'night' ? 'night' : 'room', x, h - 6);
        return;
      }
      const v = this.at >= i + 1 ? this.shown[i].sweat! : this.at > i ? this.shown[i].sweat! * Math.min(1, (this.at - i) * 4) : 0;
      list.forEach((q, k) => {
        c.fillStyle = q === 'b' ? BLUE : YELLOW;
        const ww = wide / list.length;
        const y = Math.min(Y(v), Y(0) - 3);
        c.fillRect(x - wide / 2 + k * ww, y, ww, Y(0) - y);
      });
      // A small mark below: this one had a horn
      if (s.endsWith('+')) {
        c.fillStyle = FEAR;
        c.beginPath();
        c.moveTo(x - 5, h - B + 6);
        c.lineTo(x + 5, h - B + 2);
        c.lineTo(x + 5, h - B + 14);
        c.lineTo(x - 5, h - B + 10);
        c.fill();
      }
    });
    if (lastPic >= 0) {
      const x = L + (lastPic + 0.5) * slot;
      const y = Y(this.guess / 100);
      c.strokeStyle = pal.accent;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - wide / 2 - 5, y);
      c.lineTo(x + wide / 2 + 5, y);
      c.stroke();
      c.fillStyle = pal.accent;
      const room2 = w - x - wide / 2 - 8 > 70;
      c.textAlign = room2 ? 'left' : 'right';
      const at: [string, number, number] = ['your guess', room2 ? x + wide / 2 + 9 : x + wide / 2 + 5, room2 ? y + 4 : y - 7];
      c.strokeStyle = pal.surface;
      c.lineWidth = 5;
      c.lineJoin = 'round';
      c.strokeText(...at);
      c.fillText(...at);
    }
    c.textAlign = 'left';
  }
}
function icon(s: Step): string {
  const l = cues(s);
  return l.map((q) => `<span class="i ${q}" aria-hidden="true"></span>`).join('');
}

if (!customElements.get('nc-teach-a-fear')) customElements.define('nc-teach-a-fear', TeachAFearElement);
