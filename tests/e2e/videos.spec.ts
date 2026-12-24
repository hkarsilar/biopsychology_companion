import { test, expect, type Page } from '@playwright/test';

/**
 * The videos. The point of the player is what it does not do: while a page is read,
 * nothing at all is asked of YouTube, and the first press of Play is the only moment
 * anything leaves the page.
 */

/** Every address the page asks for that belongs to Google or YouTube */
function outsideCalls(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (/youtube|ytimg|google|gstatic|doubleclick/.test(host)) seen.push(r.url());
  });
  return seen;
}

test.describe('Videos', () => {
  test.beforeEach(async ({ page }) => {
    // The test machine has no way out, and should need none: anything that tries is aborted and counted
    await page.route(/youtube|ytimg|google|gstatic|doubleclick/, (route) => route.abort());
  });

  test('asks nothing of YouTube until Play is pressed, then loads the nocookie player', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'The same player on every screen');
    const calls = outsideCalls(page);

    await page.goto('videos/');
    await expect(page.locator('h1')).toContainText('worth the minutes');
    const cards = page.locator('nc-video');
    expect(await cards.count()).toBeGreaterThan(30);
    // Reading the page, scrolling it, and still nothing
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(300);
    expect(calls).toEqual([]);
    await expect(page.locator('nc-video iframe')).toHaveCount(0);

    const first = cards.first();
    const id = await first.getAttribute('data-id');
    await first.getByRole('button', { name: /Play/ }).click();

    const player = first.locator('iframe');
    await expect(player).toHaveCount(1);
    await expect(player).toHaveAttribute('src', new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${id}\\?`));
    await expect(player).toHaveAttribute('title', (await first.getAttribute('data-title')) ?? '');
    // One press loads one video, and no other card has woken up
    await expect(page.locator('nc-video iframe')).toHaveCount(1);
    expect(calls.every((u) => u.includes('youtube-nocookie.com/embed/'))).toBe(true);
  });

  test('is on the page before its script is, and links out to YouTube itself', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'The same markup on every screen');
    const res = await page.goto('videos/');
    const html = (await res?.text()) ?? '';
    // The card, the title and the button come from the build, so a reader without JavaScript sees them too
    expect(html).toContain('Play this video');
    expect(html).toContain('Nothing is loaded from YouTube until you press Play.');
    // No player in the page itself: the iframe is built only by the press
    expect(html).not.toContain('<iframe');

    const first = page.locator('nc-video').first();
    const id = await first.getAttribute('data-id');
    await expect(first.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', `https://www.youtube.com/watch?v=${id}`);
  });

  test('puts its own videos on a lesson, and sends the chapter page to the list', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'The same lists on every screen');
    await page.goto('chapters/anatomy/cortex/');
    const watch = page.getByRole('heading', { name: 'Watch', exact: true });
    await expect(watch).toBeVisible();
    // 4.6 is the language lesson: two patients with Broca's aphasia and one with Wernicke's
    await expect(page.locator('nc-video')).toHaveCount(3);
    await expect(page.locator('nc-video').first().getByRole('heading')).toContainText("Broca's aphasia");

    await page.goto('chapters/vision/');
    const card = page.locator('.card', { hasText: 'Videos' });
    await expect(card).toBeVisible();
    await card.getByRole('link', { name: /videos/ }).click();
    await expect(page).toHaveURL(/videos\/#vision$/);
    await expect(page.getByRole('heading', { name: /Vision/ })).toBeVisible();
  });

  test('a lesson with no video says nothing about videos', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'The same markup on every screen');
    await page.goto('chapters/neuron/summation/');
    await expect(page.locator('nc-video')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Watch', exact: true })).toHaveCount(0);
  });
});
