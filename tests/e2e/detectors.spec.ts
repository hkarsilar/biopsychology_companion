import { test, expect } from '@playwright/test';

test('detector: inhibition makes the upright-bar cell specific', async ({ page }) => {
  await page.goto('lab/detector/');
  const el = page.locator('nc-detector');
  await expect(el.locator('.result')).toHaveText('8 out of 10 right.');
  // Paint a minus next to the bar in every row
  for (let row = 0; row < 5; row++) {
    const cell = el.locator(`.weights button[data-i="${row * 5 + 1}"]`);
    await cell.click();
    await cell.click();
    await expect(cell).toHaveAttribute('data-w', '-1');
  }
  await expect(el.locator('.result')).toContainText('Ten out of ten');
});

test('detector: works with the keyboard', async ({ page }) => {
  await page.goto('lab/detector/?preset=empty');
  const el = page.locator('nc-detector');
  await el.locator('.weights button').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(el.locator('.weights button[data-i="6"]')).toHaveAttribute('data-w', '1');
});

test('mystery cell: the right answer is accepted, a wrong one gets a hint', async ({ page }) => {
  await page.goto('lab/mystery-cell/?seed=5&kind=place');
  const el = page.locator('nc-mystery-cell');
  const angle = await el.evaluate((n) => (n as unknown as { cell: { angle: number } }).cell.angle);
  await el.locator('.angle').fill(String((angle + 60) % 180));
  await el.getByLabel('A bar that moves in one direction').check();
  await el.getByRole('button', { name: 'Check my answer' }).click();
  await expect(el.locator('.answer')).toContainText('not right yet');
  await el.locator('.angle').fill(String(angle));
  await el.getByLabel('A bar at one exact place').check();
  await el.getByRole('button', { name: 'Check my answer' }).click();
  await expect(el.locator('.answer')).toContainText('Right! This is a simple cell');
  await expect(el.locator('.r-solved')).toHaveText('1');
});

test('mystery cell: a sweep at the best angle makes it fire', async ({ page }) => {
  await page.goto('lab/mystery-cell/?seed=8&kind=anywhere');
  const el = page.locator('nc-mystery-cell');
  const c = await el.evaluate((n) => (n as unknown as { cell: { angle: number; x: number; y: number } }).cell);
  await el.locator('.angle').fill(String(c.angle));
  const box = (await el.locator('.screen').boundingBox())!;
  await page.mouse.move(box.x + (c.x / 16) * box.width, box.y + (c.y / 9) * box.height, { steps: 5 });
  await page.waitForTimeout(300);
  await el.getByRole('button', { name: 'Sweep it' }).click();
  await expect.poll(async () => parseInt((await el.locator('.r-best').textContent()) ?? '0', 10), { timeout: 12_000 }).toBeGreaterThan(20);
});
