/** Which patients can do one thing and not another? The logic of dissociations, for the front page of the case files. */
import { ABILITIES } from './abilities';

/** What one patient can and cannot do; abilities that nobody has tested are missing */
export interface Profile {
  id: string;
  name: string;
  can: Record<string, boolean>;
}
export interface Verdict {
  kind: 'double' | 'single' | 'none';
  /** Can do A, but not B */
  onlyA: Profile[];
  /** Can do B, but not A */
  onlyB: Profile[];
}

export function compare(all: Profile[], a: string, b: string): Verdict {
  const onlyA = all.filter((p) => p.can[a] === true && p.can[b] === false);
  const onlyB = all.filter((p) => p.can[b] === true && p.can[a] === false);
  return { kind: onlyA.length && onlyB.length ? 'double' : onlyA.length || onlyB.length ? 'single' : 'none', onlyA, onlyB };
}

/** Every pair of abilities with a patient on each side */
export function doubles(all: Profile[]): [string, string][] {
  const out: [string, string][] = [];
  ABILITIES.forEach((a, i) => ABILITIES.slice(i + 1).forEach((b) => compare(all, a.id, b.id).kind === 'double' && out.push([a.id, b.id])));
  return out;
}
/** Abilities that at least one patient has lost: the others cannot teach us anything here */
export const testable = (all: Profile[]): string[] => ABILITIES.map((a) => a.id).filter((id) => all.some((p) => p.can[id] === false));
