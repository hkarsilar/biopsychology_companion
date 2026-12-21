import { test, expect } from '@playwright/test';

test('frog: all five kinds of answer can be collected', async ({ page }) => {
  await page.goto('lab/frog/');
  const el = page.locator('nc-frog');
  for (const name of ['Molecules', 'Nerve cells', 'Purpose', 'Growing up', 'Evolution']) {
    await el.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(el.locator('.panel')).toBeVisible();
  }
  await expect(el.locator('.tally')).toContainText('Five answers, all of them true');
});

test('frog: each answer can break the catch', async ({ page }) => {
  for (const [preset, says] of [
    ['no-calcium', 'without calcium the muscle cannot pull'],
    ['still-fly', 'for this frog there is no fly'],
    ['full', 'its brain lets it pass'],
    ['tadpole', 'has no tongue to throw'],
    ['stinging', 'leaves them alone'],
  ]) {
    await page.goto(`lab/frog/?preset=${preset}`);
    await expect(page.locator('nc-frog .verdict')).toContainText(says, { timeout: 15_000 });
  }
});

test('frog: with everything in place the fly is caught', async ({ page }) => {
  await page.goto('lab/frog/');
  await expect(page.locator('nc-frog .verdict')).toContainText('Caught.', { timeout: 15_000 });
});

test('frog: the age slider reaches the week of the first catch', async ({ page }) => {
  await page.goto('lab/frog/?preset=tadpole');
  const el = page.locator('nc-frog');
  await el.locator('.age').fill('13');
  await expect(el.locator('.verdict')).toContainText('lives on its own shrinking tail');
  await el.locator('.age').fill('14');
  await expect(el.locator('.verdict')).toContainText('real strike');
});
