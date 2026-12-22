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

test('parcel: enough shadows, the right guess opens it', async ({ page }) => {
  await page.goto('lab/parcel-scan/');
  const el = page.locator('nc-parcel-scan');
  await expect(el.locator('.say')).toContainText('One shadow is an ordinary X-ray');
  await el.getByRole('button', { name: 'A teapot' }).click();
  await expect(el.locator('.say')).toContainText('No.');
  await el.locator('.n').fill('8');
  await el.getByRole('button', { name: 'A capybara' }).click();
  await expect(el.locator('.say')).toContainText('orange on its head');
  await el.getByText('A head', { exact: true }).click();
  await el.getByRole('button', { name: 'Play' }).click();
  await expect(el.locator('.say')).toContainText('Fresh blood is brighter', { timeout: 30000 });
});

test('two waiting times: T1, T2 and FLAIR can be reached', async ({ page }) => {
  await page.goto('lab/two-clocks/');
  const el = page.locator('nc-two-clocks');
  await expect(el.locator('.say')).toContainText('nobody has lost the step yet');
  await el.locator('.tr').fill('70');
  await expect(el.locator('.say')).toContainText('A T1 picture');
  await el.locator('.tr').fill('180');
  await el.locator('.te').fill('140');
  await expect(el.locator('.say')).toContainText('A T2 picture');
  await el.getByText('A person with inflamed patches').click();
  await el.getByText('Silence the fluid first').click();
  await expect(el.locator('.say')).toContainText('FLAIR');
  await expect(el.locator('.goals li.ok')).toHaveCount(3);
});

test('night shift: CT for Ria, no magnet for Tom, no scan for Aylin', async ({ page }) => {
  await page.goto('lab/night-shift/');
  const el = page.locator('nc-night-shift');
  await el.locator('.s-ct').click();
  await expect(el.locator('.clock')).toContainText('now 02:15');
  await el.getByRole('button', { name: 'A blocked artery' }).click();
  await expect(el.locator('.say')).toContainText('No. Look again');
  await el.getByRole('button', { name: 'A bleeding' }).click();
  await expect(el.locator('.say')).toContainText('fresh blood is bright');
  await el.getByRole('button', { name: 'Tom' }).click();
  await el.locator('.s-t2').click();
  await expect(el.locator('.say')).toContainText('Stop!');
  await el.getByRole('button', { name: 'Aylin' }).click();
  await el.getByRole('button', { name: 'Nothing serious' }).click();
  await expect(el.locator('.say')).toContainText('Well done');
});

test('water paths: the hand path gets lost, two directions repair it', async ({ page }) => {
  await page.goto('lab/water-paths/?preset=hand');
  const el = page.locator('nc-water-paths');
  await expect(el.locator('.say')).toContainText('in the middle of nowhere');
  await el.getByText('Allow two directions in one box').click();
  await expect(el.locator('.say')).toContainText('down into the brainstem');
  await el.getByRole('button', { name: 'A ventricle' }).click();
  await expect(el.locator('.say')).toContainText('Nothing is in the way');
});

test('PET: lines become a picture, and the right tracer gives the diagnosis', async ({ page }) => {
  await page.goto('lab/pet-lines/?preset=hand');
  const el = page.locator('nc-pet-lines');
  const say = el.locator('.say');
  await expect(say).toContainText('Two bright commas', { timeout: 30000 });
  await el.getByRole('button', { name: 'Alzheimer’s disease' }).click();
  await expect(say).toContainText('That does not fit');
  await el.getByRole('button', { name: 'Parkinson’s disease' }).click();
  await expect(say).toContainText('Yes, Parkinson’s disease');
  await page.goto('lab/pet-lines/?preset=start');
  await el.locator('.step').click();
  await expect(say).toContainText('somewhere on this line');
});

test('slow echo: an even rhythm hides itself, blocks stand out', async ({ page }) => {
  await page.goto('lab/slow-echo/?preset=pair');
  const el = page.locator('nc-slow-echo');
  await expect(el.locator('.say')).toContainText('only one hill');
  await el.getByRole('button', { name: 'Even rhythm' }).click();
  await expect(el.locator('.say')).toContainText('nearly nothing to see');
  await el.getByRole('button', { name: 'Blocks' }).click();
  await expect(el.locator('.say')).toContainText('four blocks');
  await el.locator('.c-chart').focus();
  await page.keyboard.press('Enter');
  await expect(el.locator('.say')).not.toContainText('four blocks');
});

test('A minus B: the right comparison leaves one step', async ({ page }) => {
  await page.goto('lab/a-minus-b/');
  const el = page.locator('nc-a-minus-b');
  const say = el.locator('.say');
  await expect(say).toContainText('Not yet', { timeout: 30000 });
  await el.getByLabel('Task B', { exact: true }).selectOption('houses');
  await expect(say).toContainText('fusiform gyrus');
  await el.getByRole('button', { name: 'Swap A and B' }).click();
  await expect(say).toContainText('The wrong way round');
  await el.getByRole('button', { name: 'Which areas search for a fitting word?' }).click();
  await el.getByLabel('Task A', { exact: true }).selectOption('verb');
  await el.getByLabel('Task B', { exact: true }).selectOption('aloud');
  await expect(say).toContainText('Broca’s area');
});

