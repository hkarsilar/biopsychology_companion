import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

/** The practice tools: flashcards and quizzes. */

const phone = { width: 390, height: 844 };
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nc-practice') ?? 'null') as { cards: Record<string, { box: number }>; quiz: Record<string, { ok: boolean }>; tally: { sure: number[]; unsure: number[] } } | null);

async function axe(page: Page): Promise<void> {
  // The bar at the top may cover a part of a link while the page is scrolled
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
async function openQuiz(page: Page, query: string, kind?: string, size = 5): Promise<void> {
  await page.goto(`toolbox/quiz/${query}`);
  await page.locator('nc-quiz[ready]').waitFor();
  if (kind) for (const k of ['choose', 'number', 'picture', 'words']) await page.locator(`.o-kind[value="${k}"]`).setChecked(k === kind);
  await page.locator(`input[name="size"][value="${size}"]`).check();
}

async function start(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#qt')).toBeVisible();
}

test.describe('flashcards', () => {
  test('a card is turned, marked, undone and remembered', async ({ page }) => {
    await page.goto('toolbox/flashcards/?lesson=2.3');
    await page.locator('nc-flashcards[ready]').waitFor();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.yes')).toBeHidden();
    await page.locator('.card').press('Space');
    await expect(page.locator('.yes')).toBeVisible();
    await page.keyboard.press('2');
    let now = await stored(page);
    expect(Object.values(now!.cards).map((c) => c.box)).toEqual([2]);
    await page.keyboard.press('u');
    now = await stored(page);
    expect(Object.keys(now!.cards)).toEqual([]);
    await page.keyboard.press('Space');
    await page.keyboard.press('1');
    now = await stored(page);
    expect(Object.values(now!.cards).map((c) => c.box)).toEqual([1]);
    await page.reload();
    await expect(page.locator('.ready')).toContainText('1 card to repeat today');
  });

  test('a whole round ends with a summary, and all views pass axe', async ({ page }) => {
    await page.goto('toolbox/flashcards/?lesson=4.7');
    await page.locator('nc-flashcards[ready]').waitFor();
    await page.getByRole('radio', { name: '5', exact: true }).check();
    await page.getByRole('button', { name: 'Start' }).click();
    await axe(page);
    for (let i = 0; i < 5; i++) {
      await page.getByRole('button', { name: 'Show the answer' }).click();
      if (i === 0) await axe(page);
      await page.getByRole('button', { name: 'I knew it' }).click();
    }
    await expect(page.locator('#end-h')).toBeVisible();
    await expect(page.locator('.sum')).toContainText('5 cards this time. You knew all of them');
    await axe(page);
    await page.getByRole('button', { name: 'Back to the boxes' }).click();
    await expect(page.locator('.home-shelf')).toContainText('5');
    await axe(page);
  });

  test('progress goes to a file and back', async ({ page }) => {
    await page.goto('toolbox/flashcards/?lesson=2.3');
    await page.locator('nc-flashcards[ready]').waitFor();
    await page.getByRole('button', { name: 'Start' }).click();
    await page.getByRole('button', { name: 'Show the answer' }).click();
    await page.getByRole('button', { name: 'I knew it' }).click();
    await page.getByRole('button', { name: 'Stop for now' }).click();
    await page.getByRole('button', { name: 'Back to the boxes' }).click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to a file' }).click()]);
    const path = await file.path();
    const saved = JSON.parse(readFileSync(path, 'utf8')) as { cards: object };
    expect(Object.keys(saved.cards).length).toBe(1);
    await page.getByRole('button', { name: 'Delete my progress' }).click();
    await page.getByRole('button', { name: 'Really delete everything?' }).click();
    expect(await stored(page)).toBeNull();
    await page.locator('input[type="file"]').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
    await expect(page.locator('.data .done')).toContainText('not a progress file');
    await page.locator('input[type="file"]').setInputFiles({ name: 'neurocapybara-progress.json', mimeType: 'application/json', buffer: readFileSync(path) });
    await expect(page.locator('.data .done')).toContainText('Read 1 cards');
    expect(Object.keys((await stored(page))!.cards).length).toBe(1);
  });

  test('fits a phone', async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto('toolbox/flashcards/?lesson=6.8');
    await page.locator('nc-flashcards[ready]').waitFor();
    await noSideScroll(page);
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('button', { name: 'Show the answer' })).toBeInViewport();
    await noSideScroll(page);
  });
});

