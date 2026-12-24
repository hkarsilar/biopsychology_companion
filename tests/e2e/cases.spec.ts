import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readdirSync } from 'node:fs';

const FILES = readdirSync('src/content/cases').map((f) => f.replace('.mdx', ''));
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
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
};
const exam = (page: Page) => page.locator('nc-examine');
const where = (page: Page) => page.locator('nc-where');

test('every case file opens and can be examined', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'site.spec.ts opens some of them on a phone');
  test.setTimeout(150_000);
  const errors = collect(page);
  for (const id of FILES) {
    const res = await page.goto(`cases/${id}/`);
    expect(res?.status(), id).toBe(200);
    await expect(exam(page), id).toHaveAttribute('ready', '');
    await exam(page).getByRole('button', { name: 'Show all results' }).click();
    await expect(exam(page).locator('.can li').first(), id).toBeVisible();
    await expect(exam(page).locator('.cannot li').first(), id).toBeVisible();
    await expect(where(page).locator('.options button').nth(2), id).toBeAttached();
    await expect(page.locator('.sources li').first(), id).toBeAttached();
  }
  expect(errors).toEqual([]);
});

test('a case file: guess, see the pattern, find the place on the brain', async ({ page }) => {
  const errors = collect(page);
  await page.goto('cases/hm/');
  const e = exam(page);
  await e.getByRole('group', { name: /repeat the number 584/ }).getByRole('button', { name: 'Can', exact: true }).click();
  const first = e.locator('li.t').first();
  await expect(first.locator('.r')).toBeFocused();
  await expect(first.locator('.r')).toContainText('You guessed it.');
  await expect(e.locator('.can li')).toHaveText(['keep a number in mind']);
  await e.getByRole('group', { name: /had for lunch/ }).getByRole('button', { name: 'Can', exact: true }).click();
  await expect(e.locator('li.t').nth(1).locator('.r')).toContainText('You had expected the opposite.');
  await expect(e.locator('.cannot li')).toHaveText(['remember lunch']);
  await expect(e.locator('.sum')).toHaveText('1 of 2 guessed.');
  await e.getByRole('button', { name: 'Show all results' }).click();
  await expect(e.locator('.can li')).toHaveCount(5);
  await expect(e.locator('.sum')).toContainText('You guessed 1 of 2.');
  await axe(page, 'nc-examine');
  await e.getByRole('button', { name: 'Start again' }).click();
  await expect(e.locator('.r:visible')).toHaveCount(0);

  const w = where(page);
  await w.scrollIntoViewIfNeeded();
  await expect(w).toHaveAttribute('ready', '', { timeout: 20_000 });
  await expect(w.locator('.wait')).toBeHidden();
  // Click on the brain to learn a name
  const box = (await w.locator('.c-3d').boundingBox())!;
  await w.locator('.c-3d').click({ position: { x: box.width * 0.45, y: box.height * 0.45 } });
  await expect(w.locator('.is')).toContainText('You clicked on:');
  await w.getByRole('button', { name: 'The cerebellum' }).click();
  await expect(w.locator('.fb')).toBeFocused();
  await expect(w.locator('.fb')).toContainText('Not quite.');
  await expect(w.locator('.options .right')).toContainText('The hippocampus');
  await expect(w.locator('.fb a').first()).toHaveAttribute('href', /\/atlas\/hippocampus\/$/);
  await axe(page, 'nc-where');
  await w.getByRole('button', { name: 'Ask me again' }).click();
  await expect(w.locator('.fb')).toBeHidden();
  await expect(w.locator('.options button').first()).toBeFocused();
  expect(errors).toEqual([]);
});

test('a case without damage in the brain asks for the cause, without a picture', async ({ page }) => {
  await page.goto('cases/john-dalton/');
  const w = where(page);
  await expect(w).toHaveAttribute('ready', '');
  await expect(w.locator('canvas')).toHaveCount(0);
  await w.getByRole('button', { name: 'One of the three kinds of cones' }).click();
  await expect(w.locator('.fb')).toContainText('Yes.');
  await axe(page, 'main');
});

test('the case about depression shows where to find help', async ({ page }) => {
  await page.goto('cases/depression/');
  await expect(page.getByRole('complementary', { name: 'If this chapter is about you' })).toBeVisible();
  await expect(page.getByText('An invented person with a typical story')).toBeVisible();
});

test('front page: two orders, and a table for double dissociations', async ({ page }) => {
  const errors = collect(page);
  await page.goto('cases/');
  await expect(page.locator('.files section').first().locator('h2')).toContainText('The neuron');
  await expect(page.locator('.files li')).toHaveCount(FILES.length);
  await page.getByRole('button', { name: 'By year' }).click();
  await expect(page.locator('.files section:visible')).toHaveCount(0);
  await expect(page.locator('.files li')).toHaveCount(FILES.length);
  const years = await page.locator('.files li').evaluateAll((l) => l.map((x) => Number((x as HTMLElement).dataset.year)));
  expect(years).toEqual([...years].sort((a, b) => a - b));
  await page.getByRole('button', { name: 'By chapter' }).click();
  await expect(page.locator('.files section:visible').first().locator('li')).not.toHaveCount(0);

  const p = page.locator('nc-pairs');
  await expect(p.locator('.v h3')).toHaveText('A double dissociation');
  await expect(p.locator('td.full')).toHaveCount(2);
  await p.getByLabel('Who can …').selectOption('grasp');
  await p.getByLabel('… or …').selectOption('things');
  await expect(p.locator('.v')).toContainText('D.F. can grasp what they see, but cannot recognise things by sight. With R.V., it is the other way round.');
  await p.getByLabel('… or …').selectOption('grasp');
  await expect(p.locator('.v h3')).toHaveText('Twice the same');
  for (let i = 0; i < 8; i++) {
    await p.getByRole('button', { name: 'Show me a pair' }).click();
    await expect(p.locator('.v h3')).toHaveText('A double dissociation');
  }
  await axe(page, 'main');
  expect(errors).toEqual([]);
});

test('lessons, chapters and the atlas lead to the case files', async ({ page }) => {
  await page.goto('chapters/anatomy/');
  await expect(page.getByRole('link', { name: 'The man called Tan' })).toBeVisible();
  await page.goto('atlas/amygdala/');
  await page.getByRole('link', { name: 'S.M., the woman without fear' }).click();
  await expect(page.locator('h1')).toHaveText('S.M., the woman without fear');
  await page.locator('.lessons a').first().click();
  await expect(page.getByRole('heading', { name: 'Case files for this lesson' })).toBeAttached();
  await expect(page.locator('.cases').getByRole('link', { name: 'S.M., the woman without fear' })).toBeAttached();
});

test('fits a phone, also in the paper theme', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => localStorage.setItem('nc-settings', JSON.stringify({ theme: 'light' })));
  for (const path of ['cases/', 'cases/mrs-s/', 'cases/charles-whitman/']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    if (path !== 'cases/') await exam(page).getByRole('button', { name: 'Show all results' }).click();
    await axe(page, 'main');
  }
});
