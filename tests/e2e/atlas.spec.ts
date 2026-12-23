import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { GROUPS } from '../../src/atlas/places';

const collect = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const axe = async (page: Page, sel: string) => {
  // The header stays on the screen and would cover what is below it
  await page.evaluate(() => scrollTo(0, 0));
  const r = await new AxeBuilder({ page }).include(sel).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
};
const view = (page: Page) => page.locator('nc-atlas-view');
const home = (page: Page) => page.locator('nc-atlas-home');
/** How many different colours a drawing has: an empty one has one */
const colours = (page: Page, host: string, sel: string) =>
  page.evaluate(
    ([h, s]) => {
      const cv = document.querySelector(h)!.shadowRoot!.querySelector(s) as HTMLCanvasElement;
      const c = document.createElement('canvas');
      [c.width, c.height] = [60, 50];
      const ctx = c.getContext('2d')!;
      ctx.drawImage(cv, 0, 0, 60, 50);
      const d = ctx.getImageData(0, 0, 60, 50).data;
      const seen = new Set<number>();
      for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) * 65536 + (d[i + 1] >> 4) * 256 + (d[i + 2] >> 4));
      return seen.size;
    },
    [host, sel] as const,
  );

for (const g of GROUPS)
  test(`atlas pages open without errors: ${g.name}`, async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'site.spec.ts opens some of them on a phone');
    test.setTimeout(120_000);
    const errors = collect(page);
    for (const id of g.items) {
      const res = await page.goto(`atlas/${id}/`);
      expect(res?.status(), id).toBe(200);
      await expect(view(page), id).toHaveAttribute('ready', '', { timeout: 20_000 });
      await expect(view(page), id).toHaveAttribute('cuts', '', { timeout: 20_000 });
      // The cross begins inside the part, so the text names it
      const name = await page.locator('h1').innerText();
      await expect(view(page).locator('.here b'), id).toHaveText(`${name}.`);
      await expect(view(page).locator('.back'), id).toBeHidden();
    }
    expect(errors).toEqual([]);
  });

test('a page of the atlas: turn the brain, use the cuts, find the way back', async ({ page }) => {
  const errors = collect(page);
  await page.goto('atlas/amygdala/');
  const v = view(page);
  await expect(v).toHaveAttribute('ready', '', { timeout: 20_000 });
  await expect(v).toHaveAttribute('cuts', '', { timeout: 20_000 });
  expect(await colours(page, 'nc-atlas-view', '.c-coronal')).toBeGreaterThan(6);

  const coronal = v.getByLabel('Coronal cut: move from back to front');
  const start = await coronal.inputValue();
  await coronal.fill('-80');
  await expect(v.locator('.here b')).not.toHaveText('Amygdala.');
  await expect(v.locator('.here small')).toContainText('80 mm posterior');
  await v.getByRole('button', { name: 'Back to the blue part' }).click();
  await expect(v.locator('.here b')).toHaveText('Amygdala.');
  expect(await coronal.inputValue()).toBe(start);

  // A click in the middle of the horizontal cut moves the other two
  const cut = v.locator('.c-horizontal');
  await cut.scrollIntoViewIfNeeded();
  const box = (await cut.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.85);
  await expect(v.getByLabel('Sagittal cut: move from left to right')).toHaveValue(/^-?[01]$/);
  expect(Number(await coronal.inputValue())).toBeLessThan(-60);

  await v.getByRole('button', { name: 'Below' }).click();
  await v.getByLabel('Show the connections').uncheck();
  await v.getByLabel('Show the connections').check();
  expect(await axe(page, 'nc-atlas-view')).toEqual([]);

  // The connections are links to other pages
  await v.getByRole('link', { name: 'Hypothalamus' }).click();
  await expect(page.locator('h1')).toHaveText('Hypothalamus');
  expect(errors).toEqual([]);
});

