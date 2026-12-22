import { expect, test } from '@playwright/test';

test('the way of the rod: move the way out, and read the notes', async ({ page }) => {
  await page.goto('lab/gages-rod/');
  const el = page.locator('nc-gages-rod');
  await expect(el.locator('.say')).toContainText('It all fits', { timeout: 30000 });
  await expect(el.locator('.bars .m').first()).toContainText('Left frontal lobe');
  await el.locator('input.ay').fill('-10');
  await expect(el.locator('.say')).toContainText('paralysed on his right side');
  await expect(el.locator('.fits .no').first()).toContainText('He walked up the stairs');
  await el.locator('input.ay').fill('38');
  await el.locator('input.ax').fill('14');
  await expect(el.locator('.say')).toContainText('both frontal lobes are hit');
  await el.getByRole('button', { name: 'Above' }).click();
  await el.locator('.c-3d').focus();
  await page.keyboard.press('ArrowLeft');
});

test('the rule has changed: my cups, then somebody else', async ({ page }) => {
  await page.goto('lab/the-rule-has-changed/');
  const el = page.locator('nc-the-rule-has-changed');
  const trays = ['orange', 'blue', 'green', 'pink'];
  for (let i = 0; i < 6; i++) {
    const now = (await el.locator('.mine').getAttribute('aria-label'))!;
    await page.keyboard.press('Tab');
    await el.locator('.trays button').nth(trays.findIndex((c) => now.startsWith(c))).click();
    await expect(el.locator('.verdict')).toContainText('Yes');
  }
  // The rule is another one now
  const now = (await el.locator('.mine').getAttribute('aria-label'))!;
  await el.locator('.trays button').nth(trays.findIndex((c) => now.startsWith(c))).click();
  await expect(el.locator('.verdict')).toContainText('No');
  await el.getByText('A person with a damaged frontal lobe').click();
  await el.getByRole('button', { name: 'Let them play' }).click();
  await el.getByRole('button', { name: 'To the end' }).click();
  await expect(el.locator('.verdict')).toContainText('the last cup');
  await expect(el.locator('tbody tr').last()).toContainText(/\d/);
});

test('how a story grows: sort all eight', async ({ page }) => {
  await page.goto('lab/how-a-story-grows/');
  const el = page.locator('nc-how-a-story-grows');
  await el.getByRole('button', { name: '1. Recorded at the time' }).click();
  await expect(el.locator('.say')).toContainText('Yes.');
  await el.getByRole('button', { name: 'Next sentence' }).click();
  await el.getByRole('button', { name: '1. Recorded at the time' }).click();
  await expect(el.locator('.say')).toContainText('No: no source at all');
  await el.getByRole('button', { name: 'Next sentence' }).click();
  for (let i = 0; i < 6; i++) {
    await el.getByRole('button', { name: '2. Written down years later' }).click();
    await el.locator('.next').click();
  }
  await expect(el.locator('.count')).toContainText('All eight sorted');
  await expect(el.locator('.say')).toContainText('of 8');
});

test('three theories: the needle, and a row of the table', async ({ page }) => {
  await page.goto('lab/three-theories/?preset=needle');
  const el = page.locator('nc-three-theories');
  for (const n of ['James and Lange', 'Cannon and Bard', 'Schachter and Singer']) {
    await el.getByText(n, { exact: true }).click();
    await el.locator('.go').click();
    await expect(el.locator('.say')).toContainText('What was found', { timeout: 15000 });
  }
  await expect(el.locator('tbody tr').nth(2)).toContainText('does not fit');
  await expect(el.locator('tbody tr').nth(2).locator('.yes')).toHaveCount(2);
});

