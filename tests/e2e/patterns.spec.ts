import { test, expect } from '@playwright/test';

test('coat patterns: strong inhibition gives spots, weak inhibition a plain coat', async ({ page }) => {
  await page.goto('lab/coat-patterns/?preset=random');
  const el = page.locator('nc-coat-patterns');
  await el.locator('.play').click();
  await expect(el.locator('.r-kind')).toHaveText('spots', { timeout: 15_000 });
  await el.locator('.k').fill('0.4');
  await expect(el.locator('.r-kind')).toHaveText('plain dark', { timeout: 20_000 });
});

test('coat patterns: a cell explains its sum', async ({ page }) => {
  await page.goto('lab/coat-patterns/?preset=labyrinth');
  const el = page.locator('nc-coat-patterns');
  await el.locator('.skin').focus();
  await page.keyboard.press('ArrowRight');
  await expect(el.locator('.caption')).toContainText('Near disc');
});

test('coat patterns: the fish grows', async ({ page }) => {
  await page.goto('lab/coat-patterns/?preset=grow');
  const el = page.locator('nc-coat-patterns');
  await expect(el.locator('.r-size')).toHaveText('54 cells');
  await el.locator('.play').click();
  await expect(el.locator('.r-size')).not.toHaveText('54 cells', { timeout: 10_000 });
});

test('ocular dominance: an eye covered early loses territory for good', async ({ page }) => {
  test.slow();
  await page.goto('lab/ocular-dominance/?preset=early');
  const el = page.locator('nc-ocular-dominance');
  await el.locator('.play').click();
  await expect(el.locator('.caption')).toContainText('did not come back', { timeout: 45_000 });
  expect(parseInt((await el.locator('.r-left').textContent()) ?? '100', 10)).toBeLessThan(30);
});

test('ocular dominance: eyes can be covered by hand', async ({ page }) => {
  await page.goto('lab/ocular-dominance/');
  const el = page.locator('nc-ocular-dominance');
  const left = el.getByRole('button', { name: /^Left eye/ });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await el.getByRole('button', { name: 'Step a day' }).click();
  await expect(el.locator('.caption')).toContainText('The left eye is covered.');
});
