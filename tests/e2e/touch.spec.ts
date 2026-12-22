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

test('press the skin: hold, then find an unknown fibre', async ({ page }) => {
  await page.goto('lab/press-the-skin/');
  const el = page.locator('nc-press-the-skin');
  await el.getByRole('button', { name: 'Press and hold' }).click();
  await expect(el.locator('.say')).toContainText('Merkel goes on');
  await el.locator('.c-skin').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(el.locator('.say')).toContainText('your hand now');
  await el.getByText('Which one is it?', { exact: true }).click();
  await el.getByRole('button', { name: 'Vibrate' }).click();
  for (const n of ['Meissner', 'Merkel', 'Ruffini', 'Pacinian']) {
    if ((await el.locator('.say').textContent())?.includes('Yes,')) break;
    await el.getByRole('button', { name: n }).click();
  }
  await expect(el.locator('.say')).toContainText('Yes,');
  await expect(el.locator('.tally')).toContainText('1 found');
});

test('peel the onion: press and let go, then a fast wave', async ({ page }) => {
  await page.goto('lab/peel-the-onion/');
  const el = page.locator('nc-peel-the-onion');
  await el.getByRole('button', { name: 'Press', exact: true }).click();
  await expect(el.locator('.say')).toContainText('feels nothing any more', { timeout: 10000 });
  await el.getByRole('button', { name: 'Let go' }).click();
  await expect(el.locator('.say')).toContainText('Two spikes', { timeout: 10000 });
  await el.getByRole('button', { name: '200', exact: true }).click();
  await expect(el.locator('.say')).toContainText('One spike for each wave', { timeout: 20000 });
  await expect(el.locator('tbody tr').first()).toContainText('1');
});

test('two-point touch: measure a threshold', async ({ page }) => {
  await page.goto('lab/two-point/');
  const el = page.locator('nc-two-point');
  await el.locator('.where').selectOption('forearm');
  const touch = el.getByRole('button', { name: 'Touch', exact: true });
  // From far apart to close together, with small steps
  for (let v = 0.98; v > 0.6; v -= 0.02) {
    await el.locator('input.d').fill(String(Number(v.toFixed(2))));
    await touch.click();
  }
  await expect(el.locator('.say')).toContainText('The threshold of the forearm is about');
  await expect(el.locator('.say')).toContainText('38 mm on average');
});

test('read with one fibre: a word, then in Braille', async ({ page }) => {
  await page.goto('lab/read-with-a-finger/');
  const el = page.locator('nc-read-with-a-finger');
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('Which word was it?', { timeout: 20000 });
  await el.locator('.words button').first().click();
  await expect(el.locator('.say')).toContainText('it was');
  await expect(el.locator('.score')).toContainText('Letters, Merkel');
  await el.getByText('Braille', { exact: true }).click();
  await expect(el.locator('.abc')).toBeVisible();
});

test('stub your toe: three messages, one after the other', async ({ page }) => {
  await page.goto('lab/stub-your-toe/');
  const el = page.locator('nc-stub-your-toe');
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('First the touch, then a sharp pain', { timeout: 20000 });
  await expect(el.locator('ol li').nth(0)).toContainText('32 ms');
  await expect(el.locator('ol li').nth(2)).toContainText('1.1 s');
  await el.getByText('Lip', { exact: true }).click();
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('nearly together', { timeout: 20000 });
});

test('cotton and pin: damage the medulla, then find a patient', async ({ page }) => {
  await page.goto('lab/cotton-and-pin/');
  const el = page.locator('nc-cotton-and-pin');
  await el.getByRole('button', { name: 'One side of the medulla' }).click();
  await expect(el.getByRole('button', { name: 'not sharp: pin, right face' })).toBeVisible();
  await expect(el.getByRole('button', { name: 'not sharp: pin, left foot' })).toBeVisible();
  await expect(el.getByRole('button', { name: 'sharp: pin, right foot', exact: true })).toBeVisible();
  await el.getByText('Find the damage', { exact: true }).click();
  await el.getByRole('button', { name: 'Test everything' }).click();
  for (const b of await el.locator('.sites button').all()) {
    if ((await el.locator('.say').textContent())?.startsWith('Yes')) break;
    await b.click();
  }
  await expect(el.locator('.say')).toContainText('Yes:');
  await expect(el.getByRole('button', { name: 'Next patient' })).toBeVisible();
});

