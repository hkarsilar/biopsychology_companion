import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

/** The study plan and the memory experiment in the study guide. */

const phone = { width: 390, height: 844 };

async function axe(page: Page): Promise<void> {
  // The bar at the top may cover a part of a link while the page is scrolled
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test.describe('study plan', () => {
  /** Monday 12 April 2027, in the morning */
  async function open(page: Page, query = ''): Promise<void> {
    await page.clock.install({ time: new Date('2027-04-12T09:00:00') });
    await page.goto(`toolbox/plan/${query}`);
    await page.locator('nc-planner[ready]').waitFor();
  }
  const later = async (page: Page, day: string) => {
    await page.clock.setSystemTime(new Date(`${day}T09:00:00`));
    await page.reload();
    await page.locator('nc-planner[ready]').waitFor();
  };

  test('makes a list for today, ticks things off, and moves when days are missed', async ({ page }) => {
    await open(page);
    await expect(page.locator('.today')).toBeHidden();
    await axe(page);
    await page.locator('#date').fill('2027-05-10');
    await expect(page.locator('.lead')).toHaveText('28 days to go.');
    await expect(page.locator('.todo li')).toHaveCount(3);
    await expect(page.locator('.todo')).toContainText('Read 1.1');
    await expect(page.locator('.chart svg')).toHaveAttribute('aria-label', /22 lessons\. 0 are read/);
    await axe(page);
    const box = page.getByRole('checkbox', { name: /Done: Read 1\.1/ });
    await box.check();
    await expect(box).toBeFocused();
    await expect(page.locator('.todo li.done')).toHaveCount(1);
    await expect(page.locator('.todo li')).toHaveCount(3);
    await axe(page);
    // Ten days later: the first repeat is due, and nothing is lost
    await later(page, '2027-04-22');
    await expect(page.locator('.lead')).toHaveText('18 days to go.');
    await expect(page.locator('.todo')).toContainText('Repeat 1.1');
    await expect(page.locator('.todo')).toContainText('Read 1.2');
    // Saturday is not a study day
    await later(page, '2027-04-24');
    await expect(page.locator('.lead')).toHaveText('Today is a free day. You go on on Monday 26 April.');
    await page.getByRole('checkbox', { name: 'Sat' }).check();
    await expect(page.locator('.todo li').first()).toBeVisible();
    await later(page, '2027-05-10');
    await expect(page.locator('.lead')).toContainText('The exam is today.');
    await later(page, '2027-05-12');
    await expect(page.locator('.lead')).toContainText('This exam is over.');
  });

  test('knows what was read before, says when the time is too short, and shares the date with the mock exams', async ({ page }) => {
    await open(page, '?exam=final');
    await expect(page.getByRole('radio', { name: /Final/ })).toBeChecked();
    await page.locator('#date').fill('2027-04-26');
    await expect(page.locator('.short')).toContainText('do not fit in');
    await axe(page);
    await page.locator('.known > summary').click();
    for (const c of ['Methods', 'Vision', 'Touch', 'Emotion', 'Depression']) await page.locator('.known .chap', { hasText: c }).locator('input').check();
    await expect(page.locator('.known .chap', { hasText: 'Vision' })).toContainText('9 of 9 read');
    await expect(page.locator('.short')).toBeHidden();
    // One lesson takes longer than half an hour
    await expect(page.locator('.long')).toBeHidden();
    await page.getByRole('radio', { name: '30 min' }).check();
    await expect(page.locator('.long')).toContainText('more than your 30 minutes');
    await expect(page.locator('.chart svg')).toHaveAttribute('aria-label', /31 are read/);
    await axe(page);
    await page.locator('.known .chap', { hasText: 'Touch' }).locator('input').uncheck();
    await expect(page.locator('.known .chap', { hasText: 'Touch' })).toContainText('0 of 7 read');
    await page.goto('toolbox/exam/?exam=final');
    await expect(page.locator('#date')).toHaveValue('2027-04-26');
    await expect(page.getByRole('link', { name: /Make a study plan/ })).toHaveAttribute('href', /plan\/\?exam=final$/);
  });

  test('a quiz about a lesson ticks its repeat', async ({ page }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem('nc-practice')) return;
      const day = Math.floor(Date.UTC(2027, 3, 12) / 86_400_000);
      const q = Object.fromEntries(['a', 'b', 'c'].map((x) => [`1.1-${x}`, { right: 1, wrong: 0, ok: true, last: day }]));
      localStorage.setItem('nc-practice', JSON.stringify({ v: 1, cards: {}, quiz: q, tally: {}, dates: { midterm: '2027-05-10' }, plan: { exam: 'midterm', days: [1, 2, 3, 4, 5], minutes: 60, read: { '1.1': day - 7 }, reps: {} } }));
    });
    await open(page);
    await expect(page.getByRole('checkbox', { name: /Done: Repeat 1\.1/ })).toBeChecked();
    await expect(page.locator('.todo a', { hasText: 'Repeat 1.1' })).toHaveAttribute('href', /quiz\/\?lesson=1\.1$/);
  });

  test('all days can be shown and saved for a calendar', async ({ page }) => {
    await open(page);
    await page.locator('#date').fill('2027-05-10');
    await expect(page.locator('.next li')).toHaveCount(7);
    await page.getByRole('button', { name: /Show all 19 days/ }).click();
    await expect(page.locator('.next li')).toHaveCount(19);
    await expect(page.locator('.next')).toContainText('Mock exam');
    await axe(page);
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Put it into my calendar' }).click()]);
    expect(file.suggestedFilename()).toBe('biopsychology-midterm.ics');
    const text = readFileSync(await file.path(), 'utf8');
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(21);
    expect(text).toContain('DTSTART;VALUE=DATE:20270510\r\n');
    await page.getByRole('button', { name: 'Delete my progress' }).click();
    await page.getByRole('button', { name: 'Really delete everything?' }).click();
    await expect(page.locator('.today')).toBeHidden();
  });

  test('fits a phone', async ({ page }) => {
    await page.setViewportSize(phone);
    await open(page);
    await page.locator('#date').fill('2027-05-10');
    await noSideScroll(page);
    await page.locator('.known > summary').click();
    await page.locator('.more').click();
    await noSideScroll(page);
  });
});

