import { test, expect } from '@playwright/test';

/** The task runs in real time, so this spec is slower than the rest. */
test.describe('How long was that?', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The task is the same on every screen'));

  test('runs the task, takes answers, and reads the curves back', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('lab/bisection/');
    const sim = page.locator('nc-bisection');
    await expect(sim).toHaveAttribute('ready', '');
    await sim.getByRole('button', { name: 'Start' }).click();

    // The four practice flashes come first, and ask nothing
    await expect(sim.locator('.where')).toContainText('Getting used to it');
    await expect(sim.locator('.where')).toContainText('Flash 1 of 28', { timeout: 30_000 });

    for (let i = 0; i < 6; i++) {
      const button = sim.getByRole('button', { name: i % 2 ? /^Long/ : /^Short/ });
      await button.click({ timeout: 20_000 });
      if (i < 5) await expect(sim.locator('.where')).toContainText(`Flash ${i + 2} of 28`);
    }

    await sim.getByRole('button', { name: 'Stop here' }).click();
    await expect(sim.locator('#end-h')).toBeVisible();
    // Six answers is not enough for both curves, so the page has to say something either way
    await expect(sim.locator('.sum')).toContainText(/halfway line|point of equality|same|earlier/);
    await expect(sim.locator('.sum svg.chart')).toBeVisible();
    await expect(sim.locator('.sum table')).toBeAttached();
    expect(errors).toEqual([]);
  });

  test('says what it is before it starts, and does not need the mouse', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('lab/bisection/');
    const sim = page.locator('nc-bisection');
    await expect(sim).toContainText('28 flashes');
    await sim.getByRole('button', { name: 'Start' }).click();
    await expect(sim.locator('.where')).toContainText('Flash 1 of 28', { timeout: 30_000 });
    const short = sim.getByRole('button', { name: /^Short/ });
    await expect(short).toBeFocused({ timeout: 20_000 });
    await page.keyboard.press('j');
    await expect(sim.locator('.where')).toContainText('Flash 2 of 28');
    await expect(short).toBeFocused({ timeout: 20_000 });
    await page.keyboard.press('f');
    await expect(sim.locator('.where')).toContainText('Flash 3 of 28');
  });
});
