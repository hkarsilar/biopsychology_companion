import { test, expect } from '@playwright/test';

/** What a student on a train gets: the pages they already opened, and a plain note for the rest. */
test.describe('without a connection', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same helper on every screen'));

  test('keeps a lesson you have opened, and says so plainly for one you have not', async ({ page, context }) => {
    test.setTimeout(90_000);
    await page.goto('');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

    // Second visit, so the helper is in charge and keeps a copy of everything the page needs
    await page.goto('chapters/neuron/action-potential/');
    await expect(page.locator('h1')).toContainText('action potential');
    await page.reload();
    await expect(page.locator('nc-action-potential')).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('h1')).toContainText('action potential');
    // The page is not a bare document: its styles and its simulation came out of the copy too
    await expect(page.locator('nc-action-potential')).toBeVisible();
    expect(await page.evaluate(() => document.styleSheets.length), 'the stylesheets came back').toBeGreaterThan(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');

    await page.goto('chapters/emotion/phineas-gage/');
    await expect(page.locator('h1')).toContainText('has not been here before');
    await expect(page.getByText('Every page you have opened before')).toBeVisible();

    await context.setOffline(false);
    await page.goto('chapters/emotion/phineas-gage/');
    await expect(page.locator('h1')).toContainText('Gage');
  });

  test('a new build throws the old copies away', async ({ page }) => {
    await page.goto('');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    const names = await page.evaluate(() => caches.keys());
    expect(names.filter((n) => n.startsWith('pages-') || n.startsWith('files-')).length).toBeGreaterThan(0);
    const versions = new Set(names.map((n) => n.split('-')[1]));
    expect(versions.size, `one version at a time, got ${names.join(', ')}`).toBe(1);
  });

  test('leaves the caches of other sites on the same address alone', async ({ page }) => {
    // Several of the lecturer's projects share one github.io address, and cache storage is shared with them
    await page.goto('');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.evaluate(async () => {
      const other = await caches.open('some-other-project');
      await other.put(new Request('/biopsychology_companion/not-ours'), new Response('theirs'));
      // An older build of this site, which should go
      await caches.open('pages-200001010000');
      // The helper only sweeps when it starts up, which is what a new deploy does
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    });
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await expect
      .poll(async () => (await page.evaluate(() => caches.keys())).join(' '), { message: 'an old build of this site is cleared' })
      .not.toContain('pages-200001010000');
    const names = await page.evaluate(() => caches.keys());
    expect(names, 'the other project keeps its copies').toContain('some-other-project');
  });
});