test('read the dials: guess, take the story, and the computer', async ({ page }) => {
  await page.goto('lab/read-the-dials/');
  const el = page.locator('nc-read-the-dials');
  await el.getByRole('button', { name: '1. Anger' }).click();
  await expect(el.locator('.scores')).toContainText('of 1');
  await el.getByRole('button', { name: 'Next person' }).click();
  await el.locator('input.told').check();
  await expect(el.locator('.scene')).not.toContainText('you do not know');
  await el.getByRole('button', { name: 'Let a computer guess 600 people' }).click();
  await expect(el.locator('.grid td')).toHaveCount(36);
});

test('the face in between: a muscle, a mixture, and the test', async ({ page }) => {
  await page.goto('lab/the-face-between/');
  const el = page.locator('nc-the-face-between');
  await el.getByRole('button', { name: 'Anger', exact: true }).click();
  await expect(el.locator('.say')).toContainText('the word “anger”');
  await el.locator('input.m-corners').fill('100');
  await expect(el.locator('.o-m-corners')).toContainText('100 up');
  await el.getByText('Mix two faces', { exact: true }).click();
  await el.locator('input.mix').fill('100');
  await expect(el.locator('.say')).toContainText('Surprise, in its purest form');
  await el.getByText('Test yourself', { exact: true }).click();
  for (let i = 0; i < 14; i++) {
    await expect(el.locator('.count')).toContainText(`Face ${i + 1} of 14`);
    await page.waitForTimeout(450);
    await el.locator(i % 2 ? '.say-a' : '.say-b').click();
  }
  await expect(el.locator('.count')).toContainText('Finished');
});

test('two alarms: guess, show, and cut the nerves', async ({ page }) => {
  await page.goto('lab/two-alarms/');
  const el = page.locator('nc-two-alarms');
  await el.locator('.g-heart').fill('0.7');
  await expect(el.locator('.t-heart')).toHaveText('5 seconds');
  await el.locator('.g-cortisol').fill('1');
  await el.getByRole('button', { name: 'Show the answer' }).click();
  await expect(el.locator('.t-heart')).toContainText('very close');
  await expect(el.locator('.t-cortisol')).toContainText('times too early');
  await el.locator('.when').fill('3.25');
  await expect(el.locator('.say')).toContainText('Now the cortisol arrives');
  await el.getByText('The nerves to the adrenal glands are cut', { exact: true }).click();
  await expect(el.locator('.t-adrenaline')).toHaveText('missing');
  await expect(el.locator('.t-cortisol')).not.toHaveText('missing');
});

