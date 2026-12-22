import { expect, test } from '@playwright/test';

test('one meadow: the sign can only be read in ultraviolet, the mouse only by its heat', async ({ page }) => {
  await page.goto('lab/wavelength-camera/?preset=camera');
  const el = page.locator('nc-wavelength-camera');
  await expect(el.getByText('✓ Read the sign')).toHaveCount(0);
  await el.locator('input.wave').fill('135');
  await expect(el.locator('.say')).toContainText('Ultraviolet');
  await expect(el.getByText('Read the sign')).toContainText('✓');
});

test('focus the eye: minus glasses for a long eye, two powers for an old one', async ({ page }) => {
  await page.goto('lab/focus-the-eye/?preset=long');
  const el = page.locator('nc-focus-the-eye');
  await expect(el.locator('.s-far')).toHaveText('✗ blurred');
  await expect(el.locator('.s-phone')).toHaveText('✓ sharp');
  await el.locator('input.glasses').fill('-3');
  await expect(el.locator('.s-far')).toHaveText('✓ sharp');
  await expect(el.locator('.say')).toContainText('short-sighted');
  await el.getByRole('button', { name: 'My arms are too short' }).click();
  await el.locator('input.glasses').fill('2.5');
  await expect(el.locator('.s-phone')).toHaveText('✓ sharp');
  await expect(el.locator('.s-far')).toHaveText('✗ blurred');
  await expect(el.locator('.say')).toContainText('two powers');
});

test('eyes on a head: a rabbit is safe, a cat lands', async ({ page }) => {
  await page.goto('lab/eyes-on-a-head/?preset=rabbit');
  const el = page.locator('nc-eyes-on-a-head');
  const night = el.getByRole('button', { name: 'One night' });
  for (let i = 0; i < 20; i++) await night.click();
  await expect(el.locator('.n-see')).toHaveText('20 of 20');
  await el.locator('input.cat').fill('180');
  await el.getByRole('button', { name: 'Cat' }).click();
  await expect(el.locator('.c-strip')).toHaveAttribute('aria-label', /not in the picture/);
  for (let i = 0; i < 20; i++) await night.click();
  expect(Number((await el.locator('.n-see').textContent())!.split(' ')[0])).toBeLessThan(17);
  expect(Number((await el.locator('.n-hit').textContent())!.split(' ')[0])).toBeGreaterThan(13);
});
