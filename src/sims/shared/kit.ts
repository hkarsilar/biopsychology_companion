/** Markup helpers for the controls that most simulations share. Styles live in ui-css.ts. */

export interface TransportOptions {
  /** Show a "Step" button; the text is its label */
  step?: string;
  /** Accessible name of the reset button */
  reset?: string;
  /** Speed choices: [value, label] */
  speeds?: [string | number, string][];
  /** Extra markup at the end of the row */
  extra?: string;
}

/** Play, step, reset and speed. Wire them with SimElement.wireTransport(). */
export function transport(o: TransportOptions = {}): string {
  return `<div class="transport">
    <button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button>
    ${o.step ? `<button class="step" type="button">${o.step}</button>` : ''}
    <button class="reset" type="button" aria-label="${o.reset ?? 'Start again'}" title="${o.reset ?? 'Start again'}">↺</button>
    ${
      o.speeds
        ? `<select class="speed" aria-label="Speed">${o.speeds.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`
        : ''
    }
    ${o.extra ?? ''}
  </div>`;
}

export function head(title: string, small: string, transportHtml = ''): string {
  return `<div class="head"><div class="title">${title}<small>${small}</small></div>${transportHtml}</div>`;
}

let uid = 0;

/** A labelled range input. The input gets class `cls`, the output `o-cls`. */
export function slider(cls: string, label: string, min: number, max: number, step: number): string {
  const id = `s-${cls}-${++uid}`;
  return `<div class="slider"><label for="${id}">${label}</label><input id="${id}" class="${cls}" type="range" min="${min}" max="${max}" step="${step}" /><output class="o-${cls}" for="${id}"></output></div>`;
}

/** A row of pill-shaped radio buttons. Read the value with SimElement.radio(name). */
export function seg(name: string, label: string, options: [string, string][]): string {
  return `<div class="seg" role="radiogroup" aria-label="${label}">${options
    .map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" />${l}</label>`)
    .join('')}</div>`;
}

export function toggle(cls: string, label: string, small = ''): string {
  return `<label class="toggle"><input type="checkbox" class="${cls}" /><span>${label}${small ? `<small>${small}</small>` : ''}</span></label>`;
}

/** Save picture and copy link, plus the keyboard hint line. */
export function footer(keys: [string, string][], o: { png?: boolean; link?: boolean } = {}): string {
  const png = o.png ?? true;
  const link = o.link ?? true;
  return `<div class="row">${png ? '<button class="png" type="button">Save PNG</button>' : ''}${link ? '<button class="link" type="button">Copy link</button>' : ''}</div>
    ${keys.length ? `<p class="keys">Keys: ${keys.map(([k, t]) => `<kbd>${k}</kbd> ${t}`).join(' · ')}</p>` : ''}`;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