test.describe('memory experiment', () => {
  const learn = async (page: Page) => {
    await page.getByRole('radio', { name: 'I press a button' }).check();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('nc-recall .n')).toHaveText('1 of 48');
  };

  test('learn, guess, come back a day later, and see both halves', async ({ page }) => {
    await page.goto('toolbox/study-guide/');
    await page.locator('nc-recall[ready]').waitFor();
    await learn(page);
    const meaning = new Map<string, string>();
    const on = page.locator('nc-recall .on');
    let asked = 0;
    for (let i = 0; i < 48; i++) {
      const word = (await page.locator('nc-recall .w').textContent())!;
      if ((await page.locator('nc-recall .m').textContent()) === '?') {
        asked++;
        if (asked === 1) await axe(page);
        await expect(on).toHaveText('Show the meaning');
        await on.click();
      }
      meaning.set(word, (await page.locator('nc-recall .m').textContent())!);
      await on.click();
    }
    expect(asked).toBe(16);
    expect(meaning.size).toBe(16);
    await axe(page);
    await page.getByRole('button', { name: 'The words that I read again' }).click();
    await expect(page.locator('nc-recall')).toContainText('Now forget about it until tomorrow');
    await page.evaluate(() => {
      const t = JSON.parse(localStorage.getItem('nc-memory-test')!) as { learned: number };
      t.learned -= 24 * 3_600_000;
      localStorage.setItem('nc-memory-test', JSON.stringify(t));
    });
    await page.reload();
    await expect(page.locator('nc-recall')).toContainText('You learned the 16 words 24 hours ago.');
    await page.getByRole('button', { name: 'Take the test' }).click();
    await axe(page);
    for (let i = 0; i < 16; i++) {
      const word = (await page.locator('nc-recall .w').textContent())!;
      // One is spelled in another language, one is left out
      await page.locator('nc-recall .answer input').fill(i === 0 ? 'xyzzy' : i === 1 ? '' : ` A ${meaning.get(word)!.toUpperCase()}`);
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('nc-recall li.ok')).toHaveCount(14);
    await expect(page.locator('nc-recall .says')).toContainText(/same|helped you more/);
    await axe(page);
    await page.getByRole('button', { name: 'My answer was right' }).click();
    await expect(page.locator('nc-recall li.ok')).toHaveCount(15);
    await page.reload();
    await expect(page.locator('nc-recall li.ok')).toHaveCount(15);
    await page.getByRole('button', { name: 'Do it again with other words' }).click();
    await learn(page);
    expect(meaning.has((await page.locator('nc-recall .w').textContent())!)).toBe(false);
    // Stopping in the middle keeps the last result
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.locator('nc-recall li.ok')).toHaveCount(15);
  });

  test('with the timer, both ways take the same time', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-04-12T09:00:00') });
    await page.goto('toolbox/study-guide/');
    await page.locator('nc-recall[ready]').waitFor();
    await page.clock.pauseAt(new Date('2027-04-12T09:01:00'));
    await page.getByRole('button', { name: 'Start' }).click();
    const n = page.locator('nc-recall .n');
    await expect(n).toHaveText('1 of 48');
    await page.clock.runFor(4000);
    await expect(n).toHaveText('2 of 48');
    await page.clock.runFor(15 * 4000);
    await expect(n).toHaveText('17 of 48');
    for (let i = 17; i < 21; i++) {
      await expect(n).toHaveText(`${i} of 48`);
      await page.clock.runFor(5000);
    }
    await page.clock.runFor(28 * 5000);
    await expect(page.locator('nc-recall')).toContainText('One question before you go');
  });

  test('the study guide fits a phone', async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto('toolbox/study-guide/');
    await page.locator('nc-recall[ready]').waitFor();
    await noSideScroll(page);
    await learn(page);
    await noSideScroll(page);
  });
});
