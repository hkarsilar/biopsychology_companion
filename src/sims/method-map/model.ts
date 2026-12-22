/** What each method can see: from which moment to which span of time, and from which size to which size. */
export type Kind = 'electric' | 'blood' | 'structure' | 'cause';
export interface Method {
  id: string;
  name: string;
  /** Shortest and longest time in seconds */
  t: [number, number];
  /** Smallest and largest size in mm */
  s: [number, number];
  kind: Kind;
  /** Needs an opening in the skull, or a person who is already ill */
  opens?: boolean;
  /** X-rays or a radioactive tracer */
  rays?: boolean;
  /** Only shows the surface of the brain */
  shallow?: boolean;
  line: string;
}
const MIN = 60;
const HOUR = 3600;
const DAY = 86400;
const YEAR = 365 * DAY;
export const METHODS: Method[] = [
  { id: 'cell', name: 'Electrode at one cell', t: [0.0005, 3 * HOUR], s: [0.01, 0.3], kind: 'electric', opens: true, line: 'Every single action potential, but only here, and only with an open skull.' },
  { id: 'eeg', name: 'EEG and ERP', t: [0.002, 12 * HOUR], s: [30, 200], kind: 'electric', line: 'Milliseconds, cheap, silent. The place is a guess.' },
  { id: 'meg', name: 'MEG', t: [0.002, HOUR], s: [8, 200], kind: 'electric', line: 'As fast as EEG and somewhat sharper. Very expensive, and there are few of them.' },
  { id: 'fmri', name: 'fMRI', t: [2, 2 * HOUR], s: [2, 200], kind: 'blood', line: 'Millimetres everywhere in the brain, but seconds late.' },
  { id: 'pet', name: 'PET', t: [MIN, 2 * HOUR], s: [5, 200], kind: 'blood', rays: true, line: 'Slow, but it can show dopamine, sugar or amyloid.' },
  { id: 'mri', name: 'MRI and DTI', t: [5 * MIN, 80 * YEAR], s: [1, 200], kind: 'structure', line: 'Structure, not activity. Repeated scans show slow change.' },
  { id: 'ct', name: 'CT', t: [2, DAY], s: [0.6, 200], kind: 'structure', rays: true, line: 'Structure in seconds: bone and blood.' },
  { id: 'tms', name: 'TMS', t: [0.002, 0.5 * HOUR], s: [12, 40], kind: 'cause', shallow: true, line: 'Changes something, and so it shows what is needed. Only at the surface.' },
  { id: 'lesion', name: 'Lesions', t: [DAY, 80 * YEAR], s: [4, 150], kind: 'cause', opens: true, line: 'Shows what is needed, at any depth. But nobody chooses the place, and it lasts.' },
];
export const KIND: Record<Kind, { name: string; color: string }> = {
  electric: { name: 'electrical signals', color: '#f2b134' },
  blood: { name: 'blood and chemistry', color: '#ff6b5e' },
  structure: { name: 'structure', color: '#6fb7ff' },
  cause: { name: 'what is needed', color: '#7ed58a' },
};

export interface Event {
  id: string;
  name: string;
  t: number;
  s: number;
  /** The methods that are really of use here: a CT is quick enough for a story, but it does not see activity */
  yes: string[];
  text: string;
}
export const EVENTS: Event[] = [
  { id: 'spike', name: 'one action potential', t: 0.001, s: 0.02, yes: ['cell'], text: 'One millisecond, in a cell of 0.02 millimetres.' },
  { id: 'column', name: 'one column of V1 answers', t: 0.1, s: 0.8, yes: [], text: 'A tenth of a second, in less than a millimetre.' },
  { id: 'face', name: 'you see that it is a face', t: 0.17, s: 12, yes: ['meg', 'tms'], text: 'After 170 milliseconds, in an area as large as a coin.' },
  { id: 'surprise', name: 'the whole brain is surprised', t: 0.3, s: 100, yes: ['eeg', 'meg'], text: 'About 300 milliseconds after an unexpected sound, over half of the head.' },
  { id: 'words', name: 'listening to a story', t: 30, s: 25, yes: ['meg', 'fmri', 'tms'], text: 'Half a minute, in several language areas.' },
  { id: 'dose', name: 'a medicine arrives', t: HOUR, s: 15, yes: ['pet'], text: 'In an hour, it fills the receptors of the striatum.' },
  { id: 'juggle', name: 'learning to juggle', t: 60 * DAY, s: 6, yes: ['mri'], text: 'Two months of practice change a small piece of the brain.' },
  { id: 'grow', name: 'growing up', t: 12 * YEAR, s: 60, yes: ['mri'], text: 'White matter grows from birth to the twenties.' },
];
export interface Filter {
  /** Only what one may do with a healthy volunteer */
  healthy: boolean;
  /** Only what shows a cause */
  cause: boolean;
}
export const allowed = (m: Method, f: Filter): boolean => (!f.healthy || (!m.opens && !m.rays)) && (!f.cause || m.kind === 'cause');
/** Methods that can catch something of this duration and size */
export const fits = (t: number, s: number, f: Filter = { healthy: false, cause: false }): Method[] => METHODS.filter((m) => allowed(m, f) && t >= m.t[0] * 0.999 && t <= m.t[1] && s >= m.s[0] * 0.999 && s <= m.s[1]);

const say = (x: number, unit: string) => {
  const v = x < 10 ? Number(x.toPrecision(2)) : Math.round(x);
  return `${v} ${unit}${v === 1 ? '' : 's'}`;
};
export function duration(t: number): string {
  if (t < 0.95) return say(t * 1000, 'millisecond');
  if (t < 95) return say(t, 'second');
  if (t < 95 * MIN) return say(t / MIN, 'minute');
  if (t < 30 * HOUR) return say(t / HOUR, 'hour');
  if (t < 60 * DAY) return say(t / DAY, 'day');
  if (t < 700 * DAY) return say(t / DAY / 30.4, 'month');
  return say(t / YEAR, 'year');
}
export const size = (s: number): string => (s < 0.1 ? `${Number((s * 1000).toPrecision(2))} thousandths of a millimetre` : s < 10 ? say(s, 'millimetre') : say(s / 10, 'centimetre'));
