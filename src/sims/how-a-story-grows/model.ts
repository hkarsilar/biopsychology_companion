/** Eight things that people tell about Phineas Gage. Who wrote each of them down, and when? */
export type Bin = 'seen' | 'later' | 'none';
export const BINS: [Bin, string][] = [
  ['seen', 'Recorded at the time'],
  ['later', 'Written down years later'],
  ['none', 'No source at all'],
];
export interface Claim {
  id: string;
  text: string;
  short: string;
  bin: Bin;
  /** Year in which it happened, and year of the first record. Without a source, `recorded` is only a place in the picture, somewhere in the 20th century. */
  happened?: number;
  recorded: number;
  explain: string;
}
export const CLAIMS: Claim[] = [
  { id: 'spoke', short: 'spoke at once', text: 'An hour after the accident, he sat upright and talked.', bin: 'seen', happened: 1848.7, recorded: 1848.7, explain: 'The local newspaper wrote it one day later, and two doctors confirmed it. It sounds impossible, and it is one of the best documented parts.' },
  { id: 'drunk', short: 'violent drunk', text: 'He became a drunk who beat people.', bin: 'none', recorded: 1960, explain: 'Many books have it. Nobody who knew him wrote anything like this. A story about a changed man seems to need a bad end.' },
  { id: 'changed', short: 'changed character', text: 'He was rude and impatient, and made plans that he dropped again.', bin: 'later', happened: 1849.3, recorded: 1868, explain: 'His doctor, John Harlow, saw it himself, in 1849. But he printed it only in 1868, eight years after Gage’s death. In between, others had written that Gage was fully recovered.' },
  { id: 'eye', short: 'blind left eye', text: 'He could not see with his left eye any more.', bin: 'seen', happened: 1848.8, recorded: 1850, explain: 'Harlow and Henry Bigelow, a surgeon in Boston, both examined him and reported it within two years.' },
  { id: 'work', short: 'never worked again', text: 'He could never keep a job again.', bin: 'none', recorded: 1940, explain: 'There is no source, and it is wrong. He did not get his old job back. But he worked for a year and a half in a stable, and then for about seven years as a coach driver.' },
  { id: 'chile', short: 'coach driver in Chile', text: 'He drove a coach with six horses in Chile, for years.', bin: 'later', happened: 1855, recorded: 1868, explain: 'His mother told it to Harlow after his death. Later, a second trace was found: a doctor who had met Gage in Chile in 1858 and thought that he was in good health.' },
  { id: 'rod', short: 'kept the rod', text: 'He kept the iron rod with him.', bin: 'seen', happened: 1852, recorded: 1852, explain: 'A photograph shows him with it, taken while he lived. Its owners had thought that it was a man with a harpoon. In 2009, somebody recognised who it was.' },
  { id: 'fits', short: 'died after seizures', text: 'He died in 1860, after a series of epileptic seizures.', bin: 'later', happened: 1860.4, recorded: 1868, explain: 'Again from his mother, through Harlow. The burial records of San Francisco confirm the year. Nobody opened the skull to look at the brain.' },
];

/** Place of a year on the line, 0 to 1. The first years get most of the room. */
export function placeOf(year: number): number {
  return year <= 1870 ? ((year - 1846) / 24) * 0.7 : 0.7 + ((year - 1870) / 160) * 0.3;
}
/** Years between the thing itself and the paper */
export const gap = (c: Claim): number | null => (c.happened === undefined ? null : Math.round(c.recorded - c.happened));
