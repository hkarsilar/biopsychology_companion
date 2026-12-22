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

test('a piece of retina: nothing is caught where the nerve leaves', async ({ page }) => {
  await page.goto('lab/retina-tour/');
  const el = page.locator('nc-retina-tour');
  await el.getByRole('button', { name: 'One photon' }).click();
  await expect(el.locator('.cap')).toHaveText('1 photon, 1 caught by a receptor.');
  await el.getByText('Where the nerve leaves').click();
  for (let i = 0; i < 12; i++) await el.getByRole('button', { name: 'One photon' }).click();
  const [, n, got] = (await el.locator('.cap').textContent())!.match(/(\d+) photons, (\d+)/)!;
  expect(Number(n)).toBe(12);
  expect(Number(got)).toBeLessThan(12);
  await el.getByRole('button', { name: 'Ganglion cells' }).click();
  await expect(el.locator('.say')).toContainText('only cells that leave the eye');
});

test('blind spot: the presses of a slow finger still give the right size', async ({ page }) => {
  await page.goto('lab/blind-spot/');
  const el = page.locator('nc-blind-spot');
  await el.getByRole('button', { name: 'Start', exact: true }).click();
  // A perfect observer with a real spot 0.55 ± 0.1 picture widths away, who is 0.02 late on every press
  await el.evaluate((node) => {
    const e = node as unknown as { at: number; shadowRoot: ShadowRoot; pause(): void };
    const go = e.shadowRoot.querySelector<HTMLButtonElement>('.go')!;
    for (const x of [0.47, 0.67, 0.63, 0.43]) {
      e.at = x;
      go.click();
    }
    for (let i = 0; i < 8; i++) {
      e.at = 0.11;
      go.click();
    }
  });
  const say = el.locator('.say');
  await expect(say).toContainText('Your blind spot is');
  const width = Number((await say.textContent())!.match(/is ([\d.]+)° wide/)![1]);
  expect(width).toBeGreaterThan(5);
  expect(width).toBeLessThan(6.2);
  await el.getByText('The head of a friend').click();
  await expect(say).toContainText('Your friend has no head.');
});

test('the sharp window: an eye finds the strawberry by jumping', async ({ page }) => {
  await page.goto('lab/fovea/');
  const el = page.locator('nc-fovea');
  const look = el.getByRole('button', { name: 'One look' });
  for (let i = 0; i < 52 && !(await el.locator('.say').textContent())!.includes('There it is'); i++) await look.click();
  await expect(el.locator('.say')).toContainText('There it is');
  await el.getByText('Letters for your own eyes').click();
  await expect(el.locator('.say')).toContainText('Look only at the cross');
});

test('who is out there: sharing helps by moonlight and hurts by day', async ({ page }) => {
  await page.goto('lab/share-a-wire/?preset=moon&share=1');
  const el = page.locator('nc-share-a-wire');
  await expect(el.locator('.say')).toContainText('Nothing');
  await el.getByText('16', { exact: true }).click();
  await expect(el.locator('.say')).not.toContainText('Nothing');
  await el.getByRole('button', { name: 'A rabbit' }).click();
  await expect(el.locator('.say')).toContainText('Right!');
  await el.getByRole('button', { name: 'Another night' }).click();
  await el.getByText('Daylight').click();
  await expect(el.locator('.say')).toContainText('Coarse');
});

test('one photon: light silences the rod and wakes the ON cell', async ({ page }) => {
  await page.goto('lab/one-photon/');
  const el = page.locator('nc-one-photon');
  await expect(el.locator('.say')).toContainText('Complete darkness: −40 mV');
  await el.getByRole('button', { name: '1,000 photons' }).click();
  await expect(el.locator('.say')).toContainText('All shut', { timeout: 10000 });
  await el.getByRole('button', { name: 'Back to darkness' }).click();
  await el.getByText('No vitamin A').click();
  await expect(el.locator('.say')).toContainText('night blindness');
});

test('wait for the stars: a phone costs minutes, a red lamp hardly anything', async ({ page }) => {
  await page.goto('lab/dark-adaptation/?preset=ready');
  const el = page.locator('nc-dark-adaptation');
  const stars = async () => Number((await el.locator('.cap').textContent())!.match(/see ([\d,]+) star/)![1].replace(',', ''));
  const rested = await stars();
  expect(rested).toBeGreaterThan(800);
  await el.getByRole('button', { name: 'Read the map with a red lamp' }).click();
  await expect(el.locator('.say')).toContainText('Hardly any harm');
  await el.getByRole('button', { name: 'Look at your phone' }).click();
  await expect(el.locator('.say')).toContainText('the night is black again');
  expect(await stars()).toBeLessThan(rested / 4);
  await el.getByText('Keep one eye closed whenever').click();
  await expect(el.locator('.say')).toContainText('One eye is ready at once');
});