test('the atlas finds parts by what they do', async ({ page }) => {
  const errors = collect(page);
  await page.goto('atlas/');
  const h = home(page);
  await expect(h).toHaveAttribute('ready', '', { timeout: 20_000 });
  const box = h.getByLabel('What are you looking for?');
  await box.fill('why am I hungry');
  await expect(h.locator('.hits button').first()).toContainText('Hypothalamus');
  await h.getByRole('button', { name: 'fear', exact: true }).click();
  await expect(box).toHaveValue('fear');
  await h.locator('.hits button').first().click();
  await expect(h.locator('.card h3')).toHaveText('Amygdala');
  expect(await axe(page, 'nc-atlas-home')).toEqual([]);
  await h.getByRole('button', { name: '← All results' }).click();
  await expect(h.locator('.hits button')).toHaveCount(2);
  await box.fill('xylophone');
  await expect(h.locator('.answer')).toContainText('Nothing found');
  await box.fill('v1');
  await h.locator('.hits button').first().click();
  await h.getByRole('link', { name: 'Open its page' }).click();
  await expect(page.locator('h1')).toHaveText('Primary visual cortex (V1)');
  expect(errors).toEqual([]);
});

test('everyday tasks run through the brain, and stop where a part is switched off', async ({ page }) => {
  // The steps come one by one, slowly enough to read
  test.setTimeout(60_000);
  await page.goto('atlas/');
  const h = home(page);
  await expect(h).toHaveAttribute('ready', '', { timeout: 20_000 });
  await h.getByText('What does it take to…?').click();
  await expect(h.locator('.tasks button')).toHaveCount(12);
  await h.getByRole('button', { name: 'recognise a friend' }).click();
  const steps = h.locator('.steps li');
  await expect(steps.first()).toContainText('Primary visual cortex');
  await expect(steps.nth(4)).toHaveClass('wait');
  await expect(h.locator('.after')).toContainText('Now switch one of them off', { timeout: 25_000 });
  await h.getByRole('button', { name: 'Switch off step 3, Fusiform gyrus' }).click();
  await expect(steps.nth(2)).toContainText('not whose they are');
  await expect(steps.nth(3)).toHaveClass('gone');
  await expect(steps.nth(1)).toHaveClass('');
  expect(await axe(page, 'nc-atlas-home')).toEqual([]);
  await h.getByRole('button', { name: 'Another one' }).click();
  await expect(h.locator('.tasks button')).toHaveCount(12);
});

test('the atlas also works in the paper theme and without motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('nc-settings', JSON.stringify({ theme: 'light' })));
  await page.goto('atlas/?task=stove');
  const h = home(page);
  await expect(h).toHaveAttribute('ready', '', { timeout: 20_000 });
  // Nothing plays: all steps are there at once
  await expect(h.locator('.after')).toContainText('Now switch one of them off');
  expect(await axe(page, 'nc-atlas-home')).toEqual([]);
  await page.goto('atlas/hippocampus/');
  await expect(view(page)).toHaveAttribute('cuts', '', { timeout: 20_000 });
  expect(await axe(page, 'main')).toEqual([]);
});

test('lessons, glossary and toolbox lead to the atlas', async ({ page }) => {
  await page.goto('toolbox/');
  await page.getByRole('link', { name: 'Brain atlas' }).click();
  await expect(page.locator('h1')).toHaveText('Brain atlas');
  await expect(page.locator('.group li')).toHaveCount(GROUPS.reduce((n, g) => n + g.items.length, 0));
  await page.goto('chapters/emotion/amygdala-and-fear/');
  const parts = page.getByRole('region', { name: 'Brain parts in this lesson' });
  await parts.getByRole('link', { name: 'Amygdala' }).click();
  await expect(page.locator('h1')).toHaveText('Amygdala');
  await page.getByRole('link', { name: 'In the glossary' }).click();
  await expect(page.locator('#amygdala').getByRole('link', { name: 'Amygdala' })).toBeVisible();
});
