import { test, expect } from '@playwright/test';

test('hidden layer: one weight turns a network that computes OR into XOR', async ({ page }) => {
  await page.goto('lab/xor/');
  const el = page.locator('nc-xor');
  await page.evaluate(() => (document.querySelector('nc-xor') as HTMLElement & { applyPreset(n: string): void }).applyPreset('almost'));
  await expect(el.locator('.result')).toContainText('3 of 4 right');
  await expect(el.locator('.result')).toContainText('Set the output neuron');
  await el.locator('.out-b').fill('-1');
  await expect(el.locator('.result')).toContainText('Four out of four');
});

test('hidden layer: all three recipes solve XOR, and the rows set the inputs', async ({ page }) => {
  await page.goto('lab/xor/');
  const el = page.locator('nc-xor');
  await expect(el.locator('.result')).not.toContainText('Four out of four');
  for (const name of ['OR, but not AND', 'Two specialists', 'At least one, and not both']) {
    await el.getByRole('button', { name: `Show “${name}”` }).click();
    await expect(el.locator('.result')).toContainText('Four out of four');
  }
  await el.getByRole('button', { name: /^1, 0/ }).click();
  await expect(el.locator('.netview')).toHaveAttribute('aria-label', /A is 1, B is 0\..*The output gets 2 and fires/);
});

test('hidden layer: a link restores the network', async ({ page }) => {
  await page.goto('lab/xor/?task=same&net=-1,-1,-0.5,1,1,1.5,1,1,0.5');
  const el = page.locator('nc-xor');
  await expect(el.locator('.result')).toContainText('Four out of four');
  await expect(el.locator('[data-goal="same"]')).toHaveAttribute('aria-pressed', 'true');
});

test('practice: wrong sums get a hint, and the solution shows the work', async ({ page }) => {
  await page.goto('lab/net-practice/');
  const el = page.locator('nc-net-practice');
  await el.locator('.in-0').fill('99');
  await el.getByRole('button', { name: 'Check' }).click();
  await expect(el.locator('[data-i="0"] .fb')).toContainText('Check the sum again');
  await el.getByRole('button', { name: 'Show the solution' }).click();
  await expect(el.locator('[data-i="2"] .work')).toContainText(/so it (fires|is silent)/);
  await expect(el.locator('.score')).toBeEmpty();
});
