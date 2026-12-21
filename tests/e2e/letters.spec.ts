import { test, expect } from '@playwright/test';

test('letter reader: a shifted H fools the templates but not the hidden layer', async ({ page }) => {
  await page.goto('lab/letter-net/?preset=moved');
  const el = page.locator('nc-letter-net');
  await page.evaluate(() => (document.querySelector('nc-letter-net') as HTMLElement & { applyPreset(n: string): void }).applyPreset('moved'));
  await expect(el.locator('.says')).toContainText('Hidden layer: H ✓');
  await expect(el.locator('.says')).toContainText('Templates: V ✗');
});

test('letter reader: you can draw, and destroying cells hurts the templates more', async ({ page }) => {
  await page.goto('lab/letter-net/');
  const el = page.locator('nc-letter-net');
  await el.getByRole('button', { name: 'Empty the pad' }).click();
  await expect(el.locator('.says')).toHaveText('The pad is empty.');
  const box = (await el.locator('.pad').boundingBox())!;
  // An L
  await page.mouse.move(box.x + box.width * 0.28, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.28, box.y + box.height * 0.8, { steps: 8 });
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.8, { steps: 8 });
  await page.mouse.up();
  await expect(el.locator('.says')).toContainText('Hidden layer: L');
  await el.locator('.lost').fill('8');
  await expect(el.locator('.loss')).toContainText('completely lost the letters');
});

test('pandemonium: demons accept a T on its head, and a word decides between E and F', async ({ page }) => {
  await page.goto('lab/pandemonium/');
  const el = page.locator('nc-pandemonium');
  await expect(el.locator('.verdict')).toContainText('says: E!');
  await el.getByRole('button', { name: 'T', exact: true }).click();
  await el.getByRole('button', { name: 'Turn it upside down' }).click();
  await expect(el.locator('.verdict')).toContainText('says: T!');
  await expect(el.locator('.why')).toContainText('cannot see that the figure looks wrong');
  await page.goto('lab/pandemonium/?lines=abcegh');
  await expect(el.locator('.verdict')).toContainText('E and F');
  await el.getByText('In front of OX').click();
  await expect(el.locator('.verdict')).toContainText('says: F!');
});

test('pandemonium: lines can be switched with the keyboard', async ({ page }) => {
  await page.goto('lab/pandemonium/?lines=');
  const el = page.locator('nc-pandemonium');
  const line = el.getByRole('button', { name: 'Centre, upper half' });
  await line.focus();
  await page.keyboard.press('Enter');
  await expect(line).toHaveAttribute('aria-pressed', 'true');
});
