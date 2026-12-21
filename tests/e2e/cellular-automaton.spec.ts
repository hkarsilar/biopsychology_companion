import { test, expect } from '@playwright/test';

const sim = (page: import('@playwright/test').Page) => page.locator('nc-cellular-automaton');

test('stepping adds a row, and pointing at a cell explains it', async ({ page }) => {
  await page.goto('lab/cellular-automaton/?preset=step');
  const el = sim(page);
  await expect(el.locator('.r-on')).toHaveText('1');
  await el.getByRole('button', { name: 'Step', exact: true }).click();
  await expect(el.locator('.r-step')).toHaveText('1');
  await expect(el.locator('.r-on')).toHaveText('3');
  await el.locator('.view').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(el.locator('.caption')).toContainText('Step 1.');
  await expect(el.locator('.cards button.hit')).toHaveCount(1);
});

test('flipping a card changes the rule number', async ({ page }) => {
  await page.goto('lab/cellular-automaton/?rule=30');
  const el = sim(page);
  await el.locator('.cards button[data-i="7"]').click();
  await expect(el.locator('.rule')).toHaveValue('158');
  await el.getByRole('button', { name: 'Mirror' }).click();
  await expect(el.locator('.rule')).toHaveValue('214');
});

test('the map of rules opens a chosen rule', async ({ page }) => {
  await page.goto('lab/cellular-automaton/?preset=atlas');
  const el = sim(page);
  await el.getByRole('button', { name: 'Next rule' }).click();
  await expect(el.locator('.r-step')).toHaveText('31');
  await el.getByRole('button', { name: 'Open this rule' }).click();
  await expect(el.locator('input[name="mode"][value="line"]')).toBeChecked();
  await expect(el.locator('.rule')).toHaveValue('31');
});

test('a glider keeps its five cells, and a lone cell dies', async ({ page }) => {
  await page.goto('lab/cellular-automaton/?preset=glider');
  const el = sim(page);
  await expect(el.locator('.r-step')).not.toHaveText('0', { timeout: 10_000 });
  await expect(el.locator('.r-on')).toHaveText('5');
  await el.getByRole('button', { name: 'Clear', exact: true }).click();
  await el.locator('.view').click({ position: { x: 100, y: 100 } });
  await expect(el.locator('.r-on')).toHaveText('1');
  await el.getByRole('button', { name: 'Step', exact: true }).click();
  await expect(el.locator('.r-state')).toHaveText('died out');
});
