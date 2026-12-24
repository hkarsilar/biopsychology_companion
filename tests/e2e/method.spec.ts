import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const tool = (page: Page) => page.locator('nc-method');
const open = async (page: Page, query = ''): Promise<string[]> => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`toolbox/method/${query}`);
  await expect(tool(page)).toHaveAttribute('ready', '');
  return errors;
};
const axe = async (page: Page) => {
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  const r = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
};

test('which method: each answer crosses out more, with a reason, and a link keeps the question', async ({ page }) => {
  const errors = await open(page);
  const g = tool(page);
  await expect(g.locator('.sum')).toHaveText('Ten methods, and none of them is the best');
  await expect(g.locator('li:not(.out)')).toHaveCount(10);
  await g.getByLabel('What is the brain doing?').check();
  await expect(g.locator('.sum')).toHaveText('5 of 10 are left');
  await g.getByLabel('To a fraction of a second').check();
  await expect(g.locator('li.out', { hasText: 'fMRI' }).first()).toContainText('The blood comes seconds late.');
  await g.getByLabel('Healthy volunteers').check();
  await expect(g.locator('.sum')).toHaveText('Two are left: EEG and ERP and MEG');
  // The same three answers are one of the examples
  await expect(g.getByRole('button', { name: 'When does the brain notice that a word does not fit?' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/needs=activity\.fast\.healthy/);
  await axe(page);
  await page.reload();
  await expect(g.getByLabel('Healthy volunteers')).toBeChecked();
  await expect(g.locator('li:not(.out)')).toHaveCount(2);
  await g.getByRole('button', { name: 'Start again' }).click();
  await expect(g.locator('li.out')).toHaveCount(0);
  await expect(page).not.toHaveURL(/needs/);
  expect(errors).toEqual([]);
});

test('which method: two share the work, and some wishes nobody can fulfil', async ({ page }, info) => {
  await open(page);
  const g = tool(page);
  await g.getByRole('button', { name: 'Which area answers to faces, and when?' }).click();
  await expect(g.locator('.sum')).toHaveText('No single method can do all of this');
  await expect(g.locator('.team')).toContainText('EEG and ERP for the time, and fMRI for the place.');
  if (info.project.name === 'phone') {
    // The methods are far below: a strip says what is left and leads there
    await expect(g.locator('.strip')).toContainText('No single method');
    await g.locator('.strip').getByRole('button', { name: 'Show' }).click();
    await expect(g.locator('.sum')).toBeInViewport();
    await expect(g.locator('.strip')).toBeHidden();
  } else await expect(g.locator('.strip')).toBeHidden();
  await axe(page);
  await open(page, '?needs=chemistry.fast.nonsense');
  await expect(g.locator('.team')).toContainText('For this question, nobody can do it yet: “To a fraction of a second”');
  await open(page, '?needs=single.healthy');
  await expect(g.locator('.team')).toContainText('Single cells can only be heard with an open skull');
});
