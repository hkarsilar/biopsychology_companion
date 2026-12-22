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
