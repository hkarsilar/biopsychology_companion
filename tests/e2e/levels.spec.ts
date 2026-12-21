import { test, expect } from '@playwright/test';

test('level zoom: buttons and rungs travel between levels', async ({ page }) => {
  await page.goto('lab/level-zoom/');
  const el = page.locator('nc-level-zoom');
  await expect(el.locator('.name')).toHaveText('Individual');
  await el.getByRole('button', { name: 'Zoom in' }).click();
  await expect(el.locator('.name')).toHaveText('Brain');
  await el.getByRole('button', { name: /^Molecule/ }).click();
  await expect(el.locator('.name')).toHaveText('Molecule');
  await expect(el.getByRole('button', { name: 'Zoom in' })).toBeDisabled({ timeout: 10_000 });
});

test('level zoom: a ripple reaches every level', async ({ page }) => {
  await page.goto('lab/level-zoom/');
  const el = page.locator('nc-level-zoom');
  await el.getByRole('button', { name: /practise the piano/ }).click();
  await expect(el.locator('.rungs .fx.on')).toHaveCount(8, { timeout: 10_000 });
  await el.getByRole('button', { name: 'Clear' }).click();
  await expect(el.locator('.rungs .fx.on')).toHaveCount(0);
});

const percent = async (el: import('@playwright/test').Locator) => parseInt((await el.textContent()) ?? '0', 10);

test('flocking: habits make a flock', async ({ page }) => {
  await page.goto('lab/flocking/?preset=flock');
  const order = page.locator('nc-flocking .r-order');
  await expect.poll(() => percent(order), { timeout: 40_000 }).toBeGreaterThan(80);
});

test('flocking: without habits there is no flock', async ({ page }) => {
  await page.goto('lab/flocking/?preset=strangers');
  const el = page.locator('nc-flocking');
  await expect(el.locator('.caption')).toContainText('No habits at all');
  await page.waitForTimeout(2500);
  expect(await percent(el.locator('.r-order'))).toBeLessThan(40);
});
