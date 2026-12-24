/** A small drawing for each method, 48 × 48. The colours are those of the map of time and size in lesson 5.6. */
import type { Id } from './model';

const HEAD = 'M24 6 C13 6 8 14 8 22 C8 27 5 30 6 31 C7 32 9 32 9 33 C9 37 9 40 14 40 L17 40 L17 44 L33 44 C33 38 40 34 40 22 C40 12 34 6 24 6 Z';
const YELLOW = '#f2b134';
const RED = '#ff6b5e';
const BLUE = '#6fb7ff';
const GREEN = '#7ed58a';
const head = `<path class="skin" d="${HEAD}"/>`;
const ring = (c: string) => `<circle cx="24" cy="24" r="21" fill="${c}"/><circle class="hole" cx="24" cy="24" r="13.500"/>`;
const slice = '<ellipse class="skin" cx="24" cy="24" rx="8.500" ry="10.500"/><path class="line" d="M24 15 V33 M18 20 q4 2 3 5 M30 20 q-4 2 -3 5"/>';
export const ICONS: Record<Id, string> = {
  eeg: `${head}${[[12, 15], [20, 9], [29, 9], [37, 16], [24, 17]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${YELLOW}"/>`).join('')}<path class="line" d="M13 27 l3 -3 l2 6 l3 -9 l3 8 l2 -4 l3 3 l3 -2"/>`,
  meg: `<path d="M3 24 C3 10 13 2 24 2 C36 2 45 11 45 25 L38 26 C38 15 33 10 24 10 C15 10 10 15 10 24 Z" fill="${YELLOW}"/><g transform="translate(5.500 9) scale(0.77)">${head}</g>`,
  fmri: `${ring(RED)}${slice}<circle cx="28.500" cy="28" r="3.400" fill="${RED}"/>`,
  pet: `${ring('none')}${Array.from({ length: 16 }, (_, i) => `<rect x="21.700" y="2.500" width="4.600" height="7" rx="1" fill="${RED}" transform="rotate(${i * 22.5} 24 24)"/>`).join('')}${slice}<circle cx="20" cy="27" r="2.600" fill="${RED}"/><circle cx="28" cy="27" r="2.600" fill="${RED}"/>`,
  ct: `${ring(BLUE)}<path class="line" d="M24 4 L12 40 M24 4 L36 40"/>${slice}`,
  mri: `${ring(BLUE)}${slice}`,
  dti: `${head}<g fill="none" stroke-width="2.200" stroke-linecap="round"><path d="M13 26 C15 14 32 12 36 24" stroke="${GREEN}"/><path d="M14 30 C18 18 30 17 34 28" stroke="${BLUE}"/><path d="M24 38 C23 28 20 22 17 16" stroke="${RED}"/><path d="M27 38 C27 28 29 22 32 15" stroke="${RED}"/></g>`,
  tms: `<g transform="translate(4 10) scale(0.8)">${head}</g><g fill="none" stroke="${GREEN}" stroke-width="3.600"><circle cx="17" cy="8" r="6"/><circle cx="29" cy="8" r="6"/></g><path d="M23 15 l-3 6 h4 l-2 6" fill="none" stroke="${GREEN}" stroke-width="2"/>`,
  lesion: `${head}<path d="M14 18 C15 12 22 11 25 15 C28 20 23 25 18 24 C15 23 13 21 14 18 Z" fill="${GREEN}"/><path class="line" d="M16.500 15.500 l6 6 M22.500 15.500 l-6 6"/>`,
  cell: `<path class="skin" d="M9 33 C7 27 12 23 17 24 C20 18 28 19 29 25 C35 25 37 32 32 35 C30 41 21 42 18 38 C13 39 9 37 9 33 Z"/><circle cx="22" cy="31" r="3.500" fill="${YELLOW}"/><path d="M44 3 L30 23 L33 25 L46 5 Z" fill="${YELLOW}"/><path class="line" d="M8 14 h5 l2 -9 l2 12 l2 -3 h6"/>`,
};
export const icon = (id: Id): string => `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true">${ICONS[id]}</svg>`;
