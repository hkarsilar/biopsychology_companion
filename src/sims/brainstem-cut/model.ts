/**
 * One cut through the brainstem, at different heights. What the brain above it and the body below it can still do
 * follows experiments with animals (Bremer, 1935; Batini and others, 1959) and patients with strokes.
 */
export type Zone = 'none' | 'midbrain' | 'pons' | 'medulla' | 'neck';
export const ZONES: Zone[] = ['none', 'midbrain', 'pons', 'medulla', 'neck'];
export type Mind = 'normal' | 'asleep' | 'awake';
export type Air = 'normal' | 'slow' | 'gasps' | 'none';
export type Mark = 'yes' | 'part' | 'no';

export interface State {
  /** What the EEG of the cortex shows */
  mind: Mind;
  air: Air;
  /** Can the brain still use these? */
  eyes: Mark;
  face: Mark;
  limbs: Mark;
  title: string;
  text: string;
}
export function stateOf(zone: Zone, front: boolean): State {
  const ok: State = { mind: 'normal', air: 'normal', eyes: 'yes', face: 'yes', limbs: 'yes', title: 'No cut.', text: 'The cortex wakes and sleeps, the medulla breathes, and both talk to each other.' };
  if (zone === 'none') return ok;
  if (front)
    return {
      midbrain: { ...ok, limbs: 'no' as Mark, face: 'part' as Mark, title: 'Only the front of the midbrain.', text: 'The cables from the motor cortex run at the front. They are cut, but the arousal system lies further back. The patient is awake and cannot move arms and legs.' },
      pons: { ...ok, limbs: 'no' as Mark, face: 'no' as Mark, eyes: 'part' as Mark, title: 'Only the front of the pons: locked-in syndrome.', text: 'The patient is fully awake, hears and feels everything, and can move only the eyes up and down. People have dictated whole books this way.' },
      medulla: { ...ok, limbs: 'no' as Mark, title: 'Only the front of the medulla.', text: 'The pyramids are cut, where the motor cables cross. Arms and legs do not move. Face, sleep and breathing are fine.' },
      neck: { ...ok, limbs: 'no' as Mark, title: 'Only the front of the cord.', text: 'Orders from the motor cortex do not reach the body. Breathing gets weak, but the centre behind it still sends its rhythm.' },
    }[zone];
  return {
    midbrain: { mind: 'asleep' as Mind, air: 'normal' as Air, eyes: 'no' as Mark, face: 'no' as Mark, limbs: 'no' as Mark, title: 'A cut through the midbrain.', text: 'The cortex is healthy and gets blood, but it sleeps and nothing wakes it. The body below breathes calmly. The signal that keeps a cortex awake comes from further down.' },
    pons: { mind: 'awake' as Mind, air: 'slow' as Air, eyes: 'part' as Mark, face: 'no' as Mark, limbs: 'no' as Mark, title: 'A cut through the middle of the pons.', text: 'Now the cortex is awake most of the time and hardly finds sleep. So the wake-up cells lie above this cut, and something that helps to fall asleep lies below it. Breaths become long and slow.' },
    medulla: { mind: 'normal' as Mind, air: 'gasps' as Air, eyes: 'yes' as Mark, face: 'yes' as Mark, limbs: 'no' as Mark, title: 'A cut through the top of the medulla.', text: 'Sleep and wakefulness take turns again, and the face moves. The rhythm for breathing is made below the cut, but without help from the pons it comes in gasps.' },
    neck: { mind: 'normal' as Mind, air: 'none' as Air, eyes: 'yes' as Mark, face: 'yes' as Mark, limbs: 'no' as Mark, title: 'A cut below the medulla.', text: 'The head is awake, follows you with the eyes and sleeps at night. But the orders for the diaphragm cannot leave the medulla. Without a machine, breathing stops.' },
  }[zone];
}

/** Which zone lies at a height? 0 is above the midbrain, 1 is in the neck. */
export function zoneAt(s: number): Exclude<Zone, 'none'> {
  return s < 0.27 ? 'midbrain' : s < 0.56 ? 'pons' : s < 0.8 ? 'medulla' : 'neck';
}
export const HEIGHT: Record<Exclude<Zone, 'none'>, number> = { midbrain: 0.13, pons: 0.4, medulla: 0.66, neck: 0.92 };

/** Is the cortex asleep at this moment? With the whole system it changes every few seconds here. */
export function sleeping(mind: Mind, t: number): boolean {
  return mind === 'asleep' ? true : mind === 'awake' ? false : t % 18 > 10;
}
/** The EEG: small and fast when awake, large and slow when asleep */
export function eeg(t: number, asleep: boolean): number {
  const n = Math.sin(t * 47) * 0.5 + Math.sin(t * 71.3 + 1) * 0.4 + Math.sin(t * 113.7 + 2) * 0.35;
  return asleep ? Math.sin(t * 7.1 + Math.sin(t * 1.7) * 1.5) * 0.75 + Math.sin(t * 11.3) * 0.2 + n * 0.08 : n * 0.2;
}
/** Volume of the lungs, 0 to 1 */
export function breath(t: number, air: Air): number {
  if (air === 'none') return 0.05;
  if (air === 'slow') {
    // Long pauses with full lungs
    const p = (t / 6.5) % 1;
    return p < 0.16 ? Math.sin((p / 0.16) * (Math.PI / 2)) : p < 0.72 ? 1 - (p - 0.16) * 0.08 : Math.max(0.05, Math.cos(((p - 0.72) / 0.14) * (Math.PI / 2)) * 0.95 * (p < 0.86 ? 1 : 0));
  }
  if (air === 'gasps') {
    const k = Math.floor(t / 2.3);
    const start = k * 2.3 + ((k * 37) % 11) / 11;
    const d = (t - start) / 0.75;
    return d > 0 && d < 1 ? 0.05 + (0.5 + (((k * 53) % 7) / 7) * 0.5) * Math.sin(d * Math.PI) : 0.05;
  }
  return 0.1 + 0.55 * (0.5 - 0.5 * Math.cos((t / 3.6) * 2 * Math.PI));
}
/** The heart has its own pacemaker and goes on in every case. */
export function heart(t: number): number {
  const p = (((t * 1.1) % 1) + 1) % 1;
  return p < 0.04 ? p / 0.04 : p < 0.08 ? 1 - ((p - 0.04) / 0.04) * 1.35 : p < 0.12 ? -0.35 + ((p - 0.08) / 0.04) * 0.35 : p > 0.3 && p < 0.46 ? 0.2 * Math.sin(((p - 0.3) / 0.16) * Math.PI) : 0;
}
