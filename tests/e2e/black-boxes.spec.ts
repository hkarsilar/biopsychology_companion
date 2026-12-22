import { test, expect } from '@playwright/test';

test('three boxes: the right guesses are found without opening the lids', async ({ page }) => {
  await page.goto('lab/black-boxes/');
  const el = page.locator('nc-black-boxes');
  await el.locator('.a').fill('48');
  await el.locator('.b').fill('45');
  await el.getByRole('button', { name: 'Ask all three' }).click();
  for (const i of [0, 1, 2]) await expect(el.locator(`[data-box="${i}"] .answer`)).toHaveText('93');
  // The slowest machine for this sum is the one that counts
  const ms = async (i: number) => {
    const t = (await el.locator(`[data-box="${i}"] .time`).textContent())!;
    return parseFloat(t.replace('after ', '')) * (t.includes(' ms') ? 1 : 1000);
  };
  const times = [await ms(0), await ms(1), await ms(2)];
  const order = [0, 1, 2].sort((a, b) => times[a] - times[b]);
  const methods = ['memory', 'columns', 'count'];
  for (let k = 0; k < 3; k++) await el.locator(`[data-g="${order[k]}"]`).selectOption(methods[k]);
  await el.getByRole('button', { name: 'Check my guesses' }).click();
  await expect(el.locator('.verdict')).toContainText('All three are right');
  await expect(el.locator('.inside').first()).toBeHidden();
  await el.getByRole('button', { name: 'Open the boxes' }).click();
  await expect(el.locator('.inside').first()).toBeVisible();
});

test('three boxes: another material keeps the sums and changes the clock', async ({ page }) => {
  await page.goto('lab/black-boxes/');
  const el = page.locator('nc-black-boxes');
  await el.getByRole('button', { name: 'Ask 25 other sums' }).click();
  await expect(el.locator('.verdict')).toContainText('25 sums measured');
  await el.getByText('A computer chip').click();
  await expect(el.locator('[data-box="0"] .time')).toContainText('ns');
  await expect(el.locator('.verdict')).toContainText('25 sums measured');
});
