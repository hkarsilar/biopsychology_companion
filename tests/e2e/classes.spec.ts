import { test, expect, type Page } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), 'dist');
const classes = existsSync(join(dist, 'course'))
  ? readdirSync(join(dist, 'course'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('class-'))
      .map((d) => Number(d.name.slice('class-'.length)))
      .sort((a, b) => a - b)
  : [];

const watch = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};

test.describe('a page for each class', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The same links on every screen'));

  test('the course page opens all fifteen of them', async ({ page }) => {
    await page.goto('course/');
    const titles = page.locator('.timeline .ct a');
    await expect(titles).toHaveCount(15);
    const first = titles.first();
    await expect(first).toHaveAttribute('href', /course\/class-1\//);
    await first.click();
    await expect(page.locator('h1')).toHaveText('Introduction to Biopsychology 1');
  });

  test('every class page links lessons, labs and the next class, and nothing is dead', async ({ page, request }) => {
    expect(classes).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    const seen = new Set<string>();
    for (const n of classes) {
      const errors = watch(page);
      const res = await page.goto(`course/class-${n}/`);
      expect(res?.status(), `class ${n}`).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
      // Every class reads something before it, and asks something after it
      expect(await page.locator('.lessons > li').count(), `class ${n} lessons`).toBeGreaterThan(0);
      expect(await page.locator('.ask > li').count(), `class ${n} questions`).toBeGreaterThan(1);
      await expect(page.locator('.watch')).toBeVisible();
      for (const href of await page.locator('.page a[href^="/biopsychology_companion/"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!))) {
        if (seen.has(href)) continue;
        seen.add(href);
        const r = await request.get(href.split('#')[0]!);
        expect(r.status(), href).toBe(200);
      }
      expect(errors, `class ${n}`).toEqual([]);
    }
  });

  test('class 15 keeps the calm note of the depression chapter', async ({ page }) => {
    await page.goto('course/class-15/');
    await expect(page.locator('.support')).toContainText('113');
  });

  test('the quiz opens with only this class’s lessons ticked', async ({ page }) => {
    await page.goto('course/class-11/');
    const quiz = page.getByRole('link', { name: 'Quiz on these lessons' });
    await expect(quiz).toHaveAttribute('href', /\?lesson=6\.4,6\.5,6\.6$/);
    await quiz.click();
    await page.waitForSelector('nc-quiz[ready]');
    const ticked = page.locator('.chooser input[type="checkbox"]:checked, .seg input[type="checkbox"]:checked');
    const values = await page.locator('nc-quiz input[type="checkbox"]:checked').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    expect(values.filter((v) => /^\d\.\d$/.test(v)).sort()).toEqual(['6.4', '6.5', '6.6']);
    expect(await ticked.count()).toBeGreaterThan(0);
  });
});
