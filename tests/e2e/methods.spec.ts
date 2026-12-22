import { expect, test } from '@playwright/test';

test('Gall’s notebook: leaving out cases proves a wrong theory', async ({ page }) => {
  await page.goto('lab/galls-notebook/');
  const el = page.locator('nc-galls-notebook');
  for (let i = 0; i < 12; i++) {
    const fits = (await el.locator('.who').textContent())!.includes('It fits.');
    await el.getByRole('button', { name: fits ? 'Write it down' : 'Explain it away' }).click();
  }
  await expect(el.locator('.say')).toContainText('you left out 6 of 12 people');
  await el.getByRole('button', { name: '200 visitors, Gall’s way' }).click();
  await expect(el.locator('.say')).toContainText('What a discovery!');
  await el.getByRole('button', { name: '200 visitors, all written down' }).click();
  await expect(el.locator('.say')).toContainText('No relation');
});

test('lesion map: only patients who fail lead you astray', async ({ page }) => {
  await page.goto('lab/lesion-map/?preset=trap');
  const el = page.locator('nc-lesion-map');
  const say = el.locator('.say');
  await expect(say).toContainText('300 patients', { timeout: 30000 });
  await el.getByText('Show the hidden place').click();
  const off = async () => Number((await say.textContent())!.match(/is (\d+) mm/)![1]);
  expect(await off()).toBeGreaterThan(30);
  await el.getByText('Fail against pass').click();
  await expect(say).not.toContainText('This map cannot tell');
  expect(await off()).toBeLessThan(15);
});

test('one system or two: only two systems give a double dissociation', async ({ page }) => {
  await page.goto('lab/two-patients/?preset=single');
  const el = page.locator('nc-two-patients');
  await expect(el.locator('.say')).toContainText('only a single one');
  await el.getByText('A system for each test').click();
  await el.locator('input.a0').fill('80');
  await el.locator('input.b0').fill('0');
  await el.locator('input.b1').fill('80');
  await el.locator('input.gap').fill('0');
  await expect(el.locator('.say')).toContainText('A double dissociation.');
});

test('brain waves: cells apart are nearly silent, a blink is loud', async ({ page }) => {
  await page.goto('lab/brain-waves/?preset=apart');
  const el = page.locator('nc-brain-waves');
  await expect(el.locator('.say')).toContainText('Every cell for itself');
  await el.getByText('Deep sleep').click();
  await expect(el.locator('.say')).toContainText('delta waves');
  await el.getByText('Hum from the power line').click();
  await expect(el.locator('.say')).toContainText('louder than the brain');
  await el.getByText('Filter at 50 Hz').click();
  await expect(el.locator('.say')).toContainText('The hum is gone');
});

test('ERP: the P3 appears with many tones and only with attention', async ({ page }) => {
  await page.goto('lab/erp-average/');
  const el = page.locator('nc-erp-average');
  await el.getByRole('button', { name: 'One tone' }).click();
  await expect(el.locator('.say')).toContainText('Can you see an answer');
  await el.getByRole('button', { name: '200 tones' }).click();
  await expect(el.locator('.say')).toContainText('the P3', { timeout: 30000 });
  await el.getByText('ignore the tones').click();
  await expect(el.locator('.say')).toContainText('the P3 is gone', { timeout: 30000 });
});

test('inverse problem: a good fit in the wrong place', async ({ page }) => {
  await page.goto('lab/inverse-problem/?preset=strip');
  const el = page.locator('nc-inverse-problem');
  const show = el.getByRole('button', { name: 'Show what was really there' });
  await expect(show).toBeDisabled();
  await el.locator('.c-head').focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 12; i++) await page.keyboard.press('.');
  await expect(show).toBeEnabled();
  await show.click();
  await expect(el.locator('.say')).toContainText('A whole strip of cortex');
});