test('receptive fields: an ON cell likes the middle size, a mystery can be solved', async ({ page }) => {
  await page.goto('lab/receptive-fields/?preset=size');
  const el = page.locator('nc-receptive-fields');
  await expect(el.locator('.say')).toContainText(/Best at (1\.7|2)/, { timeout: 15000 });
  await el.getByRole('button', { name: 'Let a robot search' }).click();
  await expect(el.locator('.say')).toContainText('a ring around it', { timeout: 15000 });
  await el.getByText('Simple cell', { exact: true }).first().click();
  await el.getByText('Spot', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('Try a bar');
  await el.locator('.c-screen').focus();
  await page.keyboard.press('ArrowRight');
  await el.getByText('A mystery cell').click();
  await expect(el.locator('.say')).toContainText('What does it want?');
  for (const b of await el.locator('.quiz button').all()) {
    await b.click();
    if ((await el.locator('.say').textContent())!.includes('Right')) break;
  }
  await expect(el.locator('.say')).toContainText('Right, it is an example of');
});

test('what the eye sends: the light changes, the message does not', async ({ page }) => {
  await page.goto('lab/eye-sends/');
  const el = page.locator('nc-eye-sends');
  const busy = async () => Number((await el.locator('.c1').getAttribute('aria-label'))!.match(/(\d+) percent/)![1]);
  const before = await busy();
  expect(before).toBeLessThan(35);
  await el.locator('.level').fill('2');
  await expect(el.locator('.say')).toContainText('the same message');
  expect(Math.abs((await busy()) - before)).toBeLessThan(5);
  await el.getByText('Lateral inhibition').click();
  await expect(el.locator('.say')).toContainText('Too bright');
  await el.getByText('A shadow on a board').click();
  await el.getByText('Lateral inhibition').click();
  await expect(el.locator('.ab0')).toContainText('the same');
  await expect(el.locator('.ab2')).toContainText('times as bright', { timeout: 15000 });
});

test('make this colour: a match for three cones, for two, and the trick with the red lamp', async ({ page }) => {
  await page.goto('lab/colour-match/');
  const el = page.locator('nc-colour-match');
  await expect(el.locator('.say')).toContainText('S cones get too much');
  await el.locator('.l0').fill('46');
  await el.locator('.l1').fill('26');
  await el.locator('.l2').fill('0');
  await expect(el.locator('.say')).toContainText('cannot see the border');
  await el.getByText('No L cones').click();
  await el.getByRole('button', { name: 'Do it for me' }).click();
  await expect(el.locator('.say')).toContainText('For this person, there is no difference');
  await el.getByText('All three cones').click();
  await el.getByText('A pure blue-green').click();
  await el.getByRole('button', { name: 'Do it for me' }).click();
  await expect(el.locator('.say')).toContainText('with a trick');
});

test('opponent cells: orange exists, reddish green does not', async ({ page }) => {
  await page.goto('lab/opponent/');
  const el = page.locator('nc-opponent');
  const plane = el.locator('.c-plane');
  await plane.focus();
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
  }
  await expect(el.locator('.say')).toContainText('Orange');
  await el.getByText('a reddish green', { exact: true }).click();
  await plane.focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press(i < 15 ? 'ArrowLeft' : 'ArrowRight');
  await expect(el.locator('.say')).toContainText('You can search all day');
});

test('afterimages: stare, then a grey picture', async ({ page }) => {
  await page.goto('lab/afterimage/');
  const el = page.locator('nc-afterimage');
  await el.getByText('5 seconds').click();
  await el.getByRole('button', { name: 'Start staring' }).click();
  await expect(el.locator('.say')).toContainText('Do not move your eyes');
  await expect(el.locator('.say')).toContainText('no colours at all', { timeout: 10000 });
  await el.getByRole('button', { name: 'Stop' }).click();
  await expect(el.getByRole('button', { name: 'Start staring' })).toBeVisible();
});

