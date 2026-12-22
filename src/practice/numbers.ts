/**
 * Calculations with new numbers each time. The formula is always given: the aim is to use it, not to learn it by heart.
 * Every answer comes from the numbers that the student sees.
 */
import { idOf, type Sum } from './question';

type Random = () => number;
const pick = <T>(random: Random, list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
/** A number from lo to hi in equal steps */
const step = (random: Random, lo: number, hi: number, by = 1): number => round(lo + by * Math.floor(random() * (Math.round((hi - lo) / by) + 1)), 6);
export const round = (x: number, digits = 2): number => Number(x.toFixed(digits));
/** Written with a real minus sign */
export const show = (x: number, digits = 2): string => String(round(x, digits)).replace('-', '−');
const signed = (x: number): string => (x < 0 ? show(x) : `+${show(x)}`);
/** 1 + −2 looks odd, so negative parts get brackets */
const part = (x: number): string => (x < 0 ? `(${show(x)})` : show(x));

const sum = (lesson: string, name: string, make: Sum['make']): Sum => ({ kind: 'number', id: idOf(lesson, `number:${name}`), lesson, q: name, explain: '', make });

export const NUMBERS: Sum[] = [
  sum('2.1', 'Cells in a soup', (r) => {
    const counted = step(r, 40, 120, 10);
    const drop = pick(r, [0.01, 0.02, 0.05]);
    const total = pick(r, [20, 50, 100]);
    const answer = (counted / drop) * total;
    return {
      q: `You turn a small brain into ${total} ml of soup and mix it well. In a drop of ${drop} ml, you count ${counted} neurons. How many neurons are in the whole soup?`,
      answer,
      within: answer * 0.01,
      unit: 'neurons',
      explain: `${counted} / ${drop} = ${show(counted / drop)} neurons in each millilitre, times ${total} ml. This works only because the soup is mixed: then every drop is a fair sample.`,
    };
  }),
  sum('2.2', 'Equilibrium potential', (r) => {
    const ion = pick(r, [
      { name: 'potassium', out: [3, 4, 5, 10], in: [100, 120, 140] },
      { name: 'sodium', out: [120, 145, 160], in: [10, 12, 15] },
    ] as const);
    const out = pick(r, ion.out);
    const inside = pick(r, ion.in);
    const answer = 61.5 * Math.log10(out / inside);
    return {
      q: `In a cell, there are ${inside} mmol/l of ${ion.name} inside and ${out} mmol/l outside. What is the equilibrium potential? Use E = 61.5 mV × log₁₀(outside / inside).`,
      answer,
      within: 1.5,
      unit: 'mV',
      explain: `61.5 × log₁₀(${out} / ${inside}) = ${show(answer, 0)} mV. ${answer < 0 ? 'There is more of it inside, so the inside must be negative to hold it back.' : 'There is more of it outside, so the inside must be positive to keep it out.'}`,
    };
  }),
  sum('2.2', 'Tenfold steps', (r) => {
    const n = pick(r, [10, 100, 1000]);
    const inside = r() < 0.5;
    const answer = (inside ? -61.5 : 61.5) * Math.log10(n);
    return {
      q: `A cell has ${n} times as many positive ions of one kind ${inside ? 'inside as outside' : 'outside as inside'}. Each factor of ten is worth 61.5 mV. What is the equilibrium potential of this ion? Think of the sign.`,
      answer,
      within: 1.5,
      unit: 'mV',
      explain: `${n} is ${Math.log10(n)} ${n === 10 ? 'step' : 'steps'} of ten, so ${show(Math.abs(answer), 1)} mV. The sign: the ion wants to run ${inside ? 'out, and a negative inside' : 'in, and a positive inside'} stops it.`,
    };
  }),
  sum('2.4', 'Time to arrive', (r) => {
    const cm = step(r, 20, 100, 10);
    const speed = pick(r, [1, 2, 5, 10, 20, 50]);
    const answer = (cm / 100 / speed) * 1000;
    return {
      q: `An axon is ${cm} cm long and carries its spikes at ${speed} ${speed === 1 ? 'metre' : 'metres'} per second. How long does a spike need from one end to the other?`,
      answer,
      within: Math.max(0.2, answer * 0.02),
      unit: 'ms',
      explain: `${show(cm / 100)} m / ${speed} m/s = ${show(cm / 100 / speed, 4)} s, and this is ${show(answer, 1)} ms. ${speed <= 2 ? 'This is the speed of thin axons without myelin, for example those for slow pain.' : 'Without myelin, an axon of normal thickness could not reach this speed.'}`,
    };
  }),
  sum('2.4', 'Thicker axon', (r) => {
    const k = pick(r, [4, 9, 16, 25, 100]);
    const v = pick(r, [0.5, 1, 2]);
    const answer = v * Math.sqrt(k);
    return {
      q: `An axon without myelin carries spikes at ${v} ${v === 1 ? 'metre' : 'metres'} per second. Another one is ${k} times as thick. How fast is it? For bare axons, the speed grows with the square root of the thickness.`,
      answer,
      within: 0.02,
      unit: 'm/s',
      explain: `√${k} = ${Math.sqrt(k)}, so ${v} × ${Math.sqrt(k)} = ${show(answer)} m/s. ${k} times as thick for only ${Math.sqrt(k)} times the speed: this is a poor deal, and the reason why myelin is so useful.`,
    };
  }),
  sum('2.4', 'Speed from two places', (r) => {
    const speed = pick(r, [20, 25, 40, 50]);
    const cm = pick(r, [20, 30, 40]);
    const t1 = step(r, 3, 6);
    const t2 = t1 + (cm / 100 / speed) * 1000;
    return {
      q: `A doctor stimulates a nerve at the wrist, and the muscle of the thumb answers after ${show(t1, 1)} ms. Then the doctor stimulates ${cm} cm higher up, and it answers after ${show(t2, 1)} ms. How fast is the nerve?`,
      answer: speed,
      within: speed * 0.03,
      unit: 'm/s',
      explain: `The extra ${cm} cm cost ${show(t2 - t1, 1)} ms: ${show(cm / 100)} m / ${show((t2 - t1) / 1000, 4)} s = ${speed} m/s. With two places, the time at the synapse drops out. ${speed <= 25 ? 'This is slow for the arm. The myelin may be damaged.' : 'This is a normal value for the arm, or close to it.'}`,
    };
  }),
  sum('2.6', 'Enough to fire?', (r) => {
    const rest = pick(r, [-70, -68, -65]);
    const threshold = pick(r, [-55, -52, -50]);
    const e = pick(r, [0.5, 1, 1.5, 2]);
    const inh = pick(r, [0, 2, 4]);
    const answer = Math.ceil((threshold - rest + inh) / e - 1e-9);
    return {
      q: `A neuron rests at ${show(rest)} mV and fires at ${show(threshold)} mV. Each EPSP that reaches the hillock adds ${e} mV.${inh ? ` At the same time, inhibition takes away ${inh} mV.` : ''} How many EPSPs must arrive together so that it fires?`,
      answer,
      within: 0,
      unit: 'EPSPs',
      explain: `It needs ${threshold - rest} mV${inh ? ` and ${inh} mV more against the inhibition, so ${threshold - rest + inh} mV` : ''}. ${threshold - rest + inh} / ${e} = ${show((threshold - rest + inh) / e)}${Number.isInteger((threshold - rest + inh) / e) ? '' : `, so ${answer}`}. We simply add them here. In a real neuron, each new EPSP adds a little less than the one before.`,
    };
  }),
  sum('3.1', 'A detector adds up', (r) => {
    const w = [step(r, 1, 3), step(r, 1, 3), -step(r, 1, 3), step(r, 1, 2)];
    const x = w.map(() => (r() < 0.65 ? 1 : 0));
    if (!x.some(Boolean)) x[0] = 1;
    const answer = w.reduce((s, k, i) => s + k * x[i]!, 0);
    const on = w.filter((_, i) => x[i]);
    return {
      q: `A model neuron has four inputs with the weights ${w.map(signed).join(', ')}. The inputs are ${x.join(', ')} (1 means active). What is the sum?`,
      answer,
      within: 0,
      unit: '',
      explain: `${on.length === 1 ? `Only one input is active, so the sum is its weight, ${show(answer)}` : `Only active inputs count: ${on.map(part).join(' + ')} = ${show(answer)}`}. If the threshold is 3, the neuron ${answer >= 3 ? 'fires' : 'stays silent'}.`,
    };
  }),
  sum('3.2', 'How many must say yes?', (r) => {
    const n = step(r, 4, 9);
    const w = pick(r, [0.2, 0.25, 0.5]);
    const need = step(r, 2, n);
    const theta = round(w * need);
    return {
      q: `A neuron has ${n} inputs, all with the weight ${w}. It fires when the sum is at least ${theta}. How many inputs must be active?`,
      answer: need,
      within: 0,
      unit: 'inputs',
      explain: `${theta} / ${w} = ${need}. ${need === n ? 'So all of them must be active: this is an AND.' : `So any ${need} of the ${n} are enough. With one it would be an OR, with ${n} an AND, and here it is something in between.`}`,
    };
  }),
  sum('3.4', 'One step of learning', (r) => {
    const w = step(r, 0.2, 0.9, 0.1);
    const eta = pick(r, [0.1, 0.2, 0.5]);
    const x = pick(r, [1, 1, 0.5]);
    const should = r() < 0.5;
    const answer = w + eta * (should ? 1 : -1) * x;
    return {
      q: `A perceptron ${should ? 'was silent, but it should have fired' : 'fired, but it should have been silent'}. One of its inputs was ${x} and has the weight ${w}. The learning rate is ${eta}. What is the new weight? New weight = old weight + learning rate × error × input.`,
      answer,
      within: 0.005,
      unit: '',
      explain: `The error is right answer − own answer = ${should ? '1 − 0 = +1' : '0 − 1 = −1'}. So the weight changes by ${eta} × ${should ? '1' : '(−1)'} × ${x} = ${signed(round(answer - w))}, from ${w} to ${show(answer)}.`,
    };
  }),
  sum('5.2', 'Noise in the mean', (r) => {
    const s = pick(r, [10, 20, 30]);
    const n = pick(r, [25, 100, 400]);
    const answer = s / Math.sqrt(n);
    return {
      q: `In a single trial, the EEG has ${s} microvolts of noise. You take the mean of ${n} trials. How much noise is left? It falls with the square root of the number of trials.`,
      answer,
      within: 0.02,
      unit: 'µV',
      explain: `${s} / √${n} = ${s} / ${Math.sqrt(n)} = ${show(answer)} µV. To halve this once more, you need four times as many trials: ${4 * n}.`,
    };
  }),
  sum('5.4', 'What is left of the tracer', (r) => {
    const k = step(r, 1, 5);
    const min = k * 110;
    const answer = 100 / 2 ** k;
    return {
      q: `The fluorine in the sugar for a PET scan has a half-life of 110 minutes. How much of its radioactivity is left after ${Math.floor(min / 60)} hours and ${min % 60} minutes?`,
      answer,
      within: Math.max(0.2, answer * 0.03),
      unit: '%',
      explain: `${min} minutes are ${k} ${k === 1 ? 'half-life' : 'half-lives'}: ${Array.from({ length: k + 1 }, (_, i) => show(100 / 2 ** i, 1)).join(' → ')}%. After a day, only about a hundredth of a percent is left, so the tracer is made on the same day.`,
    };
  }),
  sum('6.1', 'Dioptres', (r) => {
    const cm = pick(r, [10, 20, 25, 40, 50]);
    const answer = 100 / cm;
    return {
      q: `A lens brings the light of a star to a point ${cm} cm behind it. What is its power in dioptres? Power = 1 / focal length in metres.`,
      answer,
      within: 0.05,
      unit: 'dioptres',
      explain: `1 / ${show(cm / 100)} m = ${show(answer, 1)} dioptres. Your whole eye has about 60, most of it in the cornea.`,
    };
  }),
  sum('6.7', 'Cortex for a small thing', (r) => {
    const e = pick(r, [0, 1, 2, 5, 10, 20]);
    const answer = 17.3 / (e + 0.75);
    return {
      q: `In V1, one degree of your view gets 17.3 / (E + 0.75) millimetres of cortex, where E is the distance from the centre in degrees. How much is it at ${e} degrees${e === 0 ? ', right in the centre' : ''}?`,
      answer,
      within: Math.max(0.05, answer * 0.02),
      unit: 'mm',
      explain: `17.3 / ${show(e + 0.75)} = ${show(answer, 1)} mm. In the very centre it is 23 mm${e ? `, about ${show(23.07 / answer, 0)} times as much` : ', and at 10 degrees only 1.6 mm'}. That is why you look straight at what you want to read.`,
    };
  }),
  sum('6.8', 'Where is the mug?', (r) => {
    const m = pick(r, [-10, -5, 5, 10]);
    const e = pick(r, [-20, -10, 10, 20]);
    const h = pick(r, [-15, -5, 5, 15]);
    const answer = m + e - h;
    const side = (x: number) => `${Math.abs(x)}° to the ${x > 0 ? 'right' : 'left'}`;
    return {
      q: `A mug lies ${side(m)} of the point that you look at. Your eyes are turned ${side(e)}, and your hand is ${side(h)}. By how many degrees must the hand move? Right is positive, left is negative: way = mug on the retina + eyes − hand.`,
      answer,
      within: 0,
      unit: '°',
      explain: `${show(m)} + ${part(e)} − ${part(h)} = ${show(answer)}${answer ? `, so ${side(answer)}` : ', so the hand is already there'}. The dorsal stream does this sum all the time, and you never notice it.`,
    };
  }),
  sum('7.3', 'Distance between receptors', (r) => {
    const n = pick(r, [4, 16, 25, 64, 100]);
    const answer = 10 / Math.sqrt(n);
    return {
      q: `On a patch of skin, there are ${n} touch receptors in each square centimetre, in a regular grid. How far is it from one to the next? Distance = 10 mm / √number.`,
      answer,
      within: 0.05,
      unit: 'mm',
      explain: `10 / √${n} = ${show(answer, 1)} mm. To feel a gap between two points, a quiet receptor must lie between two active ones, so about ${show(2 * answer, 1)} mm are needed here.`,
    };
  }),
  sum('8.4', 'Learning from surprise', (r) => {
    const v = pick(r, [0, 20, 40, 60, 80]);
    const alpha = pick(r, [0.25, 0.5]);
    const comes = v === 0 || r() < 0.65;
    const lambda = comes ? 100 : 0;
    const answer = v + alpha * (lambda - v);
    return {
      q: `An animal expects a loud noise after a light, with a strength of ${v} out of 100. This time, the noise ${comes ? 'comes (100)' : 'does not come (0)'}. How strong is the expectation now? New = old + ${alpha} × (what came − what was expected).`,
      answer,
      within: 0.5,
      unit: '',
      explain: `The surprise is ${lambda} − ${v} = ${show(lambda - v)}. ${v} + ${alpha} × ${part(lambda - v)} = ${show(answer)}. ${comes ? 'With each repetition, the surprise gets smaller, and so does the step.' : 'This is extinction. In a real brain, however, the old memory is not deleted.'}`,
    };
  }),
  sum('9.1', 'Heritability from twins', (r) => {
    const dz = step(r, 0.15, 0.4, 0.05);
    const mz = round(dz + step(r, 0.1, 0.4, 0.05));
    const answer = 200 * (mz - dz);
    return {
      q: `For some trait, identical twins have a correlation of ${mz}, and fraternal twins of ${dz}. Estimate the heritability in percent: 2 × (identical − fraternal).`,
      answer,
      within: 0.5,
      unit: '%',
      explain: `2 × (${mz} − ${dz}) = ${show(answer / 100)}, so ${show(answer, 0)}%. This says something about the differences within a group. It says nothing about one person.`,
    };
  }),
  sum('9.4', 'Once around the loop', (r) => {
    const g = pick(r, [0.2, 0.5, 0.6, 0.75, 0.8, 0.9]);
    const answer = 1 / (1 - g);
    return {
      q: `A push of 1 goes once around a loop and comes back as ${g}. Then it goes round again, and again. To how much does it add up in the end? The sum is 1 / (1 − g).`,
      answer,
      within: 0.03,
      unit: '',
      explain: `1 / (1 − ${g}) = 1 / ${show(1 - g)} = ${show(answer)}. The closer g comes to 1, the more a small help matters: ${g} instead of ${show(g - 0.1)} makes ${show(answer, 1)} out of ${show(1 / (1.1 - g), 1)}.`,
    };
  }),
  sum('9.5', 'How many people?', (r) => {
    const d = pick(r, [0.2, 0.4, 0.5, 0.8, 1]);
    const answer = 16 / d ** 2;
    return {
      q: `A treatment has an effect size of ${d}. As a rule of thumb, a trial needs 16 / d² people in each group to find it in eight of ten cases. How many is this?`,
      answer,
      within: Math.max(0.6, answer * 0.01),
      unit: 'people per group',
      explain: `16 / ${show(d * d)} = ${show(answer, 0)}. Half the effect needs four times as many people. This is why small studies overlook real but modest effects.`,
    };
  }),
];

/**
 * Read what a student typed: “−89”, “-89 mV”, “0,5” and “400 000” are all fine. “1.200” can mean 1.2 or 1200,
 * depending on the country, so both are returned. Empty when there is no number.
 */
export function readNumbers(text: string): number[] {
  const t = text
    .trim()
    .replace(/[−–—]/g, '-')
    .replace(/(\d)[\s\u202f\u00a0'’](?=\d{3}(?!\d))/g, '$1');
  const m = /[-+]?\s*(\d+(?:[.,]\d+)*|[.,]\d+)/.exec(t);
  if (!m) return [];
  const s = m[0].replace(/\s/g, '');
  const out: number[] = [];
  if ((s.match(/[.,]/g) ?? []).length <= 1) out.push(Number(s.replace(',', '.')));
  if (/^[-+]?[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) out.push(Number(s.replace(/[.,]/g, '')));
  return out.filter(Number.isFinite);
}
export const fits = (text: string, answer: number, within: number): boolean => readNumbers(text).some((x) => Math.abs(x - answer) <= within + 1e-9);
/** An answer as one would write it down */
export const written = (x: number): string => (Math.abs(x) >= 10_000 ? Math.round(x).toLocaleString('en-GB') : show(x, Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2));
