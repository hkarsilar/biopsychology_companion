/** Pictures of a patient: three small bodies (strength, touch, pain), what the two eyes see, and a face that shows what the tests found. */
import { type Side } from './model';

export type State = 'open' | 'ok' | 'bad';
export type Kind = 'weak' | 'numb' | 'pain';
export const KINDS: { id: Kind; name: string; bad: string }[] = [
  { id: 'weak', name: 'Strength', bad: 'is weak' },
  { id: 'numb', name: 'Touch', bad: 'feels no touch' },
  { id: 'pain', name: 'Pain and warmth', bad: 'feels no pain' },
];
const SIDES: Side[] = ['right', 'left'];
const PART_NAME: Record<string, string> = { brow: 'half of the forehead', face: 'half of the face', arm: 'arm', leg: 'leg', finger: 'little finger' };
/** What a part of the picture stands for, for people who cannot see it: "Left arm is weak" */
export const signName = (sign: string): string => {
  const [kind, part, side] = sign.split(':');
  return `${side[0].toUpperCase()}${side.slice(1)} ${PART_NAME[part]} ${KINDS.find((k) => k.id === kind)!.bad}`;
};

// The patient's right side is drawn; the left one is its mirror image. The middle of the body is at x = 0.
const LIMB: Record<string, { d: string; w: number }> = {
  arm: { d: 'M-27 66 L-36 98 L-42 126', w: 13 },
  leg: { d: 'M-11 142 L-13 182 L-13 218 L-18 222', w: 17 },
  finger: { d: 'M-37.5 134 L-37 146', w: 7 },
};
const FACE = {
  whole: 'M0 4 A16 20 0 0 0 0 44 Z',
  brow: 'M0 4 A16 20 0 0 0 -15.4 18.5 L0 18.5 Z',
  low: 'M0 18.5 L-15.4 18.5 A16 20 0 0 0 0 44 Z',
};
const TORSO = 'M-6 42 L-7 50 Q-20 52 -27 58 L-21 112 Q-22 126 -20 136 L20 136 Q22 126 21 112 L27 58 Q20 52 7 50 L6 42 Z';

let uid = 0;
export const CHART_CSS = /* css */ `
.bodies { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 0.6rem; }
.bodies figure { text-align: center; }
.bodies figcaption { margin: 0 0 0.2rem; font-weight: 600; color: var(--text); font-size: 0.86em; }
.body { display: block; width: 100%; max-width: 11rem; margin: 0 auto; height: auto; overflow: visible; }
.body .edge { fill: none; stroke: var(--border-strong); stroke-linecap: round; stroke-linejoin: round; }
.body .limb { fill: none; stroke: var(--surface-3); stroke-linecap: round; stroke-linejoin: round; }
.body .area { fill: var(--surface-3); stroke: var(--border-strong); stroke-width: 1.4; }
.body .torso { fill: var(--surface-2); stroke: var(--border-strong); stroke-width: 1.4; }
.body .ok .limb { stroke: color-mix(in srgb, var(--good) 42%, var(--surface)); }
.body .ok .area { fill: color-mix(in srgb, var(--good) 42%, var(--surface)); }
.body text { fill: var(--text-muted); font-size: 11px; font-weight: 700; font-family: var(--font-body); }
.body [role='checkbox'], .views2 [role='checkbox'] { cursor: pointer; outline: none; }
.body [role='checkbox']:hover .edge, .body [role='checkbox']:hover .area { stroke: var(--accent); }
.body [role='checkbox']:focus-visible .edge { stroke: var(--focus); }
.body [role='checkbox']:focus-visible .area { stroke: var(--focus); stroke-width: 3; }
.views2 { display: flex; justify-content: center; gap: 0.9rem; }
.views2 figure { text-align: center; width: 6.4rem; }
.views2 figcaption { margin: 0 0 0.2rem; font-weight: 600; color: var(--text); font-size: 0.82em; }
.views2 svg { display: block; width: 100%; height: auto; overflow: visible; }
.views2 .rim { fill: none; stroke: var(--border-strong); stroke-width: 2; }
.views2 .veil { fill: var(--surface-3); }
.views2 .dark { fill: #0a0d14; }
.views2 .q { fill: var(--text-muted); font-size: 34px; font-weight: 700; text-anchor: middle; font-family: var(--font-body); }
.views2 [role='checkbox']:hover .hit, .views2 [role='checkbox']:focus-visible .hit { stroke: var(--focus); stroke-width: 3; }
.views2 .hit { fill: transparent; }
.views2 [aria-checked='true'] .hit { fill: #0a0d14; }
.key { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.2rem 0.9rem; margin: 0.4rem 0 0; font-size: 0.8em; color: var(--text-muted); }
.key i { display: inline-block; width: 0.95em; height: 0.95em; border-radius: 3px; margin-right: 0.3em; vertical-align: -0.12em; background: var(--surface-3); border: 1px solid var(--border-strong); }
.key .ok i { background: color-mix(in srgb, var(--good) 42%, var(--surface)); }
.key .bad i { background: repeating-linear-gradient(45deg, #e5484d 0 2px, #ffd9d9 2px 4px); border-color: #e5484d; }
`;
export const KEY_HTML = `<p class="key"><span><i></i>not tested</span><span class="ok"><i></i>works</span><span class="bad"><i></i>fails</span></p>`;

