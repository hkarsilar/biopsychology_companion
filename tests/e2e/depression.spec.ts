import { expect, test } from '@playwright/test';

test('one diagnosis: two people who share one symptom', async ({ page }) => {
  await page.goto('lab/one-diagnosis/');
  const el = page.locator('nc-one-diagnosis');
  await expect(el.locator('.h0')).toContainText('This counts as a depressive episode');
  await expect(el.locator('.say')).toContainText('Still open: Daan');
  const daan = (i: number) => el.locator(`.s[data-k="1"][data-i="${i}"]`);
  for (const i of [2, 4, 6, 8]) await daan(i).click();
  await expect(el.locator('.h1')).toContainText('4 of 9');
  await daan(1).click();
  // Noor and Daan now both have a changed appetite
  await expect(el.locator('.say')).toContainText('Fewer is not possible');
  await daan(2).click();
  await expect(el.locator('.say')).toContainText('even that one is the opposite');
  await el.getByRole('button', { name: 'Somebody else with the same diagnosis' }).click();
  await expect(el.locator('.h1')).toContainText('This counts');
});

test('how long do you look: a depression that turns out to be something else', async ({ page }) => {
  await page.goto('lab/how-long/?preset=short');
  const el = page.locator('nc-how-long');
  await expect(el.locator('.say')).toContainText('Two very bad weeks in a row');
  await el.getByRole('button', { name: 'One depressive episode' }).click();
  await expect(el.locator('.say')).toContainText('Not this time: bipolar I disorder');
  await expect(el.locator('.say')).toContainText('This mistake is made all the time');
  await el.getByRole('button', { name: 'Fenna' }).click();
  await el.getByText('All six years', { exact: true }).click();
  await el.getByRole('button', { name: 'One depressive episode' }).click();
  await expect(el.locator('.say')).toContainText('Yes: one depressive episode');
});

test('a hundred lives: four questions, four numbers', async ({ page }) => {
  await page.goto('lab/hundred-lives/');
  const el = page.locator('nc-hundred-lives');
  const n = async () => Number(await el.locator('.n').textContent());
  const seen = [await n()];
  for (const q of ['In the last 12 months', 'At any time so far', 'At any time in the whole life']) {
    await el.getByText(q, { exact: true }).click();
    seen.push(await n());
  }
  expect([...seen].sort((a, b) => a - b)).toEqual(seen);
  expect(seen[2]).toBeGreaterThan(3 * seen[1] - 4);
  await el.locator('.c-town').focus();
  await page.keyboard.press('ArrowDown');
  await expect(el.locator('.life')).toContainText('years old');
  await el.getByRole('button', { name: 'Another town' }).click();
  await expect(el.locator('.n')).not.toHaveText('');
});

