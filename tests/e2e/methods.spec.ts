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
