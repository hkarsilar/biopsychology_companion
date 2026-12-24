import { test, expect } from '@playwright/test';

/** The two labs of the time chapter. The production task runs in real time, so it is slower than most. */
test.describe('A clock made of pulses', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same simulation on every screen'));

  test('runs sixty intervals at three lengths and rescales the axis', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/pulse-clock/');
    const sim = page.locator('nc-pulse-clock');
    await expect(sim.locator('.n-2000')).toContainText('no trials yet');

    await sim.getByRole('button', { name: /Run 60 of each/ }).click();
    for (const target of ['1000', '2000', '4000']) await expect(sim.locator(`.n-${target}`)).toContainText('60 intervals');
    await expect(sim.locator('.say')).toContainText(/per cent of their own length/);

    const axis = sim.getByRole('button', { name: 'Share of the target' });
    await expect(axis).toHaveAttribute('aria-pressed', 'false');
    await axis.click();
    await expect(sim.getByRole('button', { name: 'Milliseconds' })).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });

  test('a faster clock makes shorter intervals, a shut gate longer ones', async ({ page }) => {
    await page.goto('lab/pulse-clock/?speed=150');
    const sim = page.locator('nc-pulse-clock');
    await expect(sim.locator('.o-speed')).toHaveText('150 %');
    await sim.getByRole('button', { name: /Run 60 of each/ }).click();
    await expect(sim.locator('.say')).toContainText('shorter than');

    await page.goto('lab/pulse-clock/?gate=50');
    await expect(sim.locator('.o-gate')).toHaveText('50 %');
    await sim.getByRole('button', { name: /Run 60 of each/ }).click();
    await expect(sim.locator('.say')).toContainText('longer than');
  });
});

test.describe('Make it that long again', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The task is the same on every screen'));

  test('takes three answers of two presses each and plots them', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/that-long-again/');
    const sim = page.locator('nc-that-long-again');
    await expect(sim).toHaveAttribute('ready', '');
    await sim.getByRole('button', { name: 'Start' }).click();

    for (let i = 0; i < 3; i++) {
      const mark = sim.getByRole('button', { name: 'Press to start' });
      await expect(mark).toBeFocused({ timeout: 30_000 });
      await mark.click();
      await expect(sim.getByRole('button', { name: 'Press to stop' })).toBeVisible();
      await page.waitForTimeout(500);
      await sim.getByRole('button', { name: 'Press to stop' }).click();
      await expect(sim.locator('.where')).toContainText(`Flash ${i + 2} of 15`);
    }

    await sim.getByRole('button', { name: 'Stop here' }).click();
    await expect(sim.locator('#again-h')).toBeVisible();
    await expect(sim.locator('.sum')).toContainText(/slope|not enough/);
    await expect(sim.locator('.sum svg.chart')).toBeVisible();
    await expect(sim.locator('.sum table')).toBeAttached();
    expect(errors).toEqual([]);
  });

  test('ignores a double click and says what the task is before it starts', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('lab/that-long-again/');
    const sim = page.locator('nc-that-long-again');
    await expect(sim).toContainText('press once to start, once to stop');
    await sim.getByRole('button', { name: 'Start' }).click();

    const mark = sim.getByRole('button', { name: 'Press to start' });
    await expect(mark).toBeFocused({ timeout: 30_000 });
    await mark.dblclick();
    // The second half of the double click is too fast to be an answer, so the trial is still running
    await expect(sim.getByRole('button', { name: 'Press to stop' })).toBeVisible();
    await expect(sim.locator('.where')).toContainText('Flash 1 of 15');
  });
});

test.describe('The time chapter', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Only the links are checked'));

  test('both lessons open, and the chapter lists them', async ({ page }) => {
    await page.goto('chapters/time/');
    await expect(page.locator('h1')).toContainText('Time in the brain');
    await page.getByRole('link', { name: /The internal clock/ }).first().click();
    await expect(page.locator('h1')).toContainText('internal clock');
    await expect(page.locator('nc-pulse-clock')).toBeVisible();
    await expect(page.locator('nc-that-long-again')).toBeAttached();

    await page.goto('chapters/time/time-judgement/');
    await expect(page.locator('h1')).toContainText('Judging time');
    await expect(page.locator('nc-bisection')).toBeAttached();
    // The extension chapters link to each other and to the course by number
    await expect(page.getByRole('link', { name: /lesson T\.1/i }).first()).toBeVisible();
  });
});
