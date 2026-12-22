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

test('from a tube to a brain: the family appears week by week', async ({ page }) => {
  await page.goto('lab/tube-to-brain/?week=4.2');
  const el = page.locator('nc-tube-to-brain');
  await expect(el.locator('.say')).toContainText('Three swellings');
  await expect(el.getByText('Forebrain (prosencephalon)')).toBeVisible();
  await expect(el.getByRole('button', { name: 'Diencephalon' })).toBeHidden();
  await el.getByRole('slider', { name: 'Week' }).fill('20');
  await expect(el.locator('.say')).toContainText('Smooth as an egg');
  await el.getByRole('button', { name: 'Diencephalon' }).click();
  await expect(el.getByRole('button', { name: 'Diencephalon' })).toHaveAttribute('aria-pressed', 'true');
  await expect(el.getByText('Third ventricle')).toBeVisible();
});

test('brain explorer: click on the model, choose from the list, answer the quiz', async ({ page }) => {
  await page.goto('lab/brain-explorer/');
  const el = page.locator('nc-brain-explorer');
  await expect(el.locator('.wait')).toBeHidden({ timeout: 20000 });
  await el.getByRole('button', { name: 'Left', exact: true }).click();
  const model = el.locator('.c-3d');
  await page.waitForTimeout(1500);
  const box = (await model.boundingBox())!;
  // The front of the left hemisphere is on the left of the picture
  await model.click({ position: { x: box.width * 0.25, y: box.height * 0.42 } });
  await expect(el.locator('.card')).toContainText('It belongs to the frontal lobe');
  await el.getByRole('button', { name: 'Hippocampus' }).click();
  await expect(el.locator('.card')).toContainText('Makes new memories');
  await expect(el.getByRole('radio', { name: 'Glass' })).toBeChecked();
  await el.getByText('Quiz me').click();
  await expect(el.locator('.card')).toContainText('Click on the cerebellum');
  await page.waitForTimeout(1500);
  await model.click({ position: { x: box.width * 0.25, y: box.height * 0.42 } });
  await expect(el.locator('.card')).toContainText('No, that is the frontal lobe');
  await model.click({ position: { x: box.width * 0.7, y: box.height * 0.69 } });
  await expect(el.locator('.card')).toContainText('Yes, the cerebellum');
});

test('touch the cortex: the patient answers on the other side', async ({ page }) => {
  await page.goto('lab/touch-the-cortex/');
  const el = page.locator('nc-touch-the-cortex');
  const brain = el.locator('.c-brain');
  await expect(brain).toBeVisible({ timeout: 15000 });
  const box = (await brain.boundingBox())!;
  await brain.click({ position: { x: box.width * 0.5, y: box.height * 0.25 } });
  await expect(el.locator('.said')).toContainText('Primary motor cortex, left side');
  await expect(el.locator('.log')).toContainText('right hand moves');
  await el.getByText('Right', { exact: true }).click();
  await brain.click({ position: { x: box.width * 0.5, y: box.height * 0.25 } });
  await expect(el.locator('.log')).toContainText('left hand moves');
  await brain.click({ position: { x: box.width * 0.88, y: box.height * 0.4 } });
  await expect(el.locator('.log')).toContainText('nothing');
});

test('lost for words: three tests tell the aphasias apart', async ({ page }) => {
  await page.goto('lab/lost-for-words/?damage=bundle');
  const el = page.locator('nc-lost-for-words');
  await expect(el.locator('.c-brain')).toBeVisible({ timeout: 15000 });
  const row = (name: RegExp) => el.getByRole('row', { name });
  await el.getByRole('button', { name: 'Let the patient tell this' }).click();
  await expect(row(/Speaks freely/)).toContainText('✓');
  await el.getByRole('button', { name: 'Let the patient repeat it' }).click();
  await expect(row(/Repeats/)).toContainText('✗');
  await el.getByRole('button', { name: 'Give the order' }).click();
  await expect(row(/Understands/)).toContainText('✓');
  await el.getByText('Hide the damage').click();
  await expect(el.locator('.said')).toContainText('do not know yet');
  await el.locator('.quizbox').getByRole('button', { name: 'Broca’s area' }).click();
  await expect(el.locator('.quizbox')).toContainText('Not this time. Wernicke’s aphasia');
});

test('mirror tracing: the pencil goes the other way, and H.M. learns without knowing it', async ({ page }) => {
  await page.goto('lab/mirror-tracing/');
  const el = page.locator('nc-mirror-tracing');
  const star = el.locator('.c-star');
  await star.focus();
  // In the mirror, the up arrow moves the pencil down along the star
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('ArrowUp');
    if (i % 3 === 0) await page.keyboard.press('ArrowRight');
  }
  await expect(el.locator('.d')).not.toHaveText('0%');
  const done = parseInt((await el.locator('.d').textContent())!, 10);
  expect(done).toBeGreaterThan(3);
  await el.getByText('Watch H.M.').click();
  await expect(el.locator('.said')).toContainText('Have you ever done this before?');
});

