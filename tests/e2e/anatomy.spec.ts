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

test('nerve clinic: a test shows the broken nerve, and a diagnosis is judged', async ({ page }) => {
  await page.goto('lab/nerve-clinic/?nerve=7&side=left');
  const el = page.locator('nc-nerve-clinic');
  await el.getByRole('button', { name: 'Smile and close your eyes' }).click();
  await expect(el.locator('.result')).toContainText('left side of the face does not move');
  await el.getByRole('button', { name: 'Show your tongue' }).click();
  await expect(el.locator('.result')).toContainText('comes out straight');
  await el.getByText('Find the damaged nerve').click();
  await expect(el.locator('.count')).toContainText('Patient 1');
  // Try nerve after nerve until the right one is found
  for (const b of await el.locator('.nerves button').all()) {
    await b.click();
    if (await el.getByRole('button', { name: 'Next patient' }).isVisible()) break;
  }
  await expect(el.locator('.verdict')).toContainText('Yes');
  await expect(el.locator('.count')).toContainText('solved: 1');
});

test('gas and brake: the jaguar speeds up the heart, and drugs cut the pedals', async ({ page }) => {
  await page.goto('lab/gas-and-brake/');
  const el = page.locator('nc-gas-and-brake');
  const rate = async () => Number((await el.locator('.r-heart').textContent())!.match(/\d+/)![0]);
  expect(await rate()).toBeLessThan(85);
  await el.locator('.speed').selectOption('3');
  await el.getByText('A jaguar!').click();
  await expect(el.locator('.say')).toContainText('full gas');
  await expect.poll(rate, { timeout: 15000 }).toBeGreaterThan(140);
  await expect(el.locator('tr[data-o="saliva"] .now')).toHaveText('dry');
  await page.goto('lab/gas-and-brake/?preset=bare');
  await expect(el.locator('.r-heart')).toContainText('100 per minute');
});

test('brain fluid: a blocked aqueduct raises the pressure, and a shunt lowers it', async ({ page }) => {
  await page.goto('lab/csf-plumbing/');
  const el = page.locator('nc-csf-plumbing');
  await expect(el.locator('.two')).toBeVisible();
  const pressure = async () => Number((await el.locator('.p').textContent())!.match(/\d+/)![0]);
  await expect.poll(pressure).toBeLessThan(13);
  await el.locator('.speed').selectOption('180');
  await el.getByRole('button', { name: 'aqueduct' }).click();
  await expect(el.locator('.say')).toContainText('The narrowest place is shut');
  await expect.poll(pressure, { timeout: 15000 }).toBeGreaterThan(17);
  await el.locator('.speed').selectOption('60');
  await el.getByText('Place a shunt').click();
  await expect.poll(pressure, { timeout: 15000 }).toBeLessThan(15);
});

test('stroke: symptoms follow the artery, and an early opening brings the arm back', async ({ page }) => {
  await page.goto('lab/stroke-clock/');
  const el = page.locator('nc-stroke-clock');
  const arm = el.getByRole('row', { name: /Right arm/ });
  await expect(arm).toContainText('cannot be lifted');
  await el.getByRole('button', { name: 'Open the artery' }).click();
  await expect(el.locator('.say')).toContainText('of the territory was saved', { timeout: 15000 });
  await expect(arm).toContainText('strong');
  await el.getByText('Posterior', { exact: true }).click();
  await expect(el.getByRole('row', { name: /Seeing the right half/ })).toContainText('blind there');
  await el.getByText('Right', { exact: true }).click();
  await expect(el.getByRole('row', { name: /Noticing the left side/ })).toBeVisible();
  await expect(el.getByRole('row', { name: /Finding words/ })).toHaveCount(0);
});