test('a loop with a brake: stress, a weak brake, and a tablet', async ({ page }) => {
  await page.goto('lab/loop-with-a-brake/');
  const el = page.locator('nc-loop-with-a-brake');
  await el.getByRole('button', { name: '15 minutes of stress' }).click();
  for (let i = 0; i < 5; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('The brake.');
  await el.locator('input.ears').fill('20');
  await expect(el.locator('.o-ears')).toHaveText('20%');
  await el.getByText('Two days and nights', { exact: true }).click();
  await el.locator('input.ears').fill('100');
  await el.locator('.step').click();
  await el.getByRole('button', { name: 'A tablet that looks like cortisol' }).click();
  for (let i = 0; i < 5; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('The morning is missing');
});

test('where is the loop broken: two patients', async ({ page }) => {
  await page.goto('lab/broken-loop/');
  const el = page.locator('nc-broken-loop');
  await el.getByRole('button', { name: 'Order: Cortisol at 8 in the morning' }).click();
  await expect(el.locator('.c-morning')).toContainText('too low');
  await el.getByRole('button', { name: 'The pituitary gland is silent' }).click();
  await expect(el.locator('.say')).toContainText('does not fit');
  await el.getByRole('button', { name: 'Order: ACTH at 8 in the morning' }).click();
  await expect(el.locator('.c-acth')).toContainText('too high');
  await el.getByRole('button', { name: 'The adrenal glands are destroyed' }).click();
  await expect(el.locator('.say')).toContainText('Yes, with 2 tests');
  await el.getByRole('button', { name: 'Next person' }).click();
  await expect(el.locator('.story')).toContainText('Mr Okafor');
});

test('teach a fear: build a plan, run it, and change the volunteer', async ({ page }) => {
  await page.goto('lab/teach-a-fear/');
  const el = page.locator('nc-teach-a-fear');
  await el.getByRole('button', { name: 'blue alone', exact: true }).click();
  await expect(el.locator('.plan li')).toHaveCount(2);
  for (let i = 0; i < 6; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('At the last picture');
  await el.getByText('Without amygdalas', { exact: true }).click();
  for (let i = 0; i < 6; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('No sweat, not once');
  await el.locator('.plan button').first().click();
  await expect(el.locator('.plan button').first()).toContainText('× 4');
});

test('teach a fear: the fear is back after a night', async ({ page }) => {
  await page.goto('lab/teach-a-fear/?preset=night');
  const el = page.locator('nc-teach-a-fear');
  await el.locator('input.guess').fill('40');
  for (let i = 0; i < 14; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('come back over night');
});

test('snake or stick: a few steps, then the alarm', async ({ page }) => {
  await page.goto('lab/snake-or-stick/');
  const el = page.locator('nc-snake-or-stick');
  for (let i = 0; i < 12; i++) {
    await el.getByRole('button', { name: i % 2 ? 'Jump!' : 'Walk on' }).click();
    if (i < 11) await el.getByRole('button', { name: 'Next step' }).click();
  }
  await expect(el.locator('.w-say')).toContainText('Twelve steps are done');
  await el.getByText('Set the alarm for 1000 walks', { exact: true }).click();
  await el.getByRole('button', { name: 'Show the best setting' }).click();
  await expect(el.locator('.s-say')).toContainText('wrong nearly every time');
  await el.getByText('Only the slow road', { exact: true }).click();
  await expect(el.locator('.s-say')).toContainText('4 of 10 snakes bite');
});

test('no gut feeling: one lunch, and three hundred', async ({ page }) => {
  await page.goto('lab/no-gut-feeling/');
  const el = page.locator('nc-no-gut-feeling');
  await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('The feeling is a small push');
  await el.locator('input.feeling').fill('0');
  await expect(el.locator('.say')).toContainText('no lunch at all');
  await el.locator('input.care').fill('0');
  await expect(el.locator('.say')).toContainText('like throwing dice');
});

test('four decks: sixty cards, three questions, then a player', async ({ page }) => {
  await page.goto('lab/four-decks/');
  const el = page.locator('nc-four-decks');
  const say = ['I have no idea', 'I have a feeling', 'I know it'];
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 20; i++) await el.locator('.deck').nth(i % 4).click();
    await expect(el.locator('.deck').first()).toBeDisabled();
    await el.getByRole('button', { name: say[k] }).click();
  }
  await expect(el.locator('.count')).toHaveText('60 of 60 cards');
  await expect(el.locator('.say')).toContainText('back and forth');
  await expect(el.locator('.deck').first()).toContainText('10 cards:');
  await el.getByText('Build a player', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('This player learns');
  await el.getByRole('button', { name: 'A player with a damaged vmPFC' }).click();
  await expect(el.locator('.say')).toContainText('A loss does not hurt this player');
});

test('the lever and the push: twelve answers, then two voices', async ({ page }) => {
  await page.goto('lab/lever-and-push/');
  const el = page.locator('nc-lever-and-push');
  for (let i = 0; i < 12; i++) {
    const uses = /backpack/.test((await el.locator('.tale').textContent()) ?? '');
    await el.getByRole('button', { name: uses ? 'No, I would not' : 'Yes, I would' }).click();
  }
  await expect(el.locator('.say')).toContainText('What stopped you is using a person');
  await el.getByRole('button', { name: 'Now mix two voices' }).click();
  await el.locator('input.alarm').fill('0');
  await expect(el.locator('.say')).toContainText('The alarm is off');
});