test.describe('quizzes', () => {
  test('choices: one answer, feedback, and the round is remembered', async ({ page }) => {
    await openQuiz(page, '?lesson=2.3', 'choose');
    await start(page);
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('.sure')).toBeDisabled();
      const steps = page.locator('[data-step]');
      if (await steps.count()) for (const s of await steps.all()) await s.click();
      else await page.locator('.ask .opt').first().click();
      if (i === 0) await axe(page);
      await page.getByRole('button', { name: i % 2 ? 'I am not sure' : 'I am sure' }).click();
      await expect(page.locator('.fb')).toBeVisible();
      await expect(page.locator('.fb')).toBeFocused();
      if (i === 0) await axe(page);
      await page.getByRole('button', { name: i < 4 ? 'Next question' : 'See your round' }).click();
    }
    await expect(page.locator('.score')).toContainText('of 5 right');
    await axe(page);
    const now = (await stored(page))!;
    expect(Object.keys(now.quiz).length).toBe(5);
    expect(now.tally.sure[1]).toBe(3);
    expect(now.tally.unsure[1]).toBe(2);
    const right = Object.values(now.quiz).filter((q) => q.ok).length;
    await expect(page.locator('.score')).toHaveText(`${right} of 5 right`);
    await page.getByRole('button', { name: 'Back to the start' }).click();
    await expect(page.locator('.chap').nth(1)).toContainText(`${right} of`);
    await axe(page);
  });

  test('works with the keyboard alone', async ({ page }) => {
    await openQuiz(page, '?lesson=8.2', 'choose');
    await page.getByRole('button', { name: 'Start' }).press('Enter');
    await expect(page.locator('#qt')).toBeFocused();
    for (let i = 0; i < 5; i++) {
      const steps = await page.locator('[data-step]').count();
      for (let k = 1; k <= (steps || 1); k++) await page.keyboard.press(String(k));
      await page.keyboard.press(i % 2 ? 'n' : 's');
      await expect(page.locator('.fb')).toBeVisible();
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('#end-h')).toBeFocused();
  });

  test('calculations accept the right number, also with a decimal comma', async ({ page }) => {
    await openQuiz(page, '?lesson=9.5', 'number');
    await start(page);
    const d = Number(/effect size of (\d+(?:\.\d+)?)/.exec((await page.locator('.qt').textContent())!)![1]);
    await page.locator('.type input').fill(`${(16 / d ** 2).toFixed(1).replace('.', ',')}`);
    await page.getByRole('button', { name: 'I am sure' }).click();
    await expect(page.locator('.fb h3')).toContainText('Right');
  });

  test('pictures: point at the brain, or choose from descriptions', async ({ page }) => {
    // The same dice every time: once in a while a round has no question of one kind
    await page.addInitScript(() => {
      let s = 7;
      Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    });
    await openQuiz(page, '?lesson=4.6', 'picture', 20);
    await start(page);
    const seen = { point: false, words: false, name: false };
    for (let i = 0; i < 16 && !(seen.point && seen.words && seen.name); i++) {
      const before = JSON.stringify(seen);
      const point = page.locator('.pic.point canvas');
      if (await point.count()) {
        if (!seen.point) {
          await expect(async () => {
            const box = (await point.boundingBox())!;
            await point.click({ position: { x: box.width * 0.5, y: box.height * 0.45 } });
            await expect(page.locator('.sure')).toBeEnabled({ timeout: 300 });
          }).toPass();
          seen.point = true;
        } else {
          await page.getByRole('button', { name: 'Choose from descriptions' }).click();
          await page.locator('.ask .opt').first().click();
          seen.words = true;
        }
      } else {
        await expect(page.locator('.pic canvas')).toHaveAttribute('aria-label', /one part in blue/);
        await page.locator('.ask .opt').first().click();
        seen.name = true;
      }
      // The questions come in any order, so check each kind only once: axe is the slow part
      if (JSON.stringify(seen) !== before) await axe(page);
      await page.locator('.unsure').click();
      await expect(page.locator('.fb')).toBeVisible();
      await page.locator('.next').click();
    }
    expect(seen).toEqual({ point: true, words: true, name: true });
  });

  test('own words: a good answer to compare with, help for chapter 9', async ({ page }) => {
    await openQuiz(page, '?chapter=9', 'words');
    await start(page);
    await expect(page.locator('.help')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compare with a good answer' })).toBeDisabled();
    await page.locator('textarea').fill('My answer is not long, but it is mine.');
    await page.getByRole('button', { name: 'Compare with a good answer' }).click();
    await axe(page);
    for (const box of await page.locator('.checks input').all()) await box.check();
    await page.getByRole('button', { name: 'This is what I had' }).click();
    await expect(page.locator('.fb')).toContainText('All of it.');
    const now = (await stored(page))!;
    expect(Object.values(now.quiz).map((q) => q.ok)).toEqual([true]);
    expect(JSON.stringify(now)).not.toContain('it is mine');
    // The help is only for this chapter
    await openQuiz(page, '?chapter=2', 'words');
    await start(page);
    await expect(page.locator('.help')).toBeHidden();
  });

  test('the address chooses lessons, and lessons link to their practice', async ({ page }) => {
    await page.goto('chapters/neuron/action-potential/');
    await page.getByRole('link', { name: 'Quiz for 2.3' }).click();
    await page.locator('nc-quiz[ready]').waitFor();
    await expect(page.locator('.lessons input:checked')).toHaveCount(1);
    await page.goto('toolbox/quiz/?objective=5');
    await page.locator('nc-quiz[ready]').waitFor();
    const n = await page.locator('.lessons input:checked').count();
    expect(n).toBeGreaterThan(3);
    expect(n).toBeLessThan(20);
  });

  test('fits a phone in both themes', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('nc-settings', JSON.stringify({ theme: 'light' })));
    await page.setViewportSize(phone);
    await openQuiz(page, '?chapter=6', 'choose', 20);
    await noSideScroll(page);
    await axe(page);
    await start(page);
    for (let i = 0; i < 20; i++) {
      const steps = page.locator('[data-step]');
      if (await steps.count()) for (const s of await steps.all()) await s.click();
      else await page.locator('.ask .opt').last().click();
      await page.locator('.sure').click();
      await noSideScroll(page);
      await expect(page.locator('.next')).toBeInViewport();
      if (i < 2) await axe(page);
      await page.locator('.next').click();
    }
    await noSideScroll(page);
    await axe(page);
  });
});