/** The picture in words. As long as some parts have not been tested, it says which ones, and never "everywhere". */
export function summary(kind: Kind, parts: string[], state: (sign: string) => State): string {
  const places = (wanted: State): string[] =>
    parts.flatMap((part) => {
      const sides = SIDES.filter((side) => state(`${kind}:${part}:${side}`) === wanted);
      return sides.map((side) => `${side} ${PART_NAME[part]}`);
    });
  const [bad, ok, open] = [places('bad'), places('ok'), places('open')];
  if (!bad.length && !ok.length) return 'not tested';
  if (!open.length) return bad.length ? `fails on ${bad.join(', ')}` : 'works everywhere';
  return [bad.length && `fails on ${bad.join(', ')}`, ok.length && `works on ${ok.join(', ')}`, `not tested on ${open.join(', ')}`].filter(Boolean).join('; ');
}

/** One of the three bodies. With `pick`, every part is a box that can be ticked. */
export function body(kind: Kind, state: (sign: string) => State, pick = false, finger = true): string {
  const id = `h${++uid}`;
  const name = KINDS.find((k) => k.id === kind)!;
  const parts = kind === 'weak' ? ['brow', 'face', 'arm', 'leg'] : ['face', 'arm', 'leg', ...(finger ? ['finger'] : [])];
  const groups = SIDES.map((side) => {
    const one = parts
      .map((part) => {
        const sign = `${kind}:${part}:${side}`;
        const s = state(sign);
        const paint = s === 'bad' ? `url(#${id})` : '';
        const l = LIMB[part];
        const shape = l
          ? `<path class="edge" d="${l.d}" stroke-width="${l.w + 3}"/><path class="limb" d="${l.d}" stroke-width="${l.w}"${paint ? ` style="stroke:${paint}"` : ''}/>`
          : `<path class="area" d="${part === 'brow' ? FACE.brow : kind === 'weak' ? FACE.low : FACE.whole}"${paint ? ` style="fill:${paint}"` : ''}/>`;
        const box = pick ? ` role="checkbox" tabindex="0" aria-checked="${s === 'bad'}" aria-label="${signName(sign)}" data-sign="${sign}"` : '';
        return `<g class="${s}"${box}>${shape}</g>`;
      })
      .join('');
    return `<g${side === 'left' ? ' transform="scale(-1 1)"' : ''}>${one}</g>`;
  }).join('');
  const label = `${name.name}: ${summary(kind, parts, state)}`;
  return `<figure><figcaption>${name.name}</figcaption><svg class="body" viewBox="-60 0 120 234"${pick ? ` role="group" aria-label="${name.name}: click on what does not work"` : ` role="img" aria-label="${label}"`}>
    <defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#ffd9d9"/><rect width="2.9" height="5" fill="#e5484d"/></pattern></defs>
    <path class="torso" d="${TORSO}"/>${groups}<text x="-58" y="20" aria-hidden="true">R</text><text x="50" y="20" aria-hidden="true">L</text></svg></figure>`;
}

