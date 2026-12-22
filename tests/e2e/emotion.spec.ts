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
