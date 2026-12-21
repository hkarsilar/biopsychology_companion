import { test, expect } from '@playwright/test';

test('logic neuron: raising the threshold turns OR into AND', async ({ page }) => {
  await page.goto('lab/logic-neuron/');
  const el = page.locator('nc-logic-neuron');
  await expect(el.locator('.result')).toContainText('2 of 4 right');
  await expect(el.locator('.result')).toContainText('A OR B');
  await el.locator('.th').fill('1.5');
  await expect(el.locator('.result')).toContainText('Four out of four');
  await expect(el.locator('[data-task="and"] .ok')).toBeVisible();
});

test('logic neuron: every possible task has a working solution, and XOR has none', async ({ page }) => {
  await page.goto('lab/logic-neuron/');
  const el = page.locator('nc-logic-neuron');
  for (const id of ['and', 'or', 'not', 'but-not', 'nor', 'nand']) {
    await el.locator(`[data-task="${id}"]`).click();
    await el.getByRole('button', { name: 'Show a solution' }).click();
    await expect(el.locator('.result')).toContainText('Four out of four');
  }
  await el.locator('[data-task="xor"]').click();
  await el.getByRole('button', { name: 'Let the computer try everything' }).click();
  await expect(el.locator('.result')).toContainText('Not one works. The best get 3 of 4 right.');
});

test('logic neuron: rows of the truth table set the inputs', async ({ page }) => {
  await page.goto('lab/logic-neuron/');
  const el = page.locator('nc-logic-neuron');
  await el.getByRole('button', { name: 'Set A to 1 and B to 1' }).click();
  await expect(el.locator('.netview')).toHaveAttribute('aria-label', /Input A is on, input B is on\. The sum is 2/);
});