/** What the patient sees with each eye: a small landscape in which halves can be dark */
export function sights(state: (sign: string) => State, pick = false): string {
  const eyes: Side[] = ['left', 'right'];
  return `<div class="views2">${eyes
    .map((eye) => {
      const id = `v${++uid}`;
      const halves = eyes.map((h) => ({ h, sign: `dark:${eye}:${h}`, s: state(`dark:${eye}:${h}`) }));
      const half = (h: Side): string => (h === 'left' ? 'M50 4 A46 46 0 0 0 50 96 Z' : 'M50 4 A46 46 0 0 1 50 96 Z');
      const open = halves.every((x) => x.s === 'open');
      const dark = halves.filter((x) => x.s === 'bad').map((x) => x.h);
      const label = `The ${eye} eye ${open ? 'was not tested' : dark.length === 2 ? 'sees nothing' : dark.length ? `does not see the ${dark[0]} half` : 'sees everything'}`;
      return `<figure><figcaption>${eye === 'left' ? 'Left' : 'Right'} eye sees</figcaption><svg viewBox="0 0 100 100"${pick ? ` role="group" aria-label="View of the ${eye} eye: click on the half that is dark"` : ` role="img" aria-label="${label}"`}>
      <defs><clipPath id="${id}"><circle cx="50" cy="50" r="46"/></clipPath></defs>
      <g clip-path="url(#${id})"><rect width="100" height="100" fill="#a9d8f5"/><circle cx="25" cy="27" r="9" fill="#ffd94a"/><path d="M-5 66 Q26 44 56 62 T110 58 V110 H-5 Z" fill="#6fb469"/><path d="M-5 80 Q40 66 110 80 V110 H-5 Z" fill="#4c9150"/>
      <rect x="64" y="50" width="20" height="18" fill="#f3e9d8"/><path d="M60 51 L74 38 L88 51 Z" fill="#c2553d"/><rect x="71" y="57" width="6" height="11" fill="#6b4a33"/><rect x="21" y="56" width="4" height="16" fill="#7a5638"/><circle cx="23" cy="52" r="9" fill="#2f7d45"/>
      ${open && !pick ? '<rect class="veil" width="100" height="100"/>' : ''}${pick ? '' : halves.filter((x) => x.s === 'bad').map((x) => `<path class="dark" d="${half(x.h)}"/>`).join('')}</g>
      ${open && !pick ? '<text class="q" x="50" y="62">?</text>' : ''}<circle class="rim" cx="50" cy="50" r="46"/>
      ${pick ? halves.map((x) => `<g role="checkbox" tabindex="0" aria-checked="${x.s === 'bad'}" aria-label="The ${eye} eye does not see the ${x.h} half" data-sign="${x.sign}"><path class="hit" d="${half(x.h)}"/></g>`).join('') : ''}</svg></figure>`;
    })
    .join('')}</div>`;
}

