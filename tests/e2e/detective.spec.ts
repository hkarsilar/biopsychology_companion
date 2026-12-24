import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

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
const game = (page: Page) => page.locator('nc-detective');
const tool = (page: Page) => page.locator('nc-lesion');
const suspect = (page: Page, name: string) => game(page).getByRole('button', { name: `${name}: crossed out` });

test('the detective: test, cross out, ask, name the place, and keep it', async ({ page }) => {
  const errors = collect(page);
  // Patient 14 on level 3: the right half of the pons
  await page.goto('toolbox/detective/?level=3&patient=14');
  const g = game(page);
  await expect(g.locator('.count')).toHaveText('47 of 47 left');
  await expect(g.getByRole('img', { name: 'Strength: not tested' })).toBeVisible();

  // Crossing out without a test: the colleague says no
  await g.getByRole('button', { name: 'Cross out all 10' }).click();
  await expect(g.locator('.count')).toHaveText('33 of 47 left');
  await g.getByRole('button', { name: /Ask a colleague/ }).click();
  await expect(g.locator('.hint')).toContainText('you have done no test yet');
  await g.getByRole('button', { name: 'Bring back all 10' }).click();
  await expect(g.locator('.count')).toHaveText('47 of 47 left');

  // The smile test changes the face, the chart and the list
  await g.getByRole('button', { name: /Smile, and now lift your eyebrows/ }).click();
  await expect(g.locator('.tests li.bad p')).toContainText('right half of the forehead stays smooth');
  await expect(g.getByRole('img', { name: 'one corner of the mouth hangs down, on the right' })).toBeVisible();
  await expect(g.getByRole('img', { name: 'Strength: fails on right half of the forehead, right half of the face' })).toBeVisible();
  await expect(g.locator('.time')).toHaveText('3 minutes');
  await g.getByRole('button', { name: /Ask a colleague/ }).click();
  await expect(g.locator('.hint')).toContainText('You can cross out more: 45 places do not fit any more');

  // A name that fits, but is wrong, and then the right one
  await g.getByText('Name the place', { exact: true }).click();
  await g.getByRole('button', { name: 'It is this: Facial nerve, on the right' }).click();
  await expect(g.locator('.hint')).toContainText('one other place does, too');
  await g.getByRole('button', { name: /Walk along a line/ }).click();
  await expect(g.locator('.tests li.bad p').last()).toContainText('left leg drags behind');
  await axe(page, 'nc-detective');
  await g.getByText('Name the place', { exact: true }).click();
  await g.getByRole('button', { name: 'It is this: Pons, one half, on the right' }).click();
  await expect(g.locator('.end')).toBeFocused();
  await expect(g.locator('.end h3')).toHaveText('Yes, there it is: Pons, one half, on the right');
  await expect(g.getByRole('img', { name: /of 3 stars/ })).toBeVisible();
  await expect(g.locator('.end a[href$="/atlas/pons/"]')).toBeVisible();
  await expect(g.locator('.who .note')).toHaveText('You have found 1 of 30 places so far.');
  await g.getByRole('button', { name: 'What would the other tests show?' }).click();
  await expect(g.locator('.tests li p')).toHaveCount(22);
  await axe(page, 'nc-detective');

  await g.getByRole('button', { name: 'Next patient' }).click();
  await expect(g.locator('.end')).toBeHidden();
  await expect(g.locator('.who h3')).toBeFocused();
  await expect(g.locator('.who .note')).toContainText('You have found 1 of 30 places so far.');
  expect(new URL(page.url()).searchParams.get('patient')).not.toBe('14');
  expect(errors).toEqual([]);
});

test('the detective: the last one left, the patient of the day, and giving up', async ({ page }) => {
  await page.goto('toolbox/detective/');
  const g = game(page);
  await expect(g.locator('.who .note')).toContainText('patient of the day');
  await expect(g.locator('[data-level="1"]')).toHaveAttribute('aria-pressed', 'true');

  // Level 1, patient 1: Wernicke's area
  await page.goto('toolbox/detective/?level=1&patient=1');
  await g.getByRole('button', { name: 'Cross out all 9' }).click();
  await g.getByRole('button', { name: 'Cross out all', exact: true }).click();
  await suspect(page, 'Wernicke’s area, left').click();
  await expect(suspect(page, 'Wernicke’s area, left')).toHaveAttribute('aria-pressed', 'false');
  await expect(g.locator('.count')).toHaveText('1 of 14 left');
  await g.getByRole('button', { name: 'It is this: Wernicke’s area' }).click();
  await expect(g.locator('.end h3')).toHaveText('Yes, there it is: Wernicke’s area');
  await expect(g.locator('.end')).toContainText('You needed 0 minutes.');

  await g.locator('[data-level="2"]').click();
  await expect(g.locator('.end')).toBeHidden();
  await expect(g.locator('.count')).toHaveText('24 of 24 left');
  await g.getByRole('button', { name: 'Tell me the answer' }).click();
  await expect(g.locator('.end h3')).toContainText('It was here:');
  await expect(g.locator('.who .note')).toHaveText('You have found 1 of 30 places so far.');
});

test('the detective: the brain loads and shows what is still possible', async ({ page }) => {
  await page.goto('toolbox/detective/?level=2&patient=5');
  const g = game(page);
  await g.locator('.brain').scrollIntoViewIfNeeded();
  await expect(g).toHaveAttribute('ready', '', { timeout: 20_000 });
  await expect(g.locator('.wait')).toBeHidden();
  await expect(g.locator('.hid')).toHaveText('Still possible, but not in this model: internal capsule, facial nerve, nerve at the elbow.');
  await g.getByRole('button', { name: 'Thalamus: show it in the brain' }).click();
  await expect(g.locator('.wait')).toBeHidden();
});

test('where is the lesion: patterns, pictures and lists', async ({ page }) => {
  const errors = collect(page);
  await page.goto('toolbox/where/');
  const t = tool(page);
  await expect(t.locator('.found')).toContainText('Nothing is marked yet');
  await t.getByRole('button', { name: 'Face on one side, body on the other' }).click();
  await expect(t.locator('.rule')).toContainText('signature of the brainstem');
  await expect(t.locator('.found li').first()).toContainText('Pons, one half, on the left');
  await expect(t.getByRole('checkbox', { name: 'Right arm is weak' })).toBeChecked();
  await axe(page, 'nc-lesion');

  // By hand, with mouse and keyboard
  await t.getByRole('button', { name: 'Start again' }).click();
  await t.getByRole('checkbox', { name: 'The left eye does not see the left half' }).click();
  const right = t.getByRole('checkbox', { name: 'The right eye does not see the left half' });
  await right.focus();
  await page.keyboard.press('Space');
  await expect(right).toBeChecked();
  await expect(right).toBeFocused();
  await expect(t.locator('.found li').first()).toContainText('Primary visual cortex, on the right');
  expect(new URL(page.url()).searchParams.get('signs')).toBe('dark:left:left,dark:right:left');

  // Two places at once, from a link
  await page.goto('toolbox/where/?signs=lost:faces,lost:motion,nonsense');
  await expect(t.locator('.none')).toContainText('Two would: fusiform gyrus, both sides together with Area MT, both sides.');
  await expect(t.getByRole('button', { name: 'Does not see movement' })).toHaveAttribute('aria-pressed', 'true');
  await t.getByRole('button', { name: 'Does not see movement' }).click();
  await expect(t.locator('.none')).toHaveCount(0);
  await expect(t.locator('.found li')).toHaveCount(1);
  await axe(page, 'nc-lesion');
  expect(errors).toEqual([]);
});
