/**
 * Things that a person can or cannot do, in words that several case files share. A test in a case file may name
 * one of them; the front page of the case files uses this to find pairs of patients who are the opposite of each other.
 */
export interface Ability {
  id: string;
  /** Completes "Can they ...?" and stands in lists */
  name: string;
  group: 'See' | 'Feel' | 'Speak and remember' | 'Move' | 'Choose and care';
}
export const ABILITIES: Ability[] = [
  { id: 'notice', name: 'know that they see something', group: 'See' },
  { id: 'colour', name: 'see colours', group: 'See' },
  { id: 'motion', name: 'see movement', group: 'See' },
  { id: 'things', name: 'recognise things by sight', group: 'See' },
  { id: 'faces', name: 'recognise faces', group: 'See' },
  { id: 'grasp', name: 'grasp what they see', group: 'See' },
  { id: 'left', name: 'notice that something is missing on the left', group: 'See' },
  { id: 'touch', name: 'feel a light touch', group: 'Feel' },
  { id: 'warm', name: 'feel pain and warmth', group: 'Feel' },
  { id: 'position', name: 'feel where their limbs are', group: 'Feel' },
  { id: 'say', name: 'say what they mean', group: 'Speak and remember' },
  { id: 'fluent', name: 'speak fluently', group: 'Speak and remember' },
  { id: 'understand', name: 'understand speech', group: 'Speak and remember' },
  { id: 'episodes', name: 'remember what happened yesterday', group: 'Speak and remember' },
  { id: 'skills', name: 'learn a new skill of the hand', group: 'Speak and remember' },
  { id: 'start', name: 'start a movement when they want to', group: 'Move' },
  { id: 'smooth', name: 'move smoothly and hit the target', group: 'Move' },
  { id: 'reason', name: 'do well in an intelligence test', group: 'Choose and care' },
  { id: 'decide', name: 'make good decisions in daily life', group: 'Choose and care' },
  { id: 'fear', name: 'be afraid of a danger in front of them', group: 'Choose and care' },
];
const BY = new Map(ABILITIES.map((a) => [a.id, a]));
export function abilityOf(id: string): Ability {
  const a = BY.get(id);
  if (!a) throw new Error(`No such ability: ${id}`);
  return a;
}
