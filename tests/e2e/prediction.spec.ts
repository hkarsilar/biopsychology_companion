import { test, expect } from '@playwright/test';

/** The two labs of the predictive brain chapter. */
test.describe("The brain's best guess", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('pulls the guess towards stillness as the contrast falls', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/best-guess/');
    const sim = page.locator('nc-best-guess');
    await expect(sim.locator('.v-real')).toHaveText('6.0°/s');
    await expect(sim.locator('.say')).toContainText('sharp at this contrast');

    await sim.getByRole('radio', { name: 'Dusk' }).check();
    await expect(sim.locator('.say')).toContainText('towards standing still');
    await expect(sim.locator('.v-seen')).toContainText('slower');
    expect(errors).toEqual([]);
  });

  test('lets the expectation win or lose', async ({ page }) => {
    await page.goto('lab/best-guess/?preset=sure');
    const sim = page.locator('nc-best-guess');
    await expect(sim.locator('.say')).toContainText('leans on it heavily');

    await page.goto('lab/best-guess/?preset=open');
    await expect(sim.locator('.say')).toContainText('barely pulls');
  });
});

test.describe('Bumps and dents', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('turns every bump into a dent, and has no shape from the side', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/light-from-above/');
    const sim = page.locator('nc-light-from-above');
    await expect(sim.locator('.say')).toContainText('look like bumps');
    await expect(sim.getByRole('button', { name: /Disc 1,/ })).toHaveAttribute('aria-label', /bump/);

    await sim.getByRole('button', { name: 'Turn the picture over' }).click();
    await expect(sim.locator('.scores')).toContainText('turned over');
    await expect(sim.getByRole('button', { name: /Disc 1,/ })).toHaveAttribute('aria-label', /dent/);

    await sim.getByRole('radio', { name: 'Left' }).check();
    await expect(sim.locator('.say')).toContainText('no shape');
    expect(errors).toEqual([]);
  });

  test('makes one disc the odd one out when it is clicked', async ({ page }) => {
    await page.goto('lab/light-from-above/');
    const sim = page.locator('nc-light-from-above');
    await sim.getByRole('button', { name: /Disc 10,/ }).click();
    await expect(sim.locator('.say')).toContainText('the odd one looks like a dent');
  });

  test('times a search and counts only the right answers', async ({ page }) => {
    await page.goto('lab/light-from-above/?mode=find');
    const sim = page.locator('nc-light-from-above');
    await expect(sim.locator('.scores')).toContainText('as fast as you can');
    // The wrong disc, deliberately: whichever is not ringed afterwards
    await sim.getByRole('button', { name: /^Disc/ }).first().click();
    await expect(sim.locator('.scores')).toContainText(/Found in|wrong disc/);
    await sim.getByRole('button', { name: 'Another search' }).click();
    await expect(sim.locator('.say')).toContainText('A few more searches');
  });
});

test.describe('The predictive brain chapter', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Only the links are checked'));

  test('both lessons open and carry their labs', async ({ page }) => {
    await page.goto('chapters/prediction/');
    await expect(page.locator('h1')).toContainText('predictive brain');

    await page.goto('chapters/prediction/predictive-brain/');
    await expect(page.locator('nc-best-guess')).toBeVisible();
    await expect(page.locator('.math-block')).toHaveAttribute('tabindex', '0');

    await page.goto('chapters/prediction/illusions-as-predictions/');
    await expect(page.locator('nc-light-from-above')).toBeVisible();
    await expect(page.locator('.lesson-body a[href$="pathway/"]').first()).toBeAttached();
  });
});
