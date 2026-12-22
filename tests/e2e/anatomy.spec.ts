import { test, expect } from '@playwright/test';

test('wire an animal: a net moves everything, ganglia only the touched place', async ({ page }) => {
  await page.goto('lab/wire-an-animal/');
  const el = page.locator('nc-wire-an-animal');
  await el.getByRole('button', { name: 'Touch here' }).click();
  await expect(el.locator('.say')).toContainText('The whole body shrinks');
  await expect(el.locator('[data-row="net"] .time')).toContainText('ms');
  await expect(el.locator('[data-row="brain"] .time')).toHaveText('touch it first');
  await el.getByText('Cords and ganglia').first().click();
  await el.getByRole('button', { name: 'Touch here' }).click();
  await expect(el.locator('.say')).toContainText('Only the touched place bends away');
  await el.getByText('A brain in front').first().click();
  await el.getByRole('button', { name: 'Touch here' }).click();
  await expect(el.locator('.say')).toContainText('tells all muscles to swim away');
});

test('wire an animal: only an animal with a brain finds the food', async ({ page }) => {
  await page.goto('lab/wire-an-animal/?preset=net');
  const el = page.locator('nc-wire-an-animal');
  await el.getByText('Click to drop food').click();
  await el.getByRole('button', { name: 'Drop food in front' }).click();
  await expect(el.locator('.say')).toContainText('Nothing happens');
  await el.getByText('A brain in front').first().click();
  await el.getByRole('button', { name: 'Drop food in front' }).click();
  await expect(el.locator('.say')).toContainText('It found the food', { timeout: 15000 });
});

test('brain sizes: every measure asks for a guess first', async ({ page }) => {
  await page.goto('lab/brain-sizes/');
  const el = page.locator('nc-brain-sizes');
  await expect(el.locator('.list .fill')).toHaveCount(0);
  await el.locator('.guess').selectOption('elephant');
  await el.getByRole('button', { name: 'Show me' }).click();
  await expect(el.locator('.why')).toContainText('You guessed: African elephant');
  await expect(el.locator('.list li').first()).toContainText('Sperm whale');
  await el.getByText('Neurons in cortex').click();
  await el.locator('.guess').selectOption('human');
  await el.getByRole('button', { name: 'Show me' }).click();
  await expect(el.locator('.why')).toContainText('You were right');
});

test('stand up: dorsal turns in the back, and the quiz keeps score', async ({ page }) => {
  await page.goto('lab/stand-up/?t=100');
  const el = page.locator('nc-stand-up');
  await expect(el.locator('.say')).toContainText('dorsal now points backwards');
  await el.getByRole('button', { name: 'Test yourself' }).click();
  await expect(el.locator('.ask')).toContainText('points towards');
  await el.getByRole('button', { name: 'ventral', exact: true }).click();
  await expect(el.locator('.why')).toContainText(/Yes\.|Not quite\./);
  await expect(el.locator('.score')).toContainText('of 1 right');
  await el.getByText('Words for a standing person').click();
  await expect(el.locator('.say')).toContainText('anterior is the same as ventral');
});

test('brain slicer: names the place, and hide and seek gives directions', async ({ page }) => {
  await page.goto('lab/brain-slicer/');
  const el = page.locator('nc-brain-slicer');
  await expect(el.locator('.here')).toContainText('Thalamus');
  await el.getByRole('slider', { name: /Coronal cut/ }).fill('60');
  await expect(el.locator('.here')).toContainText('60 mm anterior');
  await el.getByRole('button', { name: 'Play hide and seek' }).click();
  await expect(el.locator('.ask')).toContainText('Find: the cerebellum');
  await el.getByRole('button', { name: 'Which way?' }).click();
  await expect(el.locator('.ask')).toContainText('posterior');
  await el.getByRole('slider', { name: /Coronal cut/ }).fill('-60');
  await el.getByRole('slider', { name: /Horizontal cut/ }).fill('-35');
  await expect(el.locator('.ask')).toContainText('Found: the cerebellum');
});