test('dead salmon: the corrected rule empties the fish and keeps the visual cortex', async ({ page }) => {
  await page.goto('lab/dead-salmon/');
  const el = page.locator('nc-dead-salmon');
  const say = el.locator('.say');
  await expect(say).toContainText('voxels of a dead fish react');
  await expect(el.locator('.shoal .hit')).toHaveCount(20);
  await el.getByText('corrected', { exact: true }).click();
  await expect(say).toContainText('That works.');
  await el.locator('input.strict').fill('9');
  await expect(say).toContainText('Now you miss the truth as well');
  await el.getByRole('button', { name: 'Scan a new fish' }).click();
  await expect(el.locator('.shoal .hit')).toHaveCount(0);
});

test('magnetic coil: thumb, threshold, flash, and the doctors’ spot', async ({ page }) => {
  await page.goto('lab/magnet-coil/?preset=threshold&power=52');
  const el = page.locator('nc-magnet-coil');
  const say = el.locator('.say');
  await expect(el.locator('.where')).toContainText('primary motor cortex', { timeout: 30000 });
  await el.getByRole('button', { name: 'Ten single pulses' }).click();
  await expect(say).toContainText('This is her threshold', { timeout: 20000 });
  await expect(el.locator('.goals .won')).toHaveCount(2);
  // Six centimetres to the front, and many pulses
  await el.locator('.c-brain').focus();
  for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowDown');
  await expect(el.locator('.where')).toContainText('from the hand spot');
  await el.locator('input.power').fill('62');
  await el.getByRole('button', { name: 'Ten pulses in one second' }).click();
  await expect(say).toContainText('the doctors’ spot', { timeout: 20000 });
  await page.goto('lab/magnet-coil/?y=-112&z=-8&power=85');
  await expect(el.locator('.where')).toContainText('visual', { timeout: 30000 });
  await el.getByRole('button', { name: 'One pulse' }).click();
  await expect(say).toContainText('phosphene');
});

test('only watching: a bright area can be useless', async ({ page }) => {
  await page.goto('lab/only-watching/?preset=start');
  const el = page.locator('nc-only-watching');
  let needed = 0;
  for (const l of ['A', 'B', 'C', 'D', 'E', 'F']) {
    await el.getByRole('button', { name: l, exact: true }).click();
    await el.getByRole('button', { name: 'Run 40 trials' }).click();
    const bad = (await el.locator('.say').textContent())!.includes('guessing');
    if (bad) needed++;
    await el.getByRole('button', { name: `${bad ? 'needed' : 'only watching'}: area ${l}` }).click();
    await el.getByRole('button', { name: l, exact: true }).click();
  }
  expect(needed).toBe(2);
  await el.getByRole('button', { name: 'Check my verdict' }).click();
  await expect(el.locator('.say')).toContainText('All six are right');
});

test('right moment: a hole around 100 ms, and none on the top of the head', async ({ page }) => {
  await page.goto('lab/right-moment/');
  const el = page.locator('nc-right-moment');
  const go = async (t: number) => {
    await el.locator('input.time').fill(String(t));
    await el.getByRole('button', { name: '20 trials' }).click();
  };
  for (const t of [0, 40, 80, 100, 120, 180, 220]) await go(t);
  await expect(el.locator('.say')).toContainText('A hole');
  await el.getByText('Top of the head').click();
  for (const t of [0, 40, 80, 100, 120, 180, 220]) await go(t);
  await expect(el.locator('.say')).toContainText('No hole');
  await expect(el.locator('.goals .won')).toHaveCount(2);
});

test('which film: fMRI cannot tell the order, EEG can', async ({ page }) => {
  await page.goto('lab/which-film/?preset=slow');
  const el = page.locator('nc-which-film');
  await el.getByRole('button', { name: 'I cannot tell' }).click();
  await expect(el.locator('.say')).toContainText('Right, nobody can tell');
  await expect(el.locator('.k-fmri-order')).toHaveText('cannot');
  for (let i = 0; i < 11; i++) {
    await el.getByRole('button', { name: 'Next', exact: true }).click();
    await el.getByRole('button', { name: 'It was film A' }).click();
  }
  await expect(el.locator('.say')).toContainText('Your table is complete');
  await expect(el.locator('.k-eeg-order')).toHaveText('can tell');
  await expect(el.locator('.k-wire-far')).toHaveText('cannot');
});

test('method map: events, rules and the gap', async ({ page }) => {
  await page.goto('lab/method-map/');
  const el = page.locator('nc-method-map');
  await el.getByRole('button', { name: 'one action potential' }).click();
  await expect(el.locator('.count')).toHaveText('1 method reaches this point');
  await el.getByText('Healthy volunteers only').click();
  await expect(el.locator('.count')).toHaveText('No method reaches this point');
  await expect(el.locator('.say')).toContainText('Without them you could use: Electrode at one cell');
  await el.getByRole('button', { name: 'growing up' }).click();
  await expect(el.locator('.count')).toHaveText('1 method reaches this point');
  await el.locator('.c-map').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(el.locator('.say')).toContainText('Something that takes');
});

test('committee: a bad plan is criticised, a good one gets the money', async ({ page }) => {
  await page.goto('lab/grant/');
  const el = page.locator('nc-grant');
  await el.getByRole('button', { name: 'PET' }).click();
  await el.getByRole('button', { name: 'Melody against silence' }).click();
  await el.getByRole('button', { name: 'Send it to the committee' }).click();
  await expect(el.locator('.says')).toContainText('far too slow');
  await expect(el.locator('.says')).toContainText('babies can hear');
  await el.getByRole('button', { name: 'EEG' }).click();
  await el.getByRole('button', { name: 'The same last note' }).click();
  await el.getByRole('button', { name: 'Send it to the committee' }).click();
  await expect(el.locator('.says')).toContainText('You get the money');
  await el.getByRole('button', { name: 'Next question' }).click();
  await expect(el.locator('.what')).toContainText('tablet');
});
