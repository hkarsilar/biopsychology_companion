import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { blood, counted, GROUPS, HOURS, mood, people, PEOPLE, type Group, type Person } from './model';

/**
 * <nc-without-tryptophan>: a drink that lowers serotonin in the brain, five groups of volunteers, one table to fill.
 *
 * Attributes: preset (start | ssri | family | past), lab-href.
 */
export const TRYPTOPHAN_PRESETS: Record<string, Group> = { start: 'healthy', ssri: 'ssri', family: 'family', past: 'free' };
const [SERO, LOW] = ['#9a78f0', '#dc5a6a'];
const ANSWERS: [string, string, boolean][] = [
  ['Too little serotonin is the cause of depression', 'Then healthy people should have become depressed as well, and they did not, although they had just as little of it.', false],
  ['Serotonin has nothing to do with depression', 'Then nobody should have become worse. But about half of the people did who had become well with an SSRI.', false],
  ['Some people need it to stay well, but a lack of it does not make healthy people ill', 'This fits all five rows. A medicine can work through serotonin without the illness being a lack of serotonin. A headache is not a lack of paracetamol either.', true],
];

export class WithoutTryptophanElement extends SimElement {
  private group: Group = 'healthy';
  private real = true;
  private hour = 0;
  private folk: Person[] = [];
  private table = new Map<string, number>();
  private pick = -1;

