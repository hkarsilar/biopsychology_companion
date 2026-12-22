/** Six places in the brain, six questions, and what somebody answers when one place is gone. */
export type Area = 'v1' | 'v4' | 'mt' | 'loc' | 'ffa' | 'attend';
export type Ask = 'colour' | 'move' | 'face' | 'shape' | 'left' | 'guess';

export const ASKS: { id: Ask; q: string }[] = [
  { id: 'colour', q: 'Which strawberries are ripe?' },
  { id: 'move', q: 'Can we cross in front of the tram?' },
  { id: 'face', q: 'Which of the three is your sister?' },
  { id: 'shape', q: 'What is this in front of you?' },
  { id: 'left', q: 'What do you see on the square?' },
  { id: 'guess', q: 'A dot moved on your left. Guess: up or down?' },
];

export interface Answer {
  ok: boolean;
  say: string;
}
/** What everybody answers who has no problem with this question */
export const FINE: Record<Ask, string> = {
  colour: '“Those in the left box. The others are still green.”',
  move: '“No, wait. It is coming quite fast.”',
  face: '“The one in the middle. That is Noor.”',
  shape: '“A key.”',
  left: '“A man with balloons, the tram, my sister and two others, the tea, the fruit stall.”',
  guess: '“Up. I have seen it.”',
};

export interface Place {
  id: Area;
  name: string;
  where: string;
  /** The name of the condition */
  called: string;
  /** What you see now, and what it means */
  view: string;
  wrong: Partial<Record<Ask, string>>;
  /** Right answers that sound different from everybody else's */
  odd?: Partial<Record<Ask, string>>;
}
export const PLACES: Place[] = [
  {
    id: 'v1', name: 'V1 on the right', where: 'at the back, on the inner side', called: 'Left hemianopia, with blindsight',
    view: 'Everything to the left of where you look is gone. Move your eyes (the pointer, or the arrow keys): the hole comes with you. Nothing is black there. There is just nothing.',
    wrong: { left: '“My sister, somebody else, the tea, the fruit stall. Let me look around … ah, and here is a man with balloons.”' },
    odd: { guess: '“I have not seen anything. If you insist: up.” (Right. And right again in 9 of 10 times.)', move: '“I do not see a tram, but I hear one. Let me look to the left. No, wait, it is coming.”' },
  },
  {
    id: 'v4', name: 'V4 on both sides', where: 'below, on the way to the temporal lobe', called: 'Achromatopsia',
    view: 'The colours are gone. The eyes and their cones are fine. People say that the world looks dirty rather than like an old film, and that food is hard to look at.',
    wrong: { colour: '“They are all dark grey. I would have to taste them.”' },
  },
  {
    id: 'mt', name: 'MT on both sides', where: 'on the outer side, between three lobes', called: 'Akinetopsia',
    view: 'The movement is gone. You see one picture after the other, and things are suddenly somewhere else. Watch the tram, and then the tea.',
    wrong: { move: '“It is far away. Yes, let us … no! Now it is here!”' },
    odd: { guess: '“It was low, and then it was high. So it must have moved up.”' },
  },
  {
    id: 'loc', name: 'LOC on both sides', where: 'on the outer side and below, behind the ear', called: 'Visual form agnosia',
    view: 'All the pieces are there, with their colours and edges. But they do not come together to things.',
    wrong: { shape: '“Something shiny. There is a round part, and some corners. A bracelet? May I touch it? Oh, a key.”', face: '“I see hair and something blue. Is this a person?”', left: '“Red. Many lines. Something bright on top. I cannot tell you what it is.”' },
    odd: { colour: '“If the red ones are the strawberries: those on the left.”' },
  },
  {
    id: 'ffa', name: 'FFA', where: 'below, in the fusiform gyrus, above all on the right', called: 'Prosopagnosia',
    view: 'You see three faces, with eyes, noses and mouths. They only do not tell you who it is. One is like the other. You have to go by the hair, the clothes or the voice.',
    wrong: { face: '“Could one of them say something? … Ah, that is Noor’s voice.”' },
  },
  {
    id: 'attend', name: 'The lower parietal lobe on the right', where: 'on the outer side, above the ear', called: 'Neglect of the left side',
    view: 'The picture on the left is complete, and it arrives. But nothing in you turns to it, and you do not notice that something is missing. Somebody has to call your attention to it.',
    wrong: { left: '“The tea and the fruit stall. And somebody with dark curls. That is all.”', move: '“Which tram?”', guess: '“Which dot? There is nothing.”' },
  },
];
export const placeOf = (id: Area): Place => PLACES.find((p) => p.id === id)!;
export function answer(area: Area | null, ask: Ask): Answer {
  const p = area ? placeOf(area) : null;
  const bad = p?.wrong[ask];
  return bad ? { ok: false, say: bad } : { ok: true, say: p?.odd?.[ask] ?? FINE[ask] };
}
/** A question that was asked already and speaks against this place */
export function against(truth: Area, guess: Area, asked: Ask[]): Ask | null {
  return asked.find((a) => answer(truth, a).ok !== answer(guess, a).ok) ?? null;
}
/** Which places are still possible after these questions? */
export const possible = (truth: Area, asked: Ask[]): Area[] => PLACES.map((p) => p.id).filter((g) => against(truth, g, asked) === null);
