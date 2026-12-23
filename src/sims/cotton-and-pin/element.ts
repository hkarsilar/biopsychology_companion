import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, roundRect, withAlpha } from '../shared/canvas';
import { broken, drawPerson, drawRoute, FIG_H, FIG_W, PAIN, route, spotAt, SPOTS, TOUCH, type Sense, type Side, type Spot } from '../shared/pathways';
import { CASES, reply, SIDES, test, type Case, type Place } from './model';

/**
 * <nc-cotton-and-pin>: test touch and pain at eight places, and find out where the way to the brain is interrupted.
 *
 * Attributes: preset (start | back | middle | medulla | quiz), lab-href.
 */
export const PIN_PRESETS: Record<string, { quiz: boolean; place?: Place }> = {
  start: { quiz: false },
  back: { quiz: false, place: 'back' },
  middle: { quiz: false, place: 'middle' },
  medulla: { quiz: false, place: 'medulla' },
  quiz: { quiz: true },
};
const LABEL: Record<Spot, string> = { face: 'Face', hand: 'Hand', trunk: 'Belly', foot: 'Foot' };
const NEED = 4;

export class CottonAndPinElement extends SimElement {
  private quiz = false;
  private it: Case | null = null;
  private done = new Set<string>();
  private last: { spot: Spot; side: Side; sense: Sense } | null = null;
  private wrong = new Set<Place>();
  private solved = false;
  private queue: Case[] = [];
  private tally = { found: 0, tests: 0 };

