import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { audible, category, clamp, FREQS, MAX_DB, missing, PRESETS, say, SENTENCES, SPEECH, threshold, through, type Loss } from './model';

/**
 * <nc-speech-banana>: an audiogram you can bend, with the sounds of speech on it.
 *
 * Attributes: preset, lab-href.
 */

const niceHz = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : `${hz}`);

export class SpeechBananaElement extends SimElement {
  private loss: Loss = { ...PRESETS.normal! };

  protected build(): void {
    this.html(/* html */ `
      <style>
        .c-gram { aspect-ratio: 1.9; }
        .say { min-height: 4.4em; margin-top: 0.6rem; }
        .heard { font-family: var(--font-mono); background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.6rem 0.7rem; margin-top: 0.6rem; }
        .heard p { margin: 0.1rem 0; }
        .heard .said { color: var(--text-muted); }
        .heard p > span:first-child { display: inline-block; width: 4rem; color: var(--text-muted); font-size: var(--step--1); }
        .heard .out { color: var(--text); }
        .heard .got { margin-bottom: 0.5rem; }
        .dials { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.4rem 0.9rem; }
        @container (max-width: 620px) { .c-gram { aspect-ratio: 1.15; } .dials { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      </style>
      <div class="sim" part="sim">
        ${head('What a hearing loss takes away', 'The quietest sound an ear can hear, at each frequency, with the sounds of speech on the same chart.', '<div class="transport"><button class="reset" type="button" aria-label="Back to a healthy ear" title="Back to a healthy ear">↺</button></div>')}
        <figure><canvas class="c-gram" role="img" aria-label="An audiogram with the speech sounds plotted on it"></canvas><figcaption>Louder is further down, the way an audiogram is always drawn. A sound is heard when it sits below the line.</figcaption></figure>
        <div class="heard">
          ${SENTENCES.map((s, i) => `<p class="said"><span>said</span>${s}</p><p class="got got-${i}"><span>heard</span><span class="out"></span></p>`).join('')}
        </div>
        <div class="controls">
          <div>${seg('preset', 'A ready-made ear', [
            ['normal', 'Healthy'],
            ['age', 'Age'],
            ['noise', 'Noise'],
            ['conductive', 'Middle ear'],
            ['severe', 'Severe'],
          ])}</div>
        </div>
        <div class="controls dials">
          ${FREQS.map((f) => `<div>${slider(`f${f}`, `${niceHz(f)} Hz`, 0, MAX_DB, 5)}</div>`).join('')}
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'back to a healthy ear']])}
      </div>`);
    this.wireTransport();
    this.onRadio('preset', (v) => this.applyPreset(v));
    for (const f of FREQS) this.onRange(`f${f}`, (v) => this.set(f, v));
    this.applyPreset(this.getAttribute('preset') ?? 'normal');
  }

  applyPreset(name: string): void {
    this.loss = { ...(PRESETS[name] ?? PRESETS.normal!) };
    this.sync();
  }

  reset(): void {
    this.applyPreset('normal');
  }

  stepOnce(): void {
    this.render();
  }

  protected tick(): void {
    // nothing moves on its own here
  }

  private set(f: number, db: number): void {
    this.loss = { ...this.loss, [f]: clamp(db, 0, MAX_DB) };
    this.sync();
  }

  private sync(): void {
    for (const f of FREQS) this.setRange(`f${f}`, this.loss[f] ?? 0, `${this.loss[f] ?? 0} dB`);
    const match = Object.keys(PRESETS).find((k) => FREQS.every((f) => PRESETS[k]![f] === this.loss[f]));
    this.setRadio('preset', match ?? '');
    SENTENCES.forEach((s, i) => this.text(`.got-${i} .out`, through(s, this.loss)));
    this.text('.say', say(this.loss));
    this.announce(`${category(this.loss)}. ${missing(this.loss).length} speech sounds lost.`);
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong' });
    const canvas = this.$('.c-gram') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = { l: 46, r: 16, t: 24, b: 34 };
    const lo = 200;
    const hi = 9000;
    const X = (hz: number) => pad.l + (Math.log(clamp(hz, lo, hi) / lo) / Math.log(hi / lo)) * (w - pad.l - pad.r);
    const Y = (db: number) => pad.t + ((db + 10) / (MAX_DB + 10)) * (h - pad.t - pad.b);
    const font = (size: number) => `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    // grid
    ctx.strokeStyle = withAlpha(pal.muted, 0.2);
    ctx.lineWidth = 1;
    ctx.fillStyle = withAlpha(pal.muted, 0.95);
    ctx.font = font(11);
    ctx.textAlign = 'center';
    for (const f of FREQS) {
      ctx.beginPath();
      ctx.moveTo(X(f), pad.t);
      ctx.lineTo(X(f), h - pad.b);
      ctx.stroke();
      ctx.fillText(niceHz(f), X(f), h - pad.b + 15);
    }
    ctx.textAlign = 'right';
    for (let db = 0; db <= MAX_DB; db += 20) {
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(db));
      ctx.lineTo(w - pad.r, Y(db));
      ctx.stroke();
      ctx.fillText(`${db}`, pad.l - 6, Y(db) + 4);
    }
    ctx.textAlign = 'right';
    ctx.fillText('frequency, Hz', w - pad.r, h - pad.b + 29);
    ctx.textAlign = 'left';
    ctx.fillText('decibels: louder downwards', 10, pad.t - 10);

    // everything above the line is too quiet to hear
    ctx.beginPath();
    ctx.moveTo(X(lo), pad.t);
    for (let x = X(lo); x <= X(hi); x += 2) {
      const hz = lo * (hi / lo) ** ((x - pad.l) / (w - pad.l - pad.r));
      ctx.lineTo(x, Y(threshold(this.loss, hz)));
    }
    ctx.lineTo(X(hi), pad.t);
    ctx.closePath();
    ctx.fillStyle = withAlpha('#d9534f', 0.08);
    ctx.fill();

    // the speech sounds
    for (const s of SPEECH) {
      const on = audible(this.loss, s);
      ctx.fillStyle = on ? withAlpha(pal.text, 0.92) : withAlpha(pal.muted, 0.35);
      ctx.font = `${on ? '600 ' : ''}${s.label.length > 1 ? 12 : 13}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(s.label, X(s.hz), Y(s.db) + 4);
      if (!on) {
        ctx.strokeStyle = withAlpha(pal.muted, 0.5);
        ctx.lineWidth = 1;
        const half = ctx.measureText(s.label).width / 2 + 1;
        ctx.beginPath();
        ctx.moveTo(X(s.hz) - half, Y(s.db));
        ctx.lineTo(X(s.hz) + half, Y(s.db));
        ctx.stroke();
      }
    }

    // the threshold itself
    ctx.strokeStyle = '#d9534f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    FREQS.forEach((f, i) => {
      const x = X(f);
      const y = Y(this.loss[f] ?? 0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.lineWidth = 1.6;
    for (const f of FREQS) {
      const x = X(f);
      const y = Y(this.loss[f] ?? 0);
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 5);
      ctx.lineTo(x + 5, y + 5);
      ctx.moveTo(x + 5, y - 5);
      ctx.lineTo(x - 5, y + 5);
      ctx.stroke();
    }
  }
}

if (!customElements.get('nc-speech-banana')) customElements.define('nc-speech-banana', SpeechBananaElement);