test('trees in a storm: one tree grows back, the other one does not', async ({ page }) => {
  await page.goto('lab/trees-in-a-storm/');
  const el = page.locator('nc-trees-in-a-storm');
  await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('After 1 week');
  for (let i = 0; i < 15; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('The tree in the hippocampus has grown back');
  await el.getByRole('button', { name: '16: week 16 is quiet' }).click();
  await expect(el.getByRole('button', { name: '16: week 16 is hard' })).toBeVisible();
  await expect(el.locator('.say')).toContainText('opposite directions');
});

test('which came first: one scan is not enough, two studies are', async ({ page }) => {
  await page.goto('lab/which-came-first/?preset=second');
  const el = page.locator('nc-which-came-first');
  await el.getByRole('button', { name: /^One scan/ }).click();
  await expect(el.locator('.say')).toContainText('it fits all three worlds');
  await el.getByRole('button', { name: /^Twins/ }).click();
  await expect(el.locator('.say')).toContainText('still fit two worlds');
  await el.getByRole('button', { name: /^Ask about childhood/ }).click();
  await expect(el.locator('.say')).toContainText('Only one answer is left');
  await el.getByRole('button', { name: 'A smaller one makes depression more likely' }).click();
  await expect(el.locator('.say')).toContainText('Yes:');
  await el.getByRole('button', { name: 'Another world' }).click();
  await expect(el.locator('.find')).toContainText('Choose a study');
});

test('a loop with a brake: the tablet does not work when the brain is hard of hearing', async ({ page }) => {
  await page.goto('lab/loop-with-a-brake/?preset=tablet');
  const el = page.locator('nc-loop-with-a-brake');
  await el.locator('.reset').click();
  await el.getByText('Two days and nights', { exact: true }).click();
  await el.locator('input.ears').fill('25');
  for (let i = 0; i < 11; i++) await el.locator('.step').click();
  await el.getByRole('button', { name: 'A tablet that looks like cortisol' }).click();
  for (let i = 0; i < 5; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('in spite of the tablet');
});

test('hours and weeks: the cell brakes on the first day, the mood follows later', async ({ page }) => {
  await page.goto('lab/hours-and-weeks/?preset=day');
  const el = page.locator('nc-hours-and-weeks');
  for (let i = 0; i < 8; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('The autoreceptors notice it');
  await el.getByText('ten weeks', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('First your guess');
  await el.locator('.c-plot').focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowUp');
  for (let k = 0; k < 4; k++) {
    await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowUp');
  }
  for (let i = 0; i < 10; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('Ten weeks later');
  await expect(el.locator('.say')).toContainText('first two weeks. That is what many people expect');
  await el.getByText('stops after two weeks', { exact: true }).click();
  for (let i = 0; i < 10; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('hardly any of the benefit');
});

test('a nursery for neurons: tablets need new neurons, and new neurons need weeks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('lab/cell-nursery/?preset=early');
  const el = page.locator('nc-cell-nursery');
  await el.getByRole('button', { name: 'Test the mice today' }).click();
  await expect(el.locator('.say')).toContainText('still there is nothing to see');
  for (let i = 0; i < 4; i++) await el.locator('.step').click();
  await el.getByRole('button', { name: 'Test the mice today' }).click();
  await expect(el.locator('.say')).toContainText('Day 28');
  await expect(el.locator('.say')).toContainText('This is more than chance');
  for (const b of [0, 1]) await el.locator(`input[data-b="${b}"][data-k="xray"]`).check();
  await el.getByRole('button', { name: 'Test the mice today' }).click();
  await expect(el.locator('.say')).toContainText('here the tablets do nothing');
  await el.locator('input[data-b="0"][data-k="wheel"]').check();
  await el.getByRole('button', { name: 'Test the mice today' }).click();
  await expect(el.locator('.say')).toContainText('Change only one');
});

test('a day without tryptophan: healthy people and people who recovered with an SSRI', async ({ page }) => {
  await page.goto('lab/without-tryptophan/');
  const el = page.locator('nc-without-tryptophan');
  for (let i = 0; i < 6; i++) await el.locator('.step').click();
  await expect(el.locator('tr[data-g="healthy"] td').first()).toHaveText('0');
  await el.getByRole('button', { name: /^Some people need it/ }).click();
  await expect(el.locator('.why')).toContainText('do not believe it yet');
  await el.getByText('Well again with an SSRI', { exact: true }).first().click();
  for (let i = 0; i < 6; i++) await el.locator('.step').click();
  await expect(el.locator('tr[data-g="ssri"] td').first()).toHaveText('6');
  await expect(el.locator('.why')).toContainText('This fits all five rows');
});

test('the downward spiral: a loss that stays, a cut that helps', async ({ page }) => {
  await page.goto('lab/spiral/?preset=loss');
  const el = page.locator('nc-spiral');
  for (let i = 0; i < 16; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('the mood is still low');
  await el.getByRole('button', { name: 'Cut this arrow' }).click();
  await expect(el.locator('.say')).toContainText('cannot keep itself going');
  for (let i = 0; i < 6; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('The episode is over');
  await el.locator('.reset').click();
  await expect(el.locator('.say')).toContainText('Everything is quiet');
  await expect(el.getByRole('button', { name: 'Cut this arrow' })).toBeVisible();
  // the same loss with weak arrows
  await page.goto('lab/spiral/?preset=weak');
  for (let i = 0; i < 18; i++) await el.locator('.step').click();
  await expect(el.locator('.say')).toContainText('Back to normal');
  await el.locator('.c-net').focus();
  await page.keyboard.press('ArrowRight');
  await expect(el.locator('.quote')).toContainText('the darker it gets');
});

test('the journal and the drawer: small studies, then a large one', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('lab/journal-and-drawer/');
  const el = page.locator('nc-journal-and-drawer');
  await expect(el.locator('.m1')).toContainText('+');
  for (let i = 0; i < 3; i++) await el.getByRole('button', { name: 'Twenty studies' }).click();
  await expect(el.locator('.say')).toContainText('60 studies');
  await expect(el.locator('.say')).toContainText('look into the drawer');
  await el.getByText('40,000', { exact: true }).click();
  for (let i = 0; i < 3; i++) await el.getByRole('button', { name: 'One study' }).click();
  await el.getByRole('button', { name: 'No', exact: true }).click();
  await expect(el.locator('.say')).toContainText('Yes, you are right');
  await el.getByRole('button', { name: 'Another gene' }).click();
  await expect(el.locator('.say')).toContainText('One famous study');
});

test('the treatment bench: tablets need weeks, and an early stop costs', async ({ page }) => {
  await page.goto('lab/treatment-bench/');
  const el = page.locator('nc-treatment-bench');
  const step = async (n: number) => {
    for (let i = 0; i < n; i++) await el.locator('.step').click();
  };
  await expect(el.locator('.say')).toContainText('all of them ill');
  await step(12);
  await expect(el.locator('.say')).toContainText('Nobody gets a treatment');
  await el.locator('.reset').click();
  await el.getByRole('button', { name: 'SSRI tablets' }).click();
  await expect(el.getByRole('button', { name: 'SSRI tablets' })).toHaveAttribute('aria-pressed', 'true');
  await step(2);
  await expect(el.locator('.say')).toContainText('change slowly');
  await step(10);
  await expect(el.locator('.say')).toContainText('Without a treatment, it would be');
  await expect(el.locator('.say')).toContainText('What would you do now?');
  await el.getByRole('button', { name: 'SSRI tablets' }).click();
  await step(14);
  await expect(el.locator('.say')).toContainText('are ill again');
  // somebody else
  const before = await el.locator('.who').first().textContent();
  await el.locator('.c-town').focus();
  await page.keyboard.press('ArrowRight');
  await expect(el.locator('.who').first()).not.toHaveText(before!);
  await expect(el.locator('.who').first()).toContainText('Person 46');
});

test('what did the tablet do: sugar looks good until the comparison is fair', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('lab/what-the-tablet-did/?preset=nobody');
  const el = page.locator('nc-what-the-tablet-did');
  await el.getByRole('button', { name: 'One trial' }).click();
  await expect(el.locator('.say')).toContainText('the tablet takes away');
  await expect(el.locator('.say')).toContainText('only sugar');
  await expect(el.locator('.blind')).toBeDisabled();
  await el.getByText('with a dummy tablet', { exact: true }).click();
  await el.getByText('Nobody knows who gets what').click();
  await el.getByRole('button', { name: 'Twenty trials' }).click();
  await expect(el.locator('.c-all')).toHaveAttribute('aria-label', /21 trials so far/);
  await el.locator('.seen').check();
  await expect(el.locator('.c-dots')).toHaveAttribute('aria-label', /tablet 0\.0/);
  await el.getByText('a secret', { exact: true }).click();
  await expect(el.locator('.seen')).toBeDisabled();
  await el.getByRole('button', { name: 'Twenty trials' }).click();
  await el.getByRole('button', { name: 'No, it is sugar' }).click();
  await expect(el.locator('.sc')).toContainText('of 1 right');
  await el.getByRole('button', { name: 'Next secret tablet' }).click();
  await expect(el.locator('.say')).toContainText('does not say what is in it');
});