  protected build(): void {
    const th = (q: string) => `<th scope="col">${q}, right</th><th scope="col">${q}, left</th>`;
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 0.9rem; } .c-body { aspect-ratio: ${FIG_W} / ${FIG_H}; border-radius: 12px; cursor: pointer; } .side { min-width: 0; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin: 0.6rem 0; align-items: center; } .say { min-height: 7em; margin: 0.6rem 0; } table { width: 100%; border-collapse: collapse; font-size: 0.9em; table-layout: fixed; } th, td { padding: 0.25rem; border-bottom: 1px solid var(--border); font-weight: 500; text-align: center; } tbody th { text-align: left; } td button { width: 100%; min-width: 0; padding: 0.2rem; } td button.no { background: var(--surface); border-style: dashed; } .sites { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 0.4rem; } .sites button { white-space: normal; text-align: left; justify-content: flex-start; } .sites button.no { text-decoration: line-through; } .sites button.yes { border-color: var(--good); } .tally { color: var(--text-muted); font-size: 0.92em; }
        @container (max-width: 640px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Cotton and pin', 'Two tests that cost nothing, and tell you where the damage is.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="bar">${seg('mode', 'What do you want to do?', [['make', 'Make the damage'], ['find', 'Find the damage']])}<button type="button" class="next" hidden>Next patient</button><span class="tally"></span></div>
        <div class="two"><canvas class="c-body" role="img"></canvas><div class="side">
          <div class="caption say" aria-live="polite"></div>
          <table><thead><tr><td></td>${th('Cotton')}${th('Pin')}</tr></thead><tbody>${SPOTS.map((s) => `<tr><th scope="row">${LABEL[s]}</th>${(['touch', 'pain'] as const).map((q) => SIDES.map((d) => `<td><button type="button" data-k="${s}-${d}-${q}"></button></td>`).join('')).join('')}</tr>`).join('')}</tbody></table>
          <div class="bar"><button type="button" class="all">Test everything</button></div>
          <div class="sites" role="group" aria-label="Where is the damage?">${CASES.map((c) => `<button type="button" data-at="${c.id}">${c.name}</button>`).join('')}</div>
        </div></div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('mode', (v) => this.enter({ quiz: v === 'find' }));
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((b) =>
      b.addEventListener('click', () => {
        const [spot, side, sense] = b.dataset.k!.split('-') as [Spot, Side, Sense];
        this.probe(spot, side, sense);
      }),
    );
    this.root.querySelectorAll<HTMLElement>('[data-at]').forEach((b) => b.addEventListener('click', () => this.point(b.dataset.at as Place)));
    this.on('.all', 'click', () => {
      for (const s of SPOTS) for (const d of SIDES) for (const q of ['touch', 'pain'] as const) this.done.add(`${s}-${d}-${q}`);
      this.last = null;
      this.sync();
    });
    this.on('.next', 'click', () => {
      this.deal();
      this.sync();
    });
    // On the picture: the first tap is the cotton, the second one the pin
    this.on('.c-body', 'click', (e) => {
      const ev = e as MouseEvent;
      const r = this.$('.c-body').getBoundingClientRect();
      const [x, y] = [((ev.clientX - r.left) / r.width) * FIG_W, ((ev.clientY - r.top) / r.height) * FIG_H];
      let best: { s: Spot; d: Side; q: number } | null = null;
      for (const s of SPOTS)
        for (const d of SIDES) {
          const p = spotAt(s, d);
          const q = Math.hypot(p[0] - x, p[1] - y);
          if (q < 48 && (!best || q < best.q)) best = { s, d, q };
        }
      if (best) this.probe(best.s, best.d, this.done.has(`${best.s}-${best.d}-touch`) ? 'pain' : 'touch');
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-body') as HTMLCanvasElement], this.it && (!this.quiz || this.solved) ? this.it.name : 'Cotton and pin', 'cotton-and-pin.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.quiz ? 'quiz' : this.it && this.it.id in PIN_PRESETS ? this.it.id : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.enter(PIN_PRESETS[name] ?? PIN_PRESETS.start);
  }
  reset(): void {
    this.enter({ quiz: this.quiz });
  }
  stepOnce(): void {}
  protected tick(): void {}
  private enter(p: { quiz: boolean; place?: Place }) {
    this.quiz = p.quiz;
    this.done.clear();
    this.wrong.clear();
    this.solved = false;
    this.last = null;
    if (this.quiz) this.deal();
    else {
      this.it = null;
      if (p.place) this.point(p.place);
    }
    this.sync();
  }
  private deal() {
    if (!this.queue.length) this.queue = [...CASES].sort(() => Math.random() - 0.5);
    this.it = this.queue.pop()!;
    this.done.clear();
    this.wrong.clear();
    this.solved = false;
    this.last = null;
  }
  private probe(spot: Spot, side: Side, sense: Sense) {
    if (this.quiz && !this.solved) this.tally.tests++;
    this.done.add(`${spot}-${side}-${sense}`);
    this.last = { spot, side, sense };
    this.sync();
  }
  private point(p: Place) {
    if (!this.quiz) {
      this.it = CASES.find((c) => c.id === p)!;
      this.last = null;
      for (const s of SPOTS) for (const d of SIDES) for (const q of ['touch', 'pain'] as const) this.done.add(`${s}-${d}-${q}`);
    } else if (!this.solved && this.done.size >= NEED) {
      this.last = null;
      if (p === this.it!.id) {
        this.solved = true;
        this.tally.found++;
      } else this.wrong.add(p);
    }
    this.sync();
  }

  private words(): string {
    const c = this.it;
    const said = this.last ? `<strong>${this.last.sense === 'touch' ? 'Cotton' : 'Pin'}, ${this.last.side === 'R' ? 'right' : 'left'} ${LABEL[this.last.spot].toLowerCase()}:</strong> ${reply(c, this.last.spot, this.last.side, this.last.sense)} ` : '';
    if (!this.quiz) return c ? `${said || `<strong>${c.name}.</strong> `}${c.why}` : `${said}${said ? '' : '<strong>This person is healthy.</strong> '}Blue is the way of touch, orange the way of pain. Choose a place below and damage it.`;
    if (this.solved) return `<strong>Yes: ${c!.name.toLowerCase().replace('s1', 'S1')}.</strong> ${c!.why}`;
    if (said) return `${said}${this.done.size < NEED ? '' : 'Where is the damage?'}`;
    if (this.wrong.size) return '<strong>That would look different.</strong> Compare: is it one side or both? The cotton, the pin, or both? And what about the face?';
    return `<strong>${c!.story}</strong> Tap a place on the person: the first tap is the cotton, the second one the pin. Or use the table.`;
  }
  private sync() {
    this.setRadio('mode', this.quiz ? 'find' : 'make');
    this.$('.next').hidden = !(this.quiz && this.solved);
    this.text('.tally', this.quiz && this.tally.found ? `${this.tally.found} found, with ${this.tally.tests} single tests` : '');
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => {
      const [spot, side, sense] = b.dataset.k!.split('-') as [Spot, Side, Sense];
      const f = this.done.has(b.dataset.k!) ? test(this.it, spot, side, sense) : null;
      const word = f === null ? '?' : f === 'yes' ? (sense === 'touch' ? 'soft' : 'sharp') : f === 'vague' ? 'somewhere' : 'nothing';
      const w2 = f === 'no' && sense === 'pain' && test(this.it, spot, side, 'touch') === 'yes' ? 'not sharp' : word;
      b.textContent = w2;
      b.className = f === 'no' || f === 'vague' ? 'no' : '';
      b.setAttribute('aria-label', `${w2 === '?' ? '? Test' : w2 + ':'} ${sense === 'touch' ? 'cotton' : 'pin'}, ${side === 'R' ? 'right' : 'left'} ${LABEL[spot].toLowerCase()}`);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-at]').forEach((b) => {
      const id = b.dataset.at as Place;
      b.className = this.wrong.has(id) ? 'no' : this.quiz && this.solved && id === this.it!.id ? 'yes' : '';
      b.setAttribute('aria-pressed', String(!this.quiz && this.it?.id === id));
      b.disabled = this.quiz && (this.done.size < NEED || this.wrong.has(id) || (this.solved && id !== this.it!.id));
    });
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const open = !this.quiz || this.solved;
    this.$('.c-body').setAttribute('aria-label', `A person from the front, the right side is on the left of the picture. ${open ? (this.it ? `Damaged: ${this.it.name.toLowerCase()}.` : 'The ways of touch and pain are drawn, and nothing is damaged.') : 'The damage is hidden.'} All findings are in the table.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / FIG_W;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#dfe7ec';
    c.fillRect(0, 0, FIG_W, FIG_H);
    drawPerson(c);
    const open = !this.quiz || this.solved;
    if (open) {
      const all: { spot: Spot; side: Side; sense: Sense }[] = [];
      for (const spot of SPOTS) for (const side of SIDES) for (const sense of ['touch', 'pain'] as const) all.push({ spot, side, sense });
      const lost = this.it ? all.filter((q) => test(this.it, q.spot, q.side, q.sense) !== 'yes') : [];
      // Healthy ways are pale. Broken ones are strong up to the break, and dashed after it.
      for (const q of all) if (!lost.includes(q)) drawRoute(c, route(q.spot, q.side, q.sense), withAlpha(q.sense === 'touch' ? TOUCH : PAIN, this.it ? 0.28 : 0.6), this.it ? 1.6 : 2.4);
      for (const q of lost) {
        const r = route(q.spot, q.side, q.sense);
        const at = broken(r, this.it!.hits);
        const col = q.sense === 'touch' ? TOUCH : PAIN;
        drawRoute(c, r, col, 3.6, 0, Math.max(0.001, at));
        if (at < r.length - 1) {
          c.setLineDash([2, 7]);
          drawRoute(c, r, withAlpha(col, 0.75), 2.2, at, r.length - 1);
          c.setLineDash([]);
        }
      }
      for (const [x, y, r] of this.it?.marks ?? []) {
        c.fillStyle = 'rgba(200, 22, 40, 0.82)';
        c.strokeStyle = '#fff';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(x - r * 0.45, y - r * 0.45);
        c.lineTo(x + r * 0.45, y + r * 0.45);
        c.moveTo(x + r * 0.45, y - r * 0.45);
        c.lineTo(x - r * 0.45, y + r * 0.45);
        c.stroke();
      }
    }
    // Findings: a circle for the cotton, a triangle for the pin
    for (const spot of SPOTS)
      for (const side of SIDES) {
        const [x, y] = spotAt(spot, side);
        const out = side === 'R' ? -1 : 1;
        const [dx, dy] = spot === 'face' ? [out * 24, 6] : spot === 'hand' ? [out * 22, 8] : spot === 'trunk' ? [out * 8, 0] : [out * 32, -6];
        (['touch', 'pain'] as const).forEach((sense, i) => {
          const f = this.done.has(`${spot}-${side}-${sense}`) ? test(this.it, spot, side, sense) : null;
          const [cx, cy] = [x + dx, y + dy + (i ? 13 : -13)];
          const now = this.last && this.last.spot === spot && this.last.side === side && this.last.sense === sense;
          const col = sense === 'touch' ? TOUCH : PAIN;
          c.beginPath();
          if (i === 0) c.arc(cx, cy, 9, 0, 7);
          else {
            c.moveTo(cx, cy - 10);
            c.lineTo(cx + 10.5, cy + 8);
            c.lineTo(cx - 10.5, cy + 8);
            c.closePath();
          }
          c.fillStyle = f === 'yes' ? col : f === 'vague' ? withAlpha(col, 0.45) : '#fff';
          c.strokeStyle = f === null ? '#8a94a3' : col;
          c.lineWidth = now ? 4.5 : 2;
          c.fill();
          c.stroke();
          if (f === 'no') {
            c.beginPath();
            c.moveTo(cx - 12, cy + 10);
            c.lineTo(cx + 12, cy - 10);
            c.lineWidth = 2.6;
            c.strokeStyle = '#1d2433';
            c.stroke();
          }
        });
      }
    const fs = Math.max(14.5, 11.5 / z);
    c.font = `600 ${fs}px system-ui, sans-serif`;
    c.fillStyle = '#233043';
    c.fillText('right', 10, 24);
    c.textAlign = 'right';
    c.fillText('left', FIG_W - 10, 24);
    c.textAlign = 'left';
    // What the marks mean
    const y0 = FIG_H - 20;
    c.fillStyle = 'rgba(255, 255, 255, 0.88)';
    roundRect(c, 6, y0 - 60 - fs * 0.4, fs * 5.6 + 24, 74 + fs * 0.4, 9);
    c.fill();
    c.fillStyle = TOUCH;
    c.beginPath();
    c.arc(20, y0 - 44, 7, 0, 7);
    c.fill();
    c.fillStyle = PAIN;
    c.beginPath();
    c.moveTo(20, y0 - 27);
    c.lineTo(28, y0 - 13);
    c.lineTo(12, y0 - 13);
    c.fill();
    c.strokeStyle = '#1d2433';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(12, y0 + 9);
    c.lineTo(28, y0 - 3);
    c.stroke();
    c.fillStyle = '#233043';
    c.fillText('cotton', 35, y0 - 39);
    c.fillText('pin', 35, y0 - 15);
    c.fillText('not felt', 35, y0 + 8);
    c.restore();
  }
}

if (!customElements.get('nc-cotton-and-pin')) customElements.define('nc-cotton-and-pin', CottonAndPinElement);
