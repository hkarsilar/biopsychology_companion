import { test, expect } from '@playwright/test';

/** The four labs of the hearing chapter. Nothing here plays a sound unless the reader turns it on. */
test.describe('Build a sound', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('adds harmonics, and removing the lowest one leaves the pitch alone', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/build-a-sound/');
    const sim = page.locator('nc-build-a-sound');
    await expect(sim.locator('.say')).toContainText('160 Hz');

    await sim.getByRole('radio', { name: 'Sawtooth' }).check();
    await expect(sim.locator('.say')).toContainText('160 Hz');

    await sim.getByRole('radio', { name: 'No fundamental' }).check();
    // The harmonic that names the pitch is gone, and the pitch is not
    await expect(sim.locator('.say')).toContainText('160 Hz');
    await expect(sim.locator('.say')).toContainText('switched off');
    expect(errors).toEqual([]);
  });

  test('keeps the spectrum when the phases are scrambled', async ({ page }) => {
    await page.goto('lab/build-a-sound/');
    const sim = page.locator('nc-build-a-sound');
    await sim.getByRole('radio', { name: 'Sawtooth' }).check();
    await sim.getByRole('button', { name: 'Scramble the phases' }).click();
    const shift = sim.getByRole('button', { name: 'Line the phases up' });
    await expect(shift).toHaveAttribute('aria-pressed', 'true');
    await expect(sim.locator('.say')).toContainText('160 Hz');
  });
});

test.describe('The cochlea, unrolled', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('moves the peak along the membrane and loses a tone to dead hair cells', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/travelling-wave/?hz=200');
    const sim = page.locator('nc-travelling-wave');
    await expect(sim.locator('.o-hz')).toHaveText('200 Hz');
    await expect(sim.locator('.say')).toContainText('from the apex');

    await page.goto('lab/travelling-wave/?hz=8000');
    await expect(sim.locator('.say')).toContainText('8.0 kHz');
    // The high tone peaks far from the apex, the low one close to it
    await expect(sim.locator('.say')).toContainText('28.2 mm from the apex');

    await page.goto('lab/travelling-wave/?hz=4000&second=400&damage=1');
    await expect(sim.locator('.damage')).toBeChecked();
    await expect(sim.locator('.say')).toContainText(/dead|gone|nothing/i);
    expect(errors).toEqual([]);
  });
});

test.describe('Which ear first?', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('gives the two clues, and only one of them at a low frequency', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/which-ear-first/?deg=90&hz=300');
    const sim = page.locator('nc-which-ear-first');
    await expect(sim.locator('.v-itd')).toContainText('sooner');
    await expect(sim.locator('.v-ild')).toContainText('same level');

    await page.goto('lab/which-ear-first/?deg=90&hz=6000');
    await expect(sim.locator('.v-ild')).toContainText('louder');
    await expect(sim.locator('.say')).toContainText('Too high for timing');
    expect(errors).toEqual([]);
  });

  test('offers two directions until the outer ear is allowed to help', async ({ page }) => {
    await page.goto('lab/which-ear-first/?deg=150&hz=500');
    const sim = page.locator('nc-which-ear-first');
    await expect(sim.locator('.say')).toContainText('ambiguous');
    await sim.getByRole('checkbox', { name: /folds of the ear/ }).check();
    await expect(sim.locator('.say')).toContainText('folds of the outer ear');
    await expect(sim.locator('.say')).not.toContainText('the direction is ambiguous');
  });
});

test.describe('What a hearing loss takes away', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('takes the high consonants first and spares the vowels', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/speech-banana/');
    const sim = page.locator('nc-speech-banana');
    await expect(sim.locator('.say')).toContainText('still above the line');
    await expect(sim.locator('.got-1 .out')).toHaveText('She sells thin fish and chips');

    await sim.getByRole('radio', { name: 'Age' }).check();
    await expect(sim.locator('.say')).toContainText('fall below the line');
    await expect(sim.locator('.got-0 .out')).toHaveText('Mom made a big ball');
    await expect(sim.locator('.got-1 .out')).toContainText('_');

    await sim.getByRole('radio', { name: 'Middle ear' }).check();
    // A flat loss takes the vowels too
    await expect(sim.locator('.got-0 .out')).toContainText('_');
    await expect(sim.locator('.say')).toContainText('middle ear');
    expect(errors).toEqual([]);
  });

  test('follows the sliders', async ({ page }) => {
    await page.goto('lab/speech-banana/');
    const sim = page.locator('nc-speech-banana');
    await sim.locator('.f4000').fill('80');
    await sim.locator('.f4000').dispatchEvent('input');
    await expect(sim.locator('.o-f4000')).toHaveText('80 dB');
    await expect(sim.locator('.say')).toContainText('fall below the line');
  });
});

test.describe('The hearing chapter', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Only the links are checked'));

  test('all four lessons open and carry their labs', async ({ page }) => {
    await page.goto('chapters/hearing/');
    await expect(page.locator('h1')).toContainText('Hearing');

    await page.goto('chapters/hearing/sound/');
    await expect(page.locator('nc-build-a-sound')).toBeVisible();

    await page.goto('chapters/hearing/cochlea/');
    await expect(page.locator('nc-travelling-wave')).toBeVisible();
    // The lesson text links on to H.4 by number, inside a question that starts closed
    await expect(page.locator('.lesson-body a[href$="hearing-loss/"]').first()).toBeAttached();

    await page.goto('chapters/hearing/auditory-pathway/');
    await expect(page.locator('nc-which-ear-first')).toBeVisible();

    await page.goto('chapters/hearing/hearing-loss/');
    await expect(page.locator('nc-speech-banana')).toBeVisible();
  });
});