test('gatekeeper: dopamine decides whether a wish becomes a movement', async ({ page }) => {
  await page.goto('lab/action-gate/?preset=one');
  const el = page.locator('nc-action-gate');
  await expect(el.locator('.say')).toContainText('The gate for “walk” is open', { timeout: 15000 });
  await el.getByText('Parkinson’s disease').click();
  await expect(el.locator('.say')).toContainText('wants to walk, but nothing happens', { timeout: 15000 });
  await el.getByText('Deep brain stimulation').click();
  await expect(el.locator('.say')).toContainText('The gate for “walk” is open', { timeout: 15000 });
});

test('lesion lab: predict, run, and diagnose', async ({ page }) => {
  await page.goto('lab/lesion-lab/');
  const el = page.locator('nc-lesion-lab');
  const cell = (t: string) => el.locator(`.cell[data-t=${t}]`);
  await cell('words').getByRole('button').click();
  await cell('skill').getByRole('button').click();
  await el.getByRole('button', { name: 'Run all tests' }).click();
  await expect(cell('words').getByRole('button')).toContainText('right', { timeout: 20000 });
  await expect(cell('skill').getByRole('button')).toContainText('wrong');
  await el.getByText('Unknown patients').click();
  await expect(el.locator('.say')).toContainText('Which structure is missing?', { timeout: 20000 });
  await el.getByRole('button', { name: 'Basal ganglia' }).click();
  await expect(el.locator('.say')).toContainText('Right: the basal ganglia');
});

test('one cut: the height decides about sleep and breathing', async ({ page }) => {
  await page.goto('lab/brainstem-cut/');
  const el = page.locator('nc-brainstem-cut');
  await expect(el.locator('.c-stem')).toBeVisible();
  await el.getByText('Midbrain', { exact: true }).click();
  await expect(el.locator('.say')).toContainText('it sleeps and nothing wakes it');
  await expect(el.locator('.limbs')).toHaveText('✗ no');
  await el.getByText('Only the front half').click();
  await el.getByText('Middle of the pons').click();
  await expect(el.locator('.say')).toContainText('locked-in syndrome');
  await expect(el.locator('.eyes')).toHaveText('~ a little');
});

test('crooked throw: a throw from the keyboard, and the volunteer', async ({ page }) => {
  await page.goto('lab/crooked-throw/');
  const el = page.locator('nc-crooked-throw');
  const before = await el.locator('.say').textContent();
  await el.locator('.c-room').focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
  }
  await expect(el.locator('.say')).not.toHaveText(before!);
  await el.getByText('A healthy volunteer').click();
  await expect(el.locator('.say')).not.toHaveText('');
});

test('cut the cord: half an injury, and a level in the neck', async ({ page }) => {
  await page.goto('lab/cut-the-cord/');
  const el = page.locator('nc-cut-the-cord');
  await el.getByText('Left half').click();
  await expect(el.locator('.say')).toContainText('Brown-Séquard');
  await el.getByText('All of it').click();
  await el.locator('input[type=range]').fill('2');
  await expect(el.locator('.say')).toContainText(/breath/i);
});

test('split brain: the voice and the left hand know different things', async ({ page }) => {
  await page.goto('lab/split-brain/');
  const el = page.locator('nc-split-brain');
  const say = el.locator('.say');
  await el.getByText('Corpus callosum cut').click();
  await el.getByRole('button', { name: 'What did you see?' }).click();
  await expect(say).toContainText('“Fish.”', { timeout: 20000 });
  await el.getByRole('button', { name: 'Point with your left hand' }).click();
  await expect(say).toContainText('The left hand takes the star.', { timeout: 20000 });
  await el.getByRole('button', { name: 'Why did your left hand take that?' }).click();
  await expect(say).toContainText('Fishing under the stars');
  await el.getByText('Healthy brain').click();
  await el.getByRole('button', { name: 'What did you see?' }).click();
  await expect(say).toContainText('“Starfish!”', { timeout: 20000 });
});

test('half a smile: twelve choices give a result', async ({ page }) => {
  await page.goto('lab/half-a-smile/');
  const el = page.locator('nc-half-a-smile');
  for (let i = 0; i < 12; i++) await el.getByRole('button', { name: 'Upper face' }).click();
  // The smile is on the left in half of the upper faces
  await expect(el.locator('.say')).toContainText('6 of 12 times you chose the smile on your left');
  await expect(el.locator('.c-chart')).toBeVisible();
});
