import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const SHEETS = ['foundations', 'neuron', 'networks', 'anatomy', 'methods', 'vision', 'touch', 'emotion', 'depression'];
const VERSIONS = ['full', 'gaps', 'titles'];
const collect = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const open = async (page: Page, slug: string, version = 'full') => {
  await page.goto(`toolbox/sheets/${slug}/${version === 'full' ? '' : `?version=${version}`}`);
  await expect(page.locator('.sheet-tools')).toHaveAttribute('data-ready', '');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
};
const pagesOf = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
/** Boxes that are too small for what is in them, and how far the grid goes over the edge */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const grid = document.querySelector('.sheet-grid')!;
    const boxes = [...grid.querySelectorAll('.sheet-box')].filter((b) => b.scrollHeight > b.clientHeight + 2 || b.scrollWidth > b.clientWidth + 2);
    return { grid: Math.max(0, grid.scrollHeight - grid.clientHeight - 2), boxes: boxes.map((b) => b.querySelector('h2')!.textContent) };
  });

for (const slug of SHEETS)
  test(`sheet ${slug}: fits on one page in every version, and passes axe`, async ({ page }, info) => {
    test.setTimeout(90_000);
    const errors = collect(page);
    for (const version of VERSIONS) {
      await open(page, slug, version);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${version}: side scroll`).toBeLessThanOrEqual(0);
      if (info.project.name === 'desktop') expect(await overflow(page), version).toEqual({ grid: 0, boxes: [] });
      expect(pagesOf(await page.pdf({ preferCSSPageSize: true, printBackground: true })), `${version}: pages`).toBe(1);
      const r = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${version}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });

test('the version with gaps: a word comes back with a click or a key', async ({ page }) => {
  await open(page, 'neuron');
  await page.getByLabel('With gaps').check();
  await expect(page).toHaveURL(/version=gaps/);
  const say = page.locator('.say-gaps');
  await expect(say).toContainText('Say the word first');
  const gaps = page.getByRole('button', { name: /^Gap \d+: show the word$/ });
  const all = await gaps.count();
  expect(all).toBeGreaterThan(20);

  await gaps.first().click();
  await expect(gaps).toHaveCount(all - 1);
  await expect(say).toHaveText(`You looked at 1 of ${all} words.`);
  await expect(page.locator('.say-word')).not.toBeEmpty();

  // With the keyboard: open one, and Tab goes on to the next
  await gaps.first().focus();
  await page.keyboard.press('Enter');
  await expect(gaps).toHaveCount(all - 2);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(say).toHaveText(`You looked at 3 of ${all} words.`);

  await page.getByRole('button', { name: 'Show all words' }).click();
  await expect(gaps).toHaveCount(0);
  await expect(say).toHaveText(`All ${all} words are there again.`);
  await page.getByRole('button', { name: 'Hide them again' }).click();
  await expect(gaps).toHaveCount(all);
  await page.getByLabel('Everything').check();
  await expect(gaps).toHaveCount(0);
  await expect(page).not.toHaveURL(/version/);
  await expect(page.getByRole('button', { name: /Show all|Hide them/ })).toBeHidden();
});

test('only titles: a box opens and closes, and the help note stays', async ({ page }) => {
  await open(page, 'depression', 'titles');
  const box = page.locator('.sheet-box', { has: page.getByRole('heading', { name: 'Weeks of stress' }) });
  await expect(box.locator('ul')).toBeHidden();
  await expect(page.locator('.say-gaps')).toContainText('8 empty boxes');
  await page.getByRole('button', { name: 'Show: Weeks of stress' }).click();
  await expect(box.locator('ul')).toBeVisible();
  await expect(page.locator('.say-gaps')).toHaveText('You opened 1 of 8 boxes.');
  await page.getByRole('button', { name: 'Hide: Weeks of stress' }).click();
  await expect(box.locator('ul')).toBeHidden();
  await expect(page.locator('.sheet')).toContainText('0800-0113');
  await expect(page.getByText('In the Netherlands, call')).toBeVisible();
  await expect(page.getByText('What starts a loop, and what keeps it going?')).toBeVisible();
  await page.getByRole('button', { name: 'Show all boxes' }).click();
  await expect(box.locator('ul')).toBeVisible();
  // Chapter 9 stays calm
  await expect(page.locator('.sheet .face')).toHaveCount(0);
});

test('the overview: nine small sheets, and all nine for the printer', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = String(document.querySelectorAll('.sheet.titles').length);
    };
  });
  const errors = collect(page);
  await page.goto('toolbox/sheets/');
  await expect(page.locator('.pile-tools')).toHaveAttribute('data-ready', '');
  await expect(page.locator('.sheet-pile .sheet')).toHaveCount(9);
  // The small ones are pictures: no box may flow as on a phone, and nothing in them can be reached with Tab
  const [w, h] = await page.locator('.sheet-pile .sheet').first().evaluate((s) => [s.clientWidth, s.clientHeight]);
  expect(h / w).toBeCloseTo(1.414, 1);
  await expect(page.locator('.sheet-pile .mini[inert]')).toHaveCount(9);

  await page.getByRole('button', { name: 'only titles' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-printed', '9');
  expect(pagesOf(await page.pdf({ preferCSSPageSize: true, printBackground: true }))).toBe(9);
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await expect(page.locator('.sheet.titles')).toHaveCount(0);

  await page.getByRole('link', { name: 'Sheet 6, with gaps' }).click();
  await expect(page).toHaveURL(/sheets\/vision\/\?version=gaps/);
  await expect(page.locator('.sheet')).toHaveClass(/gaps/);
  expect(errors).toEqual([]);
});
