import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Library, type Item, type Text } from '../../src/search/model';

const dist = join(process.cwd(), 'dist');
const names = (): Item[] => JSON.parse(readFileSync(join(dist, 'search/names.json'), 'utf8')) as Item[];
const texts = (): Text[] => JSON.parse(readFileSync(join(dist, 'search/texts.json'), 'utf8')) as Text[];

const watch = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const axe = async (page: Page, part: string) => {
  const r = await new AxeBuilder({ page }).include(part).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
};

test.describe('what can be found', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'The lists are the same on every screen'));

  test('search: every address in the list exists, with its place on the page', () => {
    const pages = new Map<string, string>();
    const wrong: string[] = [];
    for (const i of names()) {
      const [path, hash] = i.href.split('#');
      const file = join(dist, path, 'index.html');
      if (!existsSync(file)) {
        wrong.push(i.href);
        continue;
      }
      if (!pages.has(path)) pages.set(path, readFileSync(file, 'utf8'));
      for (const h of [hash, ...(i.parts ?? []).map((p) => p[1])]) if (h && !pages.get(path)!.includes(`id="${h}"`)) wrong.push(`${path}#${h}`);
    }
    expect(wrong).toEqual([]);
    expect(pages.size).toBeGreaterThan(280);
  });

  test('search: the lists stay small enough for a phone', () => {
    expect(readFileSync(join(dist, 'search/names.json')).length).toBeLessThan(400_000);
    expect(readFileSync(join(dist, 'search/texts.json')).length).toBeLessThan(1_100_000);
  });

  test('search: what students type leads to the right page', () => {
    const library = new Library(names());
    library.addTexts(texts());
    /** What is typed, and what should be among the first three */
    const wanted: [string, string][] = [
      ['amygdala', 'atlas/amygdala/'],
      ['action potential', 'chapters/neuron/action-potential/'],
      ['2.3', 'chapters/neuron/action-potential/'],
      ['hipocampus', 'atlas/hippocampus/'],
      ['lateral inhibition', 'chapters/vision/lateral-inhibition/'],
      ['why cant i tickle myself', 'chapters/touch/somatosenses/#q-why-can-i-not-tickle-myself'],
      ['prozac', 'chapters/neuron/drugs/#tx-cards-serotonin-front'],
      ['dopamine', 'atlas/substantia-nigra/'],
      ['blind spot', 'lab/blind-spot/'],
      ['colour blind', 'chapters/vision/colour/'],
      ['color blindness', 'chapters/vision/colour/'],
      ['H.M.', 'cases/hm/'],
      ['patient HM', 'cases/hm/'],
      ['phineas gage', 'cases/phineas-gage/'],
      ['eeg vs fmri', 'toolbox/method/'],
      ['mock exam', 'toolbox/exam/'],
      ['summary chapter 4', 'toolbox/sheets/anatomy/'],
      ['how do neurons communicate', 'chapters/neuron/synapse/'],
      ['left brain right brain', 'chapters/anatomy/split-brain/'],
      ['rule 30', 'chapters/foundations/cellular-automata/'],
      ['privacy', 'privacy/'],
      ['broca', 'atlas/broca/'],
      ['phantom limb', 'cases/phantom-limb/'],
      ['depresion', 'chapters/depression/'],
      ['class 11', 'course/class-11/'],
      ['what should i read before class 7', 'course/class-7/'],
    ];
    const wrong = wanted.flatMap(([q, href]) => {
      const first = library.find(q).hits.slice(0, 4).map((h) => h.item.href);
      return first.includes(href) ? [] : [`${q}: ${first.join(', ')}`];
    });
    expect(wrong).toEqual([]);
  });
});

