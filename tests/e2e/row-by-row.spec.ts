import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { answer, CARDS, make, next, WIDTH } from '../../src/sims/row-by-row/model';

const sim = (page: Page) => page.locator('nc-row-by-row');
const open = async (page: Page, query = ''): Promise<string[]> => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`lab/row-by-row/${query}`);
  await expect(sim(page).locator('.sim')).toBeVisible();
  return errors;
};
const axe = async (page: Page) => {
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  const r = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
};

test('row by row: a wrong cell is explained, and the finished picture is the right one', async ({ page }) => {
  const errors = await open(page, '?rule=110&seed=5');
  const g = sim(page);
  const { rows } = make('rows', 5, 110);
  await expect(g.locator('.todo')).toContainText('Rule 110');
  await axe(page);

  // Row 1 with one cell too many
  const right = next(rows[0], 110);
  for (let i = 0; i < WIDTH; i++) if (right[i]) await g.getByRole('button', { name: new RegExp(`^Cell ${i + 1} black`) }).click();
  const extra = right.indexOf(0);
  await g.getByRole('button', { name: new RegExp(`^Cell ${extra + 1} black`) }).click();
  await g.getByRole('button', { name: 'Check row 1' }).click();
  await expect(g.locator('.say')).toContainText('One cell is not right yet');
  await expect(g.locator('.say')).toContainText(`Cell ${extra + 1}`);
  await axe(page);
  await g.getByRole('button', { name: new RegExp(`^Cell ${extra + 1} black, not right yet`) }).click();
  await g.getByRole('button', { name: 'Check row 1' }).click();
  await expect(g.locator('.say')).toContainText('On to row 2');

  for (let t = 2; t < rows.length; t++) await g.getByRole('button', { name: 'Do this row for me' }).click();
  await expect(g.locator('.say')).toContainText('The picture is finished');
  const drawn = await g.locator('.r').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('.c')].map((c) => (c.classList.contains('on') ? 1 : 0)).join('')));
  expect(drawn).toEqual(rows.map((r) => r.join('')));
  expect(errors).toEqual([]);
});

test('row by row: from a number to the cards, and on to drawing that rule', async ({ page }) => {
  const errors = await open(page, '?level=number&seed=5');
  const g = sim(page);
  const rule = Number((await g.locator('.todo').textContent())?.match(/Rule (\d+)/)?.[1]);
  expect(rule).toBeGreaterThan(0);
  await g.getByRole('button', { name: 'Check' }).click();
  await expect(g.locator('.say')).toContainText('8 are still open');
  const cards = g.locator('.cards button');
  for (let k = 0; k < 8; k++) if (answer(rule, CARDS[k])) await cards.nth(k).click();
  for (let k = 0; k < 8; k++) if (!answer(rule, CARDS[k])) await cards.nth(k).click().then(() => cards.nth(k).click());
  await g.getByRole('button', { name: 'Check' }).click();
  await expect(g.locator('.say')).toContainText(`= ${rule}`);
  await expect(g.locator('.say')).toHaveClass(/good/);
  await axe(page);
  await g.getByRole('button', { name: 'Now draw this rule' }).click();
  await expect(g.locator('.todo')).toContainText(`Rule ${rule}. Draw rows`);
  expect(errors).toEqual([]);
});

test('row by row: from a picture to the rule, with the place that proves it', async ({ page }) => {
  const errors = await open(page, '?level=back&seed=5');
  const g = sim(page);
  const { rule } = make('back', 5);
  const cards = g.locator('.cards button');
  for (let k = 0; k < 8; k++) if (!answer(rule, CARDS[k])) await cards.nth(k).click().then(() => cards.nth(k).click());
  for (let k = 0; k < 8; k++) if (answer(rule, CARDS[k])) await cards.nth(k).click();
  // One card wrong: the tool points at a place in the picture
  await cards.nth(2).click();
  await g.getByRole('button', { name: 'Check' }).click();
  await expect(g.locator('.say')).toContainText('Look at row');
  await expect(g.locator('.c.see').first()).toBeVisible();
  await cards.nth(2).click();
  await g.getByRole('button', { name: 'Check' }).click();
  await expect(g.locator('.say')).toContainText(`this is rule ${rule}`);
  await axe(page);
  expect(errors).toEqual([]);
});

test('row by row: the keyboard draws a row, and the cells above are marked', async ({ page }) => {
  await open(page, '?rule=30&seed=5');
  const g = sim(page);
  await g.getByRole('button', { name: /^Cell 1 black/ }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(g.getByRole('button', { name: /^Cell 3 black/ })).toBeFocused();
  await expect(g.locator('.r[data-t="0"] .c.up')).toHaveCount(3);
  await page.keyboard.press(' ');
  await expect(g.getByRole('button', { name: /^Cell 3 black/ })).toHaveAttribute('aria-pressed', 'true');
});