test('ripe berries: three cones find them, two do not', async ({ page }) => {
  await page.goto('lab/ripe-berries/');
  const el = page.locator('nc-ripe-berries');
  const score = async () => {
    await el.getByRole('button', { name: 'Let a capybara pick' }).click();
    await expect(el.locator('.say')).toContainText('of 12', { timeout: 12000 });
    await expect(el.locator('tr.now')).toContainText('of 12', { timeout: 12000 });
    return Number((await el.locator('tr.now td').nth(1).textContent())!.match(/(\d+) of/)![1]);
  };
  expect(await score()).toBeGreaterThan(10);
  await el.getByText('No M cones').first().click();
  expect(await score()).toBeLessThan(10);
  await el.getByText('A plate of dots').click();
  await el.getByRole('button', { name: 'Only dots' }).click();
  await expect(el.locator('.say')).toContainText('no message at all');
});

test('cut the pathway: every cut has its own hole', async ({ page }) => {
  await page.goto('lab/cut-the-pathway/');
  const el = page.locator('nc-cut-the-pathway');
  await expect(el.locator('.say')).toContainText('Nothing is missing');
  await el.getByRole('button', { name: 'Middle of the chiasm' }).click();
  await expect(el.locator('.say')).toContainText('bitemporal hemianopia');
  await expect(el.locator('.say')).toContainText('the scooter that overtakes you and the car door');
  await el.getByText('Only the left').click();
  await expect(el.locator('.say')).toContainText('the capybara');
  await el.getByRole('button', { name: 'Heal everything' }).click();
  await el.getByText('Both eyes open').click();
  await el.getByRole('button', { name: 'Right visual cortex' }).click();
  await expect(el.locator('.say')).toContainText('the pupils get small');
  await el.locator('.c-street').focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
  await expect(el.locator('.say')).toContainText('it arrives in the left half');
});

test('field test: from the lights to the place of the damage', async ({ page }) => {
  await page.goto('lab/field-test/?preset=reading');
  const el = page.locator('nc-field-test');
  await el.getByRole('button', { name: 'Let the machine test both eyes' }).click();
  await expect(el.locator('.said')).toContainText('Done.', { timeout: 20000 });
  await el.getByRole('button', { name: 'Test the pupils' }).click();
  await expect(el.locator('.said')).toContainText('the pupils stay wide');
  await el.getByRole('button', { name: 'Left visual cortex' }).click();
  await el.getByRole('button', { name: 'This is my diagnosis' }).click();
  await expect(el.locator('.end')).toContainText('Nearly');
  await el.getByRole('button', { name: 'Left optic tract' }).click();
  await el.getByRole('button', { name: 'This is my diagnosis' }).click();
  await expect(el.locator('.end')).toContainText('Right homonymous hemianopia');
  await el.getByRole('button', { name: 'Next patient' }).click();
  await el.locator('.c-L').focus();
  await page.keyboard.press('Enter');
  await expect(el.locator('.said')).toContainText('Yes!');
});

test('cortex map: look, touch, and a slow wave', async ({ page }) => {
  await page.goto('lab/cortex-map/');
  const el = page.locator('nc-cortex-map');
  await expect(el.locator('.say')).toContainText('rings have become stripes');
  await el.locator('.c-field').focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await expect(el.locator('.say')).toContainText('something else is in the centre');
  await el.getByText('Touch the cortex').click();
  const sheet = el.locator('.c-sheet');
  await sheet.focus();
  await page.keyboard.press('Enter');
  await expect(el.locator('.say')).toContainText('left half of the brain');
  await el.getByText('A migraine', { exact: true }).click();
  await el.locator('.minute').fill('12');
  await expect(el.locator('.say')).toContainText('12 minutes');
});

test('walk through the cortex: down and along', async ({ page }) => {
  await page.goto('lab/pinwheels/');
  const el = page.locator('nc-pinwheels');
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('all of them like the same line', { timeout: 15000 });
  await el.locator('input.lean').fill('60');
  await el.locator('input.x').fill('0.3');
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('times through all directions', { timeout: 20000 });
});

test('tilt: measure, stare, measure again', async ({ page }) => {
  await page.goto('lab/tilt/');
  const el = page.locator('nc-tilt');
  await el.getByRole('button', { name: 'Start', exact: true }).click();
  const eye = el.locator('.c-eye');
  await eye.focus();
  for (const n of [14, 12, 10, 16].map((v, i) => [v, i % 2 ? 'ArrowLeft' : 'ArrowRight'] as const)) {
    for (let i = 0; i < n[0]; i++) await page.keyboard.press(n[1]);
    await page.keyboard.press('Enter');
  }
  await expect(el.locator('.r1')).toHaveText('0.0°');
  await expect(el.locator('.say')).toContainText('Let your eyes wander');
  await eye.press('Enter');
  await expect(el.locator('.say')).toContainText('line 1 of 4');
});