  protected build(): void {
    this.html(`
      <style>
        .pick { display: grid; gap: 0.6rem; margin-bottom: 0.8rem; } .pick .l { display: block; font-size: 0.85em; color: var(--text-muted); } .c-day { height: 372px; } .say { margin: 0.7rem 0 0.9rem; min-height: 5em; } .say p { margin: 0 0 0.45rem; } .low { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1.2rem; align-items: start; } h4 { margin: 0 0 0.5rem; font-size: 1rem; } table { width: 100%; border-collapse: collapse; font-size: 0.94em; } th, td { text-align: left; padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--border); font-weight: 400; vertical-align: top; } thead th { font-size: 0.88em; color: var(--text-muted); } td { text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; } thead th + th { text-align: center; } td.on { font-weight: 700; } tr.now th { font-weight: 700; } .answers { display: grid; gap: 0.45rem; } .answers button { white-space: normal; text-align: left; justify-content: flex-start; border-radius: 12px; line-height: 1.3; } .answers .right { border-color: #2fb58a; box-shadow: 0 0 0 1px #2fb58a; } .answers .wrong { border-color: #e2654d; box-shadow: 0 0 0 1px #e2654d; } .why { margin: 0.6rem 0 0; font-size: 0.95em; }
        @container (max-width: 700px) { .low { grid-template-columns: minmax(0, 1fr); } .say { min-height: 8em; } }
      </style>
      <div class="sim" part="sim">
        ${head('A day without tryptophan', 'Twelve volunteers, one drink, and their mood until the next morning', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="step" type="button">Four hours</button><button class="reset" type="button" aria-label="Back to the morning" title="Back to the morning">↺</button></div>')}
        <div class="pick"><div><span class="l">Who are the volunteers?</span>${seg('group', 'Who are the volunteers?', GROUPS.map((g) => [g.id, g.name] as [string, string]))}</div><div><span class="l">The drink. It always tastes equally bad, and nobody knows which one it is.</span>${seg('drink', 'The drink', [['real', 'without tryptophan'], ['control', 'with tryptophan']])}</div></div>
        <canvas class="c-day" role="img"></canvas>
        <div class="caption say" aria-live="polite"></div>
        <div class="low"><div><h4>Clearly worse during the day</h4><table><thead><tr><th scope="col">12 people each</th><th scope="col">without</th><th scope="col">with</th></tr></thead><tbody>${GROUPS.map((g) => `<tr data-g="${g.id}"><th scope="row">${g.name}</th><td data-d="real">?</td><td data-d="control">?</td></tr>`).join('')}</tbody></table></div>
        <div><h4>What does the table show?</h4><div class="answers">${ANSWERS.map(([a], i) => `<button type="button" data-a="${i}">${a}</button>`).join('')}</div><p class="why" aria-live="polite"></p></div></div>
        ${footer([['Space', 'play or pause'], ['.', 'four hours'], ['R', 'back to the morning']])}
      </div>`);
    this.wireTransport();
    this.onRadio('group', (v) => {
      this.group = v as Group;
      this.fresh();
    });
    this.onRadio('drink', (v) => {
      this.real = v === 'real';
      this.fresh();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b) =>
      b.addEventListener('click', () => {
        this.pick = Number(b.dataset.a);
        this.sync();
      }),
    );
    this.on('.png', 'click', () => this.savePng([this.$('.c-day') as HTMLCanvasElement], 'A day without tryptophan', 'without-tryptophan.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(TRYPTOPHAN_PRESETS).find((k) => TRYPTOPHAN_PRESETS[k] === this.group) ?? 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.group = TRYPTOPHAN_PRESETS[name] ?? 'healthy';
    this.real = true;
    this.setRadio('group', this.group);
    this.setRadio('drink', 'real');
    this.fresh();
  }
  private fresh() {
    this.folk = people(this.group, this.real, 40 + 13 * GROUPS.findIndex((g) => g.id === this.group) + (this.real ? 0 : 7));
    this.hour = 0;
    this.pause();
    this.sync();
  }
  reset(): void {
    this.fresh();
  }
  stepOnce(): void {
    this.pause();
    this.go(this.hour >= HOURS ? 0 : (Math.floor(this.hour / 4 + 0.001) + 1) * 4);
  }
  private go(h: number) {
    this.hour = Math.min(HOURS, h);
    if (this.hour >= HOURS) this.table.set(`${this.group} ${this.real ? 'real' : 'control'}`, counted(this.folk));
    this.sync();
  }
  protected onPlayState(): void {
    if (this.playing && this.hour >= HOURS) this.hour = 0;
    if (this.playing && this.reducedMotion) {
      this.playing = false;
      super.onPlayState();
      this.go(HOURS);
      return;
    }
    super.onPlayState();
    if (this.folk.length) this.sync();
  }
  protected tick(dt: number): void {
    const old = Math.floor(this.hour);
    const h = this.hour + dt * 3.2;
    if (h >= HOURS) {
      this.go(HOURS);
      this.pause();
    } else if (Math.floor(h) !== old) this.go(h);
    else {
      this.hour = h;
      this.render();
    }
  }

  private words(): string {
    const g = GROUPS.find((x) => x.id === this.group)!;
    const h = this.hour;
    if (h === 0) return `<p><strong>${g.name}:</strong> ${g.about}. ${this.table.size ? 'What do you expect?' : 'The brain makes serotonin from tryptophan, a part of the protein that we eat. This drink contains all the other parts, but no tryptophan. Think first: how many of the twelve will feel clearly worse in the afternoon? Then press “Play”.'}</p>`;
    if (h < HOURS) {
      const b = Math.round(blood(h, this.real));
      return `<p><strong>${(8 + Math.floor(h)) % 24}:00.</strong> ${this.real ? (h < 11 ? `There is ${b}% of the tryptophan left in the blood, and the brain can make less and less serotonin.` : 'In the evening there is a normal meal, and the tryptophan comes back.') : 'The drink contains tryptophan, so nothing is missing.'}</p>`;
    }
    const n = counted(this.folk);
    const seen = (id: Group) => this.table.has(`${id} real`);
    const res = !this.real ? 'Nobody became clearly worse. So it is not the bad taste, and not the long day in the hospital.' : n === 0 ? 'Nobody became clearly worse, although the brain had very little serotonin to work with. If depression were simply a lack of serotonin, they should all be depressed now.' : `${n === 1 ? 'One person' : `${n} of 12`} became clearly worse, and by the next morning it was over.${this.group === 'ssri' ? ' Their improvement needed serotonin.' : this.group === 'nora' ? ' These people had become well in another way, and could do without the serotonin.' : this.group === 'free' ? ' Something of the illness is still there, even when one feels well.' : ''}`;
    return `<p><strong>The next morning.</strong> ${res}</p><p>${seen('healthy') && seen('ssri') ? 'You have seen the two most important groups. Which sentence below fits the whole table?' : seen('healthy') ? 'Now take people who have become well with an SSRI.' : 'Compare them with healthy people.'}</p>`;
  }
  private sync() {
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.root.querySelectorAll<HTMLElement>('tbody tr').forEach((r) => {
      r.classList.toggle('now', r.dataset.g === this.group);
      r.querySelectorAll<HTMLElement>('td').forEach((d) => {
        const v = this.table.get(`${r.dataset.g} ${d.dataset.d}`);
        d.textContent = v === undefined ? '?' : String(v);
        d.classList.toggle('on', v !== undefined);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b, i) => {
      b.classList.toggle('right', i === this.pick && ANSWERS[i][2]);
      b.classList.toggle('wrong', i === this.pick && !ANSWERS[i][2]);
    });
    const ready = this.table.has('healthy real') && this.table.has('ssri real');
    this.text('.why', this.pick < 0 ? '' : `${ANSWERS[this.pick][2] ? 'Yes. ' : 'No. '}${ready ? ANSWERS[this.pick][1] : 'But do not believe it yet: first test healthy people, and people who have become well with an SSRI.'}`);
    const worse = this.folk.filter((p) => p.start - mood(p, this.hour) >= 8).length;
    this.$('.c-day').setAttribute('aria-label', `At ${(8 + Math.floor(this.hour)) % 24}:00: ${Math.round(blood(this.hour, this.real))}% of the tryptophan in the blood, and ${worse} of 12 people feel clearly worse than in the morning.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-day') as HTMLCanvasElement;
    if (!cv.offsetWidth || !this.folk.length) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', soft: '--surface-2', border: '--border' });
    c.clearRect(0, 0, w, h);
    const small = w < 560;
    const [L, R] = [12, w - 12];
    const X = (t: number) => L + (t / HOURS) * (R - L);
    const lane = (top: number, bottom: number) => {
      c.fillStyle = withAlpha(pal.soft, 0.75);
      roundRect(c, L, top, R - L, bottom - top, 8);
      c.fill();
    };
    const [t1, b1, t2, b2] = [28, 88, 116, h - 92];
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('Tryptophan in the blood', L, 19);
    c.textAlign = 'right';
    c.fillText(`${Math.round(blood(this.hour, this.real))}%`, R, 19);
    c.textAlign = 'left';
    c.fillText(small ? 'Mood of each of the 12 people' : 'Mood of each of the 12 people (high = good)', L, t2 - 9);
    lane(t1, b1);
    lane(t2, b2);
    const Y1 = (v: number) => b1 - 4 - (v / 125) * (b1 - t1 - 8);
    const Y2 = (v: number) => b2 - 6 - ((v - 12) / 82) * (b2 - t2 - 12);
    c.strokeStyle = pal.muted;
    c.setLineDash([2, 5]);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(L, Y1(100));
    c.lineTo(R, Y1(100));
    c.stroke();
    c.setLineDash([]);
    const trace = (f: (t: number) => number, col: string, lw: number) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineJoin = 'round';
      c.beginPath();
      for (let t = 0; t < this.hour; t += 0.25) t ? c.lineTo(X(t), f(t)) : c.moveTo(X(0), f(0));
      c.lineTo(X(this.hour), f(this.hour));
      c.stroke();
    };
    trace((t) => Y1(blood(t, this.real)), SERO, 3);
    const down = this.folk.map((p) => p.worse && p.start - mood(p, this.hour) >= 8);
    // A person who got worse keeps the colour, also when it is over
    const was = this.folk.map((p) => p.worse && this.hour > 5);
    this.folk.forEach((p, i) => !was[i] && trace((t) => Y2(mood(p, t)), withAlpha(pal.text, 0.42), 1.6));
    this.folk.forEach((p, i) => was[i] && trace((t) => Y2(mood(p, t)), LOW, 2.6));
    this.folk.forEach((p, i) => {
      c.fillStyle = was[i] ? LOW : pal.text;
      c.beginPath();
      c.arc(X(this.hour), Y2(mood(p, this.hour)), was[i] ? 4 : 3, 0, 7);
      c.fill();
    });
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (let t = 0; t <= 24; t += small ? 6 : 4) c.fillText(`${(8 + t) % 24}:00`, Math.max(L + 15, Math.min(R - 15, X(t))), b2 + 17);
    // The twelve faces: the mouth follows the mood
    const r = Math.min(17, (R - L) / PEOPLE / 2 - 2);
    this.folk.forEach((p, i) => {
      const x = L + ((i + 0.5) / PEOPLE) * (R - L);
      const y = h - 34;
      c.fillStyle = down[i] ? withAlpha(LOW, 0.24) : pal.soft;
      c.strokeStyle = down[i] ? LOW : pal.muted;
      c.lineWidth = down[i] ? 2.4 : 1.4;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.stroke();
      c.fillStyle = pal.text;
      for (const q of [-1, 1]) {
        c.beginPath();
        c.arc(x + q * r * 0.36, y - r * 0.2, Math.max(1.2, r * 0.1), 0, 7);
        c.fill();
      }
      const curve = ((mood(p, this.hour) - 56) / 34) * r * 0.5;
      c.strokeStyle = pal.text;
      c.lineWidth = Math.max(1.3, r * 0.11);
      c.beginPath();
      c.moveTo(x - r * 0.42, y + r * 0.4 - curve * 0.4);
      c.quadraticCurveTo(x, y + r * 0.4 + curve, x + r * 0.42, y + r * 0.4 - curve * 0.4);
      c.stroke();
    });
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-without-tryptophan')) customElements.define('nc-without-tryptophan', WithoutTryptophanElement);
