/**
 * Brains in numbers. Rounded values for typical adults.
 * Neuron counts: Suzana Herculano-Houzel and colleagues (mammals), Olkowicz et al. 2016 (birds),
 * Witthöft 1967 (honeybee). The chimpanzee's counts are estimates from its brain size.
 */
export interface Animal {
  id: string;
  name: string;
  /** Grams */
  brain: number;
  /** Grams */
  body: number;
  /** All neurons of the brain, null when nobody has counted them */
  neurons: number | null;
  /** Neurons in the cortex, or in the pallium of a bird. 0 = has none. */
  cortex: number | null;
  mammal: boolean;
}

export const ANIMALS: Animal[] = [
  { id: 'whale', name: 'Sperm whale', brain: 7800, body: 37e6, neurons: null, cortex: null, mammal: true },
  { id: 'elephant', name: 'African elephant', brain: 4600, body: 5e6, neurons: 257e9, cortex: 5.6e9, mammal: true },
  { id: 'human', name: 'Human', brain: 1400, body: 7e4, neurons: 86e9, cortex: 16e9, mammal: true },
  { id: 'chimp', name: 'Chimpanzee', brain: 390, body: 4.5e4, neurons: 28e9, cortex: 6e9, mammal: true },
  { id: 'macaque', name: 'Rhesus monkey', brain: 87, body: 5.5e3, neurons: 6.4e9, cortex: 1.7e9, mammal: true },
  { id: 'capybara', name: 'Capybara', brain: 76, body: 4.75e4, neurons: 1.6e9, cortex: 0.31e9, mammal: true },
  { id: 'dog', name: 'Dog', brain: 75, body: 2e4, neurons: 2.2e9, cortex: 0.53e9, mammal: true },
  { id: 'cat', name: 'Cat', brain: 35, body: 4.5e3, neurons: 1.2e9, cortex: 0.25e9, mammal: true },
  { id: 'raven', name: 'Raven', brain: 14, body: 1.2e3, neurons: 2.2e9, cortex: 1.2e9, mammal: false },
  { id: 'rat', name: 'Rat', brain: 1.8, body: 315, neurons: 0.2e9, cortex: 0.031e9, mammal: true },
  { id: 'mouse', name: 'Mouse', brain: 0.42, body: 40, neurons: 0.071e9, cortex: 0.014e9, mammal: true },
  { id: 'goldcrest', name: 'Goldcrest (a 5-gram bird)', brain: 0.36, body: 4.5, neurons: 0.16e9, cortex: 0.064e9, mammal: false },
  { id: 'bee', name: 'Honeybee', brain: 0.001, body: 0.1, neurons: 0.00096e9, cortex: 0, mammal: false },
];

export type Measure = 'brain' | 'share' | 'expected' | 'neurons' | 'cortex';

export const MEASURES: Record<Measure, { name: string; short: string; explain: string }> = {
  brain: { name: 'Brain weight', short: 'Weight', explain: 'Big animals have big brains. A brain also has to steer a large body and read a large skin.' },
  share: { name: 'Share of the body', short: 'Share of body', explain: 'Now the small ones win. A brain cannot shrink as much as a body can, because its cells do not become much smaller.' },
  expected: { name: 'Compared with mammals of the same size', short: 'For its size', explain: '1 means: exactly as heavy as you expect for a mammal of this weight. This number is called the encephalisation quotient. The birds and the bee are left out.' },
  neurons: { name: 'Neurons in the whole brain', short: 'All neurons', explain: 'The elephant wins by far, but 98% of its neurons are in the cerebellum. Nobody has counted those of the sperm whale.' },
  cortex: { name: 'Neurons in the cortex', short: 'Neurons in cortex', explain: 'In birds, the matching part of the brain is counted. A raven has more neurons there than a dog, in a brain of 14 grams.' },
};

export function value(a: Animal, m: Measure): number | null {
  if (m === 'brain') return a.brain;
  if (m === 'share') return a.brain / a.body;
  if (m === 'expected') return a.mammal ? a.brain / (0.12 * a.body ** (2 / 3)) : null;
  return a[m];
}

export function write(v: number | null, m: Measure): string {
  if (v === null) return m === 'expected' ? 'not a mammal' : 'not counted';
  const n = (x: number) => (x >= 100 ? Math.round(x).toLocaleString('en-GB') : String(Number(x.toPrecision(2))));
  if (m === 'brain') return v >= 1000 ? `${n(v / 1000)} kg` : v >= 0.01 ? `${n(v)} g` : `${n(v * 1000)} mg`;
  if (m === 'share') return `${n(v * 100)}%`;
  if (m === 'expected') return `${n(v)} ×`;
  if (v === 0) return 'has none';
  return v >= 1e9 ? `${n(v / 1e9)} billion` : v >= 1e6 ? `${n(v / 1e6)} million` : v.toLocaleString('en-GB');
}

export function ranked(m: Measure): Animal[] {
  return [...ANIMALS].sort((a, b) => (value(b, m) ?? -1) - (value(a, m) ?? -1));
}