test('homunculus builder: check, reveal, and find an animal', async ({ page }) => {
  await page.goto('lab/homunculus-builder/');
  const el = page.locator('nc-homunculus-builder');
  await el.locator('input.z-trunk').fill('1.35');
  await expect(el.locator('.say')).toContainText('Trunk: 36% of the skin');
  await el.getByRole('button', { name: 'Check my person' }).click();
  await expect(el.locator('.say')).toContainText('times too big or too small');
  await el.getByRole('button', { name: 'Show the real one' }).click();
  await expect(el.locator('.n-lips')).toContainText('14% S1');
  await el.getByText('Whose map is it?', { exact: true }).click();
  for (const n of ['Rat', 'Raccoon', 'Naked mole-rat', 'Star-nosed mole', 'Platypus', 'Pig']) {
    if ((await el.locator('.say').textContent())?.startsWith('Yes')) break;
    await el.getByRole('button', { name: n, exact: true }).click();
  }
  await expect(el.locator('.say')).toContainText('Yes, a');
  await expect(el.locator('.tally')).toContainText('1 found');
});

test('in the bag: feel, ask, and find it', async ({ page }) => {
  await page.goto('lab/in-the-bag/');
  const el = page.locator('nc-in-the-bag');
  await el.locator('.c-bag').focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp');
  await expect(el.locator('.now')).toContainText('Under your fingers');
  await el.getByRole('button', { name: 'Squeeze it' }).click();
  await expect(el.locator('.say')).toContainText('Squeeze it:');
  await el.getByText('Area 3b', { exact: true }).click();
  await el.getByRole('button', { name: 'Rub it' }).click();
  await expect(el.locator('.say')).toContainText('Nothing that you could describe');
  await el.getByRole('button', { name: 'Look into the bag' }).click();
  await expect(el.locator('.say')).toContainText('One look is enough');
});

test('a map that learns: ask a cell, sew two fingers together', async ({ page }) => {
  await page.goto('lab/a-map-that-learns/');
  const el = page.locator('nc-a-map-that-learns');
  await el.locator('.c-cortex').focus();
  await page.keyboard.press('ArrowDown');
  await expect(el.locator('.say')).toContainText('This cell listens to');
  await el.locator('.speed').selectOption('3');
  await el.getByText('Two fingers sewn together', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('the border is falling', { timeout: 20000 });
  await el.getByRole('button', { name: 'Pause' }).click();
});

test('the missing hand: a chin, some weeks, and a mirror', async ({ page }) => {
  await page.goto('lab/the-missing-hand/');
  const el = page.locator('nc-the-missing-hand');
  await el.getByRole('button', { name: 'Chin' }).click();
  await expect(el.locator('.s-map')).toContainText('One place, as it should be');
  await el.locator('input.weeks').fill('12');
  await expect(el.locator('.s-map')).toContainText('left index finger');
  await el.getByText('The mirror', { exact: true }).click();
  await el.locator('input.glass').check();
  await el.locator('input.good').fill('0.95');
  await expect(el.locator('.s-mirror')).toContainText('It opens!', { timeout: 10000 });
});

test('the rubber hand: together, then the hammer', async ({ page }) => {
  await page.goto('lab/rubber-hand/');
  const el = page.locator('nc-rubber-hand');
  await el.locator('.speed').selectOption('10');
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('This is my hand', { timeout: 20000 });
  await el.getByRole('button', { name: 'The hammer!' }).click();
  await expect(el.locator('.say')).toContainText('You jump!', { timeout: 10000 });
  await expect(el.locator('tbody tr').first()).toContainText('big');
});

test('the gate: hit the elbow, then rub it', async ({ page }) => {
  await page.goto('lab/gate-control/');
  const el = page.locator('nc-gate-control');
  await el.getByRole('button', { name: 'Hit the elbow on a table' }).click();
  await expect(el.locator('.say')).toContainText('The gate is open', { timeout: 10000 });
  await el.locator('input.rub').check();
  await expect(el.locator('.say')).toContainText('You rub it');
});

test('the same heat: a cream, and then naloxone', async ({ page }) => {
  await page.goto('lab/the-same-heat/?preset=cream');
  const el = page.locator('nc-the-same-heat');
  const go = el.getByRole('button', { name: 'Touch the arm with the plate' });
  await go.click();
  await expect(el.locator('.say')).toContainText('The cream works', { timeout: 12000 });
  await el.getByText('Naloxone', { exact: true }).click();
  await go.click();
  await expect(el.locator('.say')).toContainText('The effect of the cream is gone', { timeout: 12000 });
  await expect(el.locator('tbody tr')).toHaveCount(2);
});