export interface Face {
  skin: string;
  hair: string;
  style: number;
  shirt: string;
}
/** The face of the patient. It smiles, looks and squints as soon as the test for it was done. */
export function face(f: Face, known: Set<string>, signs: Set<string>): string {
  const smile = known.has('smile');
  const follow = known.has('follow');
  const light = known.has('light');
  const has = (sign: string, side: Side): boolean => signs.has(`${sign}:${side}`);
  const line = 'stroke="#3a2a22" fill="none" stroke-linecap="round"';
  // x is the direction on the picture: the patient's right side is on our left
  const half = (side: Side): string => {
    const lid = follow && has('eye', side);
    const weak = smile && has('weak:face', side);
    const flat = smile && has('weak:brow', side);
    const up = smile && !flat ? -5 : 0;
    const wide = (light && has('pupil', side)) || lid;
    const r = wide ? 5 : light ? 1.6 : 3;
    // A look to the patient's left: to the right on the picture. The weak eye stays down and out.
    const look = follow ? (lid ? (side === 'right' ? [-4, 4] : [4, 4]) : [side === 'right' ? 5 : 5, 0]) : [0, 0];
    const x = side === 'right' ? 42 : 78;
    return `<g><ellipse cx="${x}" cy="62" rx="9.5" ry="${smile && !flat ? 6.8 : 6}" fill="#fff" stroke="#3a2a22" stroke-width="1"/><circle cx="${x + look[0]}" cy="${62 + look[1]}" r="5.4" fill="#5b7f8f"/><circle cx="${x + look[0]}" cy="${62 + look[1]}" r="${r}" fill="#111"/>
      ${lid ? `<path d="M${x - 11} 63 Q${x} 50 ${x + 11} 63 Q${x} 66 ${x - 11} 63 Z" fill="${f.skin}" stroke="#3a2a22" stroke-width="1.2"/>` : ''}
      <path d="M${x - 10} ${51 + up} Q${x} ${46 + up} ${x + 10} ${51 + up}" ${line} stroke-width="3"/>
      ${smile && !flat ? `<path d="M${x - 9} 37 Q${x} 34 ${x + 9} 37 M${x - 8} 41 Q${x} 38 ${x + 8} 41" ${line} stroke-width="0.9" opacity="0.7"/>` : ''}
      ${weak ? '' : smile ? `<path d="M${side === 'right' ? 36 : 84} 82 q${side === 'right' ? -3 : 3} 5 0 10" ${line} stroke-width="0.9" opacity="0.6"/>` : ''}</g>`;
  };
  // The corners of the mouth: up, straight or hanging
  const corner = (side: Side): number => (!smile ? 93 : has('weak:face', side) ? 98 : 86);
  const [r, l] = [corner('right'), corner('left')];
  const hair = [
    'M24 58 Q20 18 60 16 Q100 18 96 58 Q92 36 74 32 Q50 38 34 32 Q27 40 24 58 Z',
    'M22 96 Q14 16 60 14 Q106 16 98 96 Q104 60 92 42 Q70 40 58 27 Q46 42 28 44 Q18 62 22 96 Z',
    'M25 54 Q24 22 60 19 Q96 22 95 54 Q91 35 60 32 Q29 35 25 54 Z',
    'M22 62 Q8 40 26 28 Q34 8 60 12 Q86 8 94 28 Q112 40 98 62 Q98 38 82 33 Q60 26 38 33 Q22 38 22 62 Z',
  ][f.style % 4];
  const say = [
    smile ? (SIDES.some((s) => has('weak:face', s)) ? `one corner of the mouth hangs down, on the ${SIDES.find((s) => has('weak:face', s))}` : 'an even smile') : '',
    follow && SIDES.some((s) => has('eye', s)) ? `the ${SIDES.find((s) => has('eye', s))} eyelid hangs down` : '',
    light && SIDES.some((s) => has('pupil', s)) ? `the ${SIDES.find((s) => has('pupil', s))} pupil is large` : '',
  ].filter(Boolean);
  return `<svg class="face" viewBox="0 0 120 134" role="img" aria-label="The patient’s face${say.length ? `: ${say.join(', ')}` : ''}">
    <path d="M10 134 Q14 112 44 110 L76 110 Q106 112 110 134 Z" fill="${f.shirt}"/><path d="M48 100 H72 V114 Q60 122 48 114 Z" fill="${f.skin}"/><path d="M48 106 Q60 114 72 106 V110 Q60 118 48 110 Z" fill="#000" opacity="0.12"/>
    <ellipse cx="25" cy="66" rx="5" ry="8" fill="${f.skin}"/><ellipse cx="95" cy="66" rx="5" ry="8" fill="${f.skin}"/><path d="M26 58 Q26 24 60 24 Q94 24 94 58 Q94 88 78 102 Q60 116 42 102 Q26 88 26 58 Z" fill="${f.skin}"/>
    ${half('right')}${half('left')}<path d="M60 62 Q56 76 60 78 Q63 79 65 77" ${line} stroke-width="1.6" opacity="0.7"/>
    <path d="M45 ${r} Q52 ${smile ? Math.max(r, 95) : 94} 60 ${smile ? 95 : 94} Q68 ${smile ? Math.max(l, 95) : 94} 75 ${l}" ${line} stroke-width="2.6"/><path d="${hair}" fill="${f.hair}"/></svg>`;
}

/** The state of a sign after some tests: open as long as no test for it was done */
export const LOOKED: Record<string, string> = { 'weak:face': 'smile', 'weak:brow': 'smile', 'weak:arm': 'push', 'weak:leg': 'push', numb: 'cotton', pain: 'pin', dark: 'fields' };
export function stateOf(done: string[], signs: Set<string>): (sign: string) => State {
  return (sign) => {
    const [kind, part] = sign.split(':');
    const test = LOOKED[`${kind}:${part}`] ?? LOOKED[kind];
    return !done.includes(test) ? 'open' : signs.has(sign) ? 'bad' : 'ok';
  };
}
