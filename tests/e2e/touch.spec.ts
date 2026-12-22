import { expect, test } from '@playwright/test';

test('hold the cup: the hand alone, then without any force', async ({ page }) => {
  await page.goto('lab/hold-the-cup/');
  const el = page.locator('nc-hold-the-cup');
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('Safe on the table', { timeout: 30000 });
  await expect(el.locator('.res')).toContainText('The hand alone, with feeling');
  await el.getByText('You decide', { exact: true }).click();
  await el.locator('input.grip').fill('10.8');
  await expect(el.locator('.say')).not.toContainText('Move the slider', { timeout: 10000 });
});

test('an arm in the dark: five lights with the keys', async ({ page }) => {
  await page.goto('lab/arm-in-the-dark/');
  const el = page.locator('nc-arm-in-the-dark');
  await el.locator('.pad').focus();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1700);
  }
  await expect(el.locator('tbody tr').first()).toContainText('cm', { timeout: 10000 });
  await el.getByText('Light off', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('The room is dark');
});