test('search: a window over the lesson, with the keyboard only', async ({ page }) => {
  const errors = watch(page);
  await page.goto('chapters/neuron/action-potential/');
  const win = page.getByRole('dialog', { name: 'Search this site' });
  await expect(win).toBeHidden();
  await page.keyboard.press('Control+k');
  const box = win.getByRole('searchbox');
  await expect(box).toBeFocused();
  await expect(win.locator('nc-search')).toHaveAttribute('full', '');
  await axe(page, 'dialog');
  await page.keyboard.type('refractory');
  await expect(win.getByRole('status')).toContainText('results');
  await expect(win.locator('.s-hits > li').first()).toContainText('efractory');
  await axe(page, 'dialog');
  await page.keyboard.press('ArrowDown');
  await expect(win.locator('.s-t').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(win.locator('.s-t').nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(box).toBeFocused();
  await page.keyboard.press('Escape');
  // A search box empties itself first, the second time the window closes
  if (await win.isVisible()) await page.keyboard.press('Escape');
  await expect(win).toBeHidden();
  expect(errors).toEqual([]);
});

test('search: a question opens its answer in the lesson, also on the same page', async ({ page }) => {
  await page.goto('chapters/neuron/action-potential/');
  await page.getByRole('link', { name: 'Search', exact: true }).click();
  const win = page.getByRole('dialog', { name: 'Search this site' });
  await win.getByRole('searchbox').fill('why use a squid');
  const hit = win.getByRole('link', { name: 'Why did Hodgkin and Huxley use a squid?' });
  await expect(win.locator('.s-hits > li').first()).toContainText('escape jet');
  await hit.click();
  await expect(win).toBeHidden();
  const faq = page.locator('details.faq', { hasText: 'Why did Hodgkin and Huxley use a squid?' });
  await expect(faq).toHaveAttribute('open', '');
  await expect(faq).toBeInViewport();
});

test('search: the page keeps the question in its address, and shows one kind only', async ({ page }) => {
  const errors = watch(page);
  await page.goto('search/?q=stroke');
  const s = page.locator('nc-search');
  await expect(s).toHaveAttribute('full', '');
  await expect(s.locator('.s-hits > li').first()).toContainText('Sudden loss of brain function');
  await axe(page, 'main');
  await s.getByRole('button', { name: /^Labs/ }).click();
  for (const k of await s.locator('.s-k').allTextContents()) expect(k).toContain('Lab');
  await s.getByRole('button', { name: /^All/ }).click();
  await s.getByRole('button', { name: 'Show more' }).click();
  expect(await s.locator('.s-hits > li').count()).toBeGreaterThan(12);
  await s.getByRole('searchbox').fill('hipocampus');
  await expect(s.getByRole('status')).toContainText('No page has “hipocampus”.');
  await expect(page).toHaveURL(/q=hipocampus/);
  await s.getByRole('searchbox').fill('xyzzyq');
  await expect(s.getByRole('status')).toContainText('Nothing found');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('search: shows where to find help when somebody may need it', async ({ page }) => {
  await page.goto('search/?q=I+want+to+die');
  await expect(page.locator('nc-search').getByRole('link', { name: '0800-0113' })).toBeVisible();
  await page.goto('search/?q=neurons+die');
  await expect(page.locator('nc-search')).toHaveAttribute('full', '');
  await expect(page.locator('nc-search').getByRole('link', { name: '0800-0113' })).toBeHidden();
});

test('search: says so when the lists cannot be loaded, and tries again', async ({ page }) => {
  await page.route('**/search/*.json', (r) => r.abort());
  await page.goto('search/?q=axon');
  const s = page.locator('nc-search');
  await expect(s.getByRole('status')).toContainText('could not be loaded');
  await page.unroute('**/search/*.json');
  await s.getByRole('button', { name: 'Try again' }).click();
  await expect(s.locator('.s-hits > li').first()).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('search: the button leads to the search page, which shows other ways', async ({ page }) => {
    await page.goto('course/');
    await page.getByRole('link', { name: 'Search', exact: true }).click();
    await expect(page).toHaveURL(/\/search\/$/);
    await expect(page.locator('main noscript').getByRole('link', { name: 'glossary' })).toBeVisible();
  });
});

test('practise your assignments: six assignments, each linked to practice that exists', async ({ page }) => {
  const errors = watch(page);
  await page.goto('toolbox/assignments/');
  await expect(page.locator('.list > li')).toHaveCount(6);
  await axe(page, 'main');
  const links = await page.locator('.practice a, .read a').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!));
  expect(links.length).toBeGreaterThan(25);
  for (const href of new Set(links)) {
    const r = await page.request.get(href);
    expect(r.status(), href).toBe(200);
  }
  // From the course hub, each assignment leads to its own place on the page
  await page.goto('course/');
  await page.getByRole('link', { name: 'practise this' }).first().click();
  await expect(page).toHaveURL(/toolbox\/assignments\/#cellular-automaton$/);
  await expect(page.locator('#cellular-automaton')).toBeInViewport();
  expect(errors).toEqual([]);
});
