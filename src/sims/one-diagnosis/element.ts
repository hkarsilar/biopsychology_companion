import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { bits, code, core, count, EMPTY, meets, NEED, same, shared, SYMPTOMS, turn, WAYS, type Person } from './model';

/**
 * <nc-one-diagnosis>: give two people their symptoms, and see how little they need to share.
 *
 * Attributes: preset (start | alike | far), lab-href.
 */
export const DIAGNOSIS_PRESETS: Record<string, [Person, Person]> = {
  start: [[1, 0, 1, 1, 0, 1, 0, 1, 0], EMPTY],
  alike: [
    [1, 1, 1, 1, 0, 1, 0, 1, 0],
    [1, 1, 1, 1, 0, 1, 0, 1, 0],
  ],
  far: [
    [1, 0, 1, 1, 1, 1, 0, 0, 0],
    [0, 1, 2, 0, 0, 0, 1, 1, 1],
  ],
};
const NAMES = ['Noor', 'Daan'];

export class OneDiagnosisElement extends SimElement {
  private who: [Person, Person] = [EMPTY, EMPTY];
  private r = rng(20);

  protected build(): void {
    const cell = (k: number, i: number) => `<button type="button" class="s" data-k="${k}" data-i="${i}"><span class="visually-hidden">${NAMES[k]}, ${SYMPTOMS[i].name}: </span><span class="t"></span></button>`;
    this.html(`
      <style>
        .grid { display: grid; grid-template-columns: minmax(0, 1fr) 7.2rem minmax(0, 1fr); gap: 0.4rem 0.6rem; align-items: stretch; } .grid > .h { font-weight: 700; padding: 0 0.3rem; } .grid > .h small { display: block; font-weight: 500; color: var(--text-muted); line-height: 1.35; min-height: 2.8em; } .grid > .h.ok small { color: var(--text); } .mid { display: flex; flex-direction: column; justify-content: center; text-align: center; font-weight: 650; border-radius: 8px; line-height: 1.2; padding: 0.15rem; position: relative; } .mid small { font-weight: 500; color: var(--text-muted); font-size: 0.8em; } .mid.both { background: var(--accent-soft); box-shadow: inset 0 0 0 1.5px var(--accent); } .mid.other { background: none; box-shadow: inset 0 0 0 1.5px var(--accent); } .s { white-space: normal; justify-content: center; text-align: center; border-radius: 10px; min-height: 2.6rem; padding: 0.3rem 0.5rem; line-height: 1.2; font-weight: 500; color: var(--text-muted); } .s.yes { background: var(--accent-soft); border-color: var(--accent); color: var(--text); font-weight: 650; } .do { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.9rem 0 0.4rem; } .ways { margin: 1rem 0 0.2rem; font-size: 0.95rem; } .c-ways { height: 150px; border: 0; background: none; border-radius: 0; } .say { margin: 0.8rem 0 0; min-height: 5em; } .say p { margin: 0 0 0.4rem; }
        @container (max-width: 560px) { .grid { grid-template-columns: minmax(0, 1fr) 5.2rem minmax(0, 1fr); gap: 0.3rem 0.35rem; } .s { font-size: 0.88em; padding: 0.25rem; } .mid { font-size: 0.88em; } .grid > .h small { min-height: 5.4em; font-size: 0.88em; } .c-ways { height: 230px; } }
      </style>
      <div class="sim" part="sim">
        ${head('One diagnosis, two people', 'Nine symptoms of a depressive episode. Press a field to change it', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="grid"><div class="h h0">${NAMES[0]}<small></small></div><div></div><div class="h h1">${NAMES[1]}<small></small></div>${SYMPTOMS.map((s, i) => `${cell(0, i)}<div class="mid" data-m="${i}">${s.name}${s.core ? '<small>one of the first two is a must</small>' : ''}</div>${cell(1, i)}`).join('')}</div>
        <div class="do"><button type="button" class="another">Somebody else with the same diagnosis</button><button type="button" class="clear">Empty both</button></div>
        <div class="caption say" aria-live="polite"></div>
        <h4 class="ways">All ${WAYS.length} ways to this diagnosis</h4><canvas class="c-ways" role="img"></canvas>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.root.querySelectorAll<HTMLButtonElement>('.s').forEach((b) =>
      b.addEventListener('click', () => {
        const k = Number(b.dataset.k) as 0 | 1;
        this.who[k] = turn(this.who[k], Number(b.dataset.i));
        this.sync();
      }),
    );
    this.on('.another', 'click', () => {
      const n = WAYS[Math.floor(this.r() * WAYS.length)];
      this.who[1] = SYMPTOMS.map((s, i) => ((n >> i) & 1 ? 1 + Math.floor(this.r() * s.forms.length) : 0));
      this.sync();
    });
    this.on('.clear', 'click', () => {
      this.who = [EMPTY, EMPTY];
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-ways') as HTMLCanvasElement], 'All ways to one diagnosis', 'one-diagnosis.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: shared(...this.who) === 1 ? 'far' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const [a, b] = DIAGNOSIS_PRESETS[name] ?? DIAGNOSIS_PRESETS.start;
    this.who = [[...a], [...b]];
    this.sync();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}
  protected tick(): void {
    this.pause();
  }

  private verdict(p: Person): string {
    const n = count(p);
    if (meets(p)) return `${n} of 9. This counts as a depressive episode.`;
    if (n >= NEED) return `${n} of 9, but neither low mood nor loss of interest. It does not count.`;
    return n ? `${n} of 9. ${core(p) ? `${NEED - n} more needed.` : 'Not enough yet.'}` : 'No symptoms yet.';
  }
  private words(): string {
    const [a, b] = this.who;
    if (!(meets(a) && meets(b))) {
      const open = [0, 1].filter((k) => !meets(this.who[k])).map((k) => NAMES[k]);
      return `<p><strong>Your task:</strong> give both people the diagnosis, and let them share <em>as few symptoms as possible</em>. Still open: ${open.join(' and ')}.</p><p>A person needs five of the nine, nearly every day for at least two weeks, and has to suffer from it. Some symptoms have two opposite forms. Press again to change.</p>`;
    }
    const n = shared(a, b);
    const f = same(a, b);
    if (n === 1 && f === 0) return '<p><strong>One symptom in common, and even that one is the opposite.</strong> Both have the same word in their file, and they would hardly recognise each other in it.</p><p>None at all is not possible: five and five are ten, and there are only nine.</p>';
    if (n === 1) {
      const only = SYMPTOMS.findIndex((_, i) => a[i] && b[i]);
      return `<p><strong>One symptom in common. Fewer is not possible,</strong> because five and five are ten, and there are only nine.</p><p>${SYMPTOMS[only].forms.length > 1 ? 'And this one has two forms. Press it once more for one of them.' : 'Can you make the one that they share a symptom with two opposite forms?'}</p>`;
    }
    return `<p><strong>The same diagnosis, and ${n} symptoms in common${n > f ? `, ${n - f} of them in opposite forms` : ''}.</strong> ${n > 5 ? 'These two are very alike. Most pairs are not.' : 'Can you do it with fewer?'}</p>`;
  }
  private sync() {
    const [a, b] = this.who;
    this.root.querySelectorAll<HTMLButtonElement>('.s').forEach((q) => {
      const k = Number(q.dataset.k);
      const i = Number(q.dataset.i);
      const v = this.who[k][i];
      q.classList.toggle('yes', v > 0);
      q.setAttribute('aria-pressed', String(v > 0));
      const t = q.querySelector('.t')!;
      const s = v ? SYMPTOMS[i].forms[v - 1] : 'no';
      if (t.textContent !== s) t.textContent = s;
    });
    this.root.querySelectorAll<HTMLElement>('.mid').forEach((m, i) => {
      m.classList.toggle('both', a[i] > 0 && a[i] === b[i]);
      m.classList.toggle('other', a[i] > 0 && b[i] > 0 && a[i] !== b[i]);
    });
    [0, 1].forEach((k) => {
      this.text(`.h${k} small`, this.verdict(this.who[k]));
      this.$(`.h${k}`).classList.toggle('ok', meets(this.who[k]));
    });
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const at = this.who.map((p, k) => (meets(p) ? `${NAMES[k]} is number ${WAYS.indexOf(code(p)) + 1}` : `${NAMES[k]} is not among them`));
    this.$('.c-ways').setAttribute('aria-label', `All ${WAYS.length} patterns of five to nine symptoms that count as a depressive episode, as small squares of nine fields. ${at.join('. ')}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-ways') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', accent: '--accent', surface: '--surface' });
    c.clearRect(0, 0, w, h);
    // The largest fields for which all patterns, with a gap between the groups, still fit
    const cells = WAYS.length + 4;
    let size = 26;
    while (size > 9 && Math.ceil(cells / Math.floor(w / size)) * size > h - 24) size -= 0.5;
    const cols = Math.floor(w / size);
    const u = (size - 5) / 3;
    const mine = this.who.map((p) => (meets(p) ? code(p) : -1));
    const tags: { x: number; y: number; name: string }[] = [];
    let at = 0;
    WAYS.forEach((n, k) => {
      if (k && bits(n) !== bits(WAYS[k - 1])) at++;
      const x = (at % cols) * size;
      const y = 22 + Math.floor(at / cols) * size;
      at++;
      const hit = mine.indexOf(n);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = (n >> i) & 1 ? (hit >= 0 ? pal.accent : withAlpha(pal.text, 0.62)) : withAlpha(pal.text, 0.12);
        c.fillRect(x + 1 + (i % 3) * u, y + 1 + Math.floor(i / 3) * u, u - 0.8, u - 0.8);
      }
      if (hit >= 0) {
        c.strokeStyle = pal.accent;
        c.lineWidth = 2;
        c.strokeRect(x - 1, y - 1, size - 2.5, size - 2.5);
        tags.push({ x: x + size / 2, y: y - 5, name: mine[0] === mine[1] ? 'both' : NAMES[hit] });
      }
    });
    c.font = '700 13px system-ui, sans-serif';
    c.lineJoin = 'round';
    for (const t of tags) {
      const tw = c.measureText(t.name).width / 2 + 3;
      const x = Math.max(tw, Math.min(w - tw, t.x));
      c.textAlign = 'center';
      c.strokeStyle = pal.surface;
      c.lineWidth = 5;
      c.strokeText(t.name, x, t.y);
      c.fillStyle = pal.text;
      c.fillText(t.name, x, t.y);
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-one-diagnosis')) customElements.define('nc-one-diagnosis', OneDiagnosisElement);
