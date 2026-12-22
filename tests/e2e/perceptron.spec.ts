import { test, expect } from '@playwright/test';

test('berry school: a mistake changes the weights, and an easy set gets learned', async ({ page }) => {
  await page.goto('lab/perceptron/');
  const el = page.locator('nc-perceptron');
  await expect(el.locator('.verdict')).toContainText('not learned anything yet');
  await el.getByRole('button', { name: 'Next berry' }).click();
  await expect(el.locator('.state')).toContainText('Round 1, berry 1 of 16');
  await el.getByRole('button', { name: '50 rounds' }).click();
  await expect(el.locator('.state')).toContainText('A whole round without a mistake');
});

test('berry school: the crossed berries can never be learned', async ({ page }) => {
  await page.goto('lab/perceptron/?set=crossed');
  const el = page.locator('nc-perceptron');
  await el.getByRole('button', { name: '50 rounds' }).click();
  await expect(el.locator('.state')).toContainText('No straight border can separate these berries');
});

test('berry school: berries can be added with the mouse and the keyboard', async ({ page }) => {
  await page.goto('lab/perceptron/?set=own');
  const el = page.locator('nc-perceptron');
  await expect(el.locator('.verdict')).toContainText('no berries yet');
  const map = el.locator('.map');
  await map.click({ position: { x: 120, y: 100 } });
  await expect(map).toHaveAttribute('aria-label', /Map of 1 berries/);
  await map.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(map).toHaveAttribute('aria-label', /Map of 2 berries/);
});

test('teacher: the neuron learns the mark instead of the capybara', async ({ page }) => {
  await page.goto('lab/teacher/?course=photos');
  const el = page.locator('nc-teacher');
  await el.getByRole('button', { name: 'Train until it is done' }).click();
  await expect(el.locator('.state')).toContainText('all 30 training pictures are right');
  await el.getByRole('button', { name: 'Test it with 200 new pictures' }).click();
  const shares = (await el.locator('.exams strong').allTextContents()).map((s) => parseInt(s, 10));
  expect(shares).toHaveLength(3);
  expect(shares[0]).toBeGreaterThan(90);
  expect(shares[1]).toBeLessThan(75);
  expect(shares[2]).toBeLessThan(40);
});

test('teacher: drawing your own picture does not teach the neuron', async ({ page }) => {
  await page.goto('lab/teacher/');
  const el = page.locator('nc-teacher');
  await el.locator('.pic button').nth(24).click();
  await expect(el.locator('.verdict')).toContainText('your own picture');
  await expect(el.locator('.state')).toContainText('has not seen any of them yet');
});