test('post a letter: two tasks, three people', async ({ page }) => {
  await page.goto('lab/post-a-letter/?preset=all');
  const el = page.locator('nc-post-a-letter');
  await expect(el.locator('.say')).not.toBeEmpty();
  await el.getByText('Post the card', { exact: true }).click();
  await el.getByText('You', { exact: true }).first().click();
  await expect(el.locator('.say')).not.toBeEmpty();
});

test('two roads: guess, watch, block', async ({ page }) => {
  await page.goto('lab/two-roads/');
  const el = page.locator('nc-two-roads');
  await el.getByRole('button', { name: 'Take the lower road' }).click();
  await expect(el.locator('.say')).toContainText('Yes, the lower road', { timeout: 15000 });
  await el.getByRole('button', { name: 'Close your eyes, count to two' }).click();
  await el.getByRole('button', { name: 'Take the upper road' }).click();
  await expect(el.locator('.say')).toContainText('No, the lower road', { timeout: 15000 });
  await expect(el.locator('.score')).toHaveText('1 of 2 right at first');
  await el.getByText('The upper road is blocked').click();
  await el.getByRole('button', { name: 'Pick it up.' }).click();
  await el.getByRole('button', { name: 'Take the upper road' }).click();
  await expect(el.locator('.say')).toContainText('But it is blocked', { timeout: 15000 });
});

test('take one area out, then find it by asking', async ({ page }) => {
  await page.goto('lab/unplugged/?preset=v4');
  const el = page.locator('nc-unplugged');
  await expect(el.locator('.say')).toContainText('Achromatopsia');
  await el.getByRole('button', { name: 'Which strawberries are ripe?' }).click();
  await expect(el.locator('.ans[data-for="colour"]')).toContainText('dark grey');
  await el.getByText('Find the area', { exact: true }).click();
  for (const q of ['Which strawberries', 'Can we cross', 'Which of the three', 'What is this', 'What do you see', 'A dot moved']) await el.getByRole('button', { name: q }).click();
  await expect(el.locator('.say')).toContainText('enough for an answer');
  for (const a of ['V1 on the right', 'V4 on both sides', 'MT on both sides', 'LOC on both sides', 'FFA', 'The lower parietal lobe']) {
    if ((await el.locator('.say').textContent())?.includes('Found.')) break;
    await el.getByRole('button', { name: a }).click();
  }
  await expect(el.locator('.say')).toContainText('Found.');
  await expect(el.locator('.tally')).toContainText('1 found');
});

test('faces upside down: turn, then a whole round', async ({ page }) => {
  await page.goto('lab/upside-down/');
  const el = page.locator('nc-upside-down');
  await el.locator('input.angle').fill('90');
  await el.getByRole('button', { name: 'Now it looks strange' }).click();
  await el.locator('input.angle').fill('0');
  await expect(el.locator('.say')).toContainText('upside down');
  await expect(el.locator('.say')).toContainText('at 90°');
  await el.getByText('Which one did you see?', { exact: true }).click();
  await el.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(el.locator('.say')).toContainText('1 of 12. Which one', { timeout: 10000 });
  await el.getByRole('button', { name: 'The left one' }).click();
  await expect(el.locator('.say')).toContainText('2 of 12', { timeout: 10000 });
});

test('half a page: you, and somebody with neglect', async ({ page }) => {
  await page.goto('lab/half-a-page/');
  const el = page.locator('nc-half-a-page');
  const cv = el.locator('.c-page');
  await cv.focus();
  await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(el.locator('.say')).toContainText('1 of 8 done');
  await el.getByText('Somebody with neglect', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('Much too far to the right', { timeout: 20000 });
  await expect(el.locator('tbody')).toContainText('too far right');
  await el.getByText('The square in the head', { exact: true }).click();
  await el.getByRole('button', { name: 'Let them do it' }).click();
  await expect(el.locator('.say')).toContainText('Only the houses on the right, seen from the church', { timeout: 15000 });
  await el.getByRole('button', { name: 'Go to the other side' }).click();
  await expect(el.locator('.say')).toContainText('exactly the houses that were missing', { timeout: 15000 });
});
