import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

/** The exam warm-ups: mock exams and the essay trainer. */

const phone = { width: 390, height: 844 };
interface Stored {
  exams: { exam: string; sets: string; right: number; of: number; guess: number | null; essays: Record<string, number> }[];
  essays: Record<string, { marks: number }>;
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nc-practice') ?? '{"exams":[],"essays":{}}') as unknown) as Promise<Stored>;

async function axe(page: Page): Promise<void> {
  // The bar at the top may cover a part of a link while the page is scrolled
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(found.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}
async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
/** The same questions and options in the same order each time */
const seed = (page: Page) =>
  page.addInitScript(() => {
    let s = 4711;
    Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  });
async function open(page: Page, query = ''): Promise<void> {
  await seed(page);
  await page.goto(`toolbox/exam/${query}`);
  await page.locator('nc-exam[ready]').waitFor();
}
async function start(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start the exam' }).click();
  await expect(page.locator('#qt')).toBeVisible();
}
const openMap = async (page: Page) => {
  if (!(await page.locator('.map').evaluate((d: HTMLDetailsElement) => d.open))) await page.locator('.map summary').click();
};
const goTo = async (page: Page, at: number) => {
  await openMap(page);
  await page.locator(`.nums [data-at="${at}"]`).click();
};

test.describe('mock exams', () => {
  test('a half exam: answer, change, flag, write, hand in, guess, result, mark', async ({ page }) => {
    await open(page);
    await axe(page);
    await start(page);
    await expect(page.locator('.clock')).toHaveText(/^(1:00:00|59:5\d)$/);
    // Question 1 is answered with the keys, and then changed
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await expect(page.locator('.ask .opt input').nth(1)).toBeChecked();
    await page.keyboard.press('f');
    await expect(page.locator('.flag')).toHaveAttribute('aria-pressed', 'true');
    await axe(page);
    await page.locator('#qt').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.ask')).toContainText('Question 2 of 30');
    await expect(page.locator('.flag')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('.ask .opt').nth(2).click();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.locator('.ask .opt input').nth(1)).toBeChecked();
    // Nothing tells whether an answer is right before the exam is over
    await expect(page.locator('.is-right, .is-wrong')).toHaveCount(0);
    await goTo(page, 30);
    await expect(page.locator('.ask')).toContainText('Essay 1 of 2');
    await page.locator('.ask textarea').fill('A threshold unit adds up its inputs. If the sum reaches the threshold, it fires.');
    await expect(page.locator('.n-words')).toHaveText('15 words');
    await axe(page);
    await openMap(page);
    await expect(page.locator('.count')).toHaveText('29 open, 1 to come back to');
    await page.locator('.hand').click();
    await expect(page.locator('.open-ones')).toContainText('28 questions have no answer');
    await expect(page.locator('.open-ones')).toContainText('1 essay is empty');
    await axe(page);
    await page.locator('.really').click();
    await expect(page.locator('#end-h')).toBeFocused();
    await axe(page);
    await page.locator('#guess').fill('1');
    await page.getByRole('button', { name: 'Show my result' }).click();
    await expect(page.locator('.big')).toHaveText(/^\d of 30 right$/);
    await expect(page.locator('.score')).toContainText('You changed 1 answer');
    await expect(page.locator('.sqs button')).toHaveCount(30);
    await axe(page);
    await page.locator('[data-see="2"]').click();
    await expect(page.locator('#q2')).toBeFocused();
    await expect(page.locator('#q2 .is-right')).toHaveCount(1);
    await page.getByRole('radio', { name: /Marked to come back \(1\)/ }).check();
    await expect(page.locator('.rev')).toHaveCount(1);
    await axe(page);
    await page.getByRole('button', { name: 'Essays', exact: true }).click();
    const first = page.locator('.card-e').first();
    await first.locator('.look').nth(1).click();
    await expect(first.locator('mark').first()).toBeVisible();
    for (const g of await first.locator('.give').all()) await g.locator('label').last().click();
    await expect(first.locator('.sum-line')).toHaveText('10 of 10 marks');
    await first.getByRole('button', { name: 'Show a good answer' }).click();
    await expect(first.locator('.piece.lit')).toHaveCount(1);
    await axe(page);
    await page.getByRole('button', { name: 'Result', exact: true }).click();
    await expect(page.locator('.essay-line')).toContainText('10 of 10 marks, 1 not marked yet');
    const p = await stored(page);
    expect(p.exams).toHaveLength(1);
    expect(p.exams[0]).toMatchObject({ exam: 'midterm', sets: 'a', of: 30, guess: 1 });
    expect(Object.values(p.exams[0]!.essays)).toEqual([10]);
    await page.getByRole('button', { name: 'Back to the start' }).click();
    await expect(page.locator('.past tbody tr')).toHaveCount(1);
    await expect(page.locator('.sets label').first()).toContainText('Done on');
    await expect(page.locator('.sets input:checked')).toHaveValue('b');
    await expect(page.locator('.unfinished')).toBeHidden();
    await axe(page);
    // The last exam is still there after the page was closed, with the text and the marks
    await page.reload();
    await page.locator('nc-exam[ready]').waitFor();
    await page.getByRole('button', { name: 'Look at the last one again' }).click();
    await expect(page.locator('.big')).toHaveText(`${p.exams[0]!.right} of 30 right`);
    await expect(page.locator('.essay-line')).toContainText('10 of 10 marks, 1 not marked yet');
    await page.getByRole('button', { name: 'Essays', exact: true }).click();
    await expect(first.locator('.sum-line')).toHaveText('10 of 10 marks');
    await expect(first.locator('.paper-text')).toContainText('A threshold unit adds up its inputs.');
    await first.locator('.give').first().locator('label').first().click();
    const now = await stored(page);
    expect(now.exams).toHaveLength(1);
    expect(now.exams[0]!.guess).toBe(1);
    expect(Object.values(now.exams[0]!.essays)[0]).toBeLessThan(10);
  });

  test('an open exam survives a closed page, and the clock goes on from there', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-04-20T10:00:00') });
    await open(page, '?exam=final');
    await page.getByRole('radio', { name: /A whole exam/ }).check();
    await expect(page.locator('.sets label')).toHaveCount(3);
    // From here on, time passes only when the test says so
    await page.clock.pauseAt(new Date('2027-04-20T10:05:00'));
    await start(page);
    await expect(page.locator('.nums button')).toHaveCount(64);
    await page.keyboard.press('3');
    await page.clock.runFor(100_000);
    await expect(page.locator('.clock')).toHaveText('1:58:20');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.clock.runFor(60_000);
    await page.getByRole('button', { name: 'Go on' }).click();
    await expect(page.locator('.clock')).toHaveText('1:58:20');
    // The computer sleeps for an hour: this time does not count
    await page.clock.fastForward(3_600_000);
    await page.clock.runFor(1000);
    await expect(page.locator('.clock')).toHaveText(/^1:58:(19|20)$/);
    await page.reload();
    await page.locator('nc-exam[ready]').waitFor();
    await expect(page.locator('.un-text')).toContainText('Final, sets A and B. You have answered 1 of 64');
    await page.getByRole('button', { name: 'Start the exam' }).click();
    await expect(page.locator('.home .ready')).toContainText('You have an open exam');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.ask .opt input').nth(2)).toBeChecked();
    // Almost two hours later
    const later = async (total: number) => {
      await page.getByRole('button', { name: 'Pause' }).click();
      await page.getByRole('button', { name: 'Continue another time' }).click();
      await page.evaluate((t) => {
        const d = JSON.parse(localStorage.getItem('nc-exam-draft')!) as { total: number };
        localStorage.setItem('nc-exam-draft', JSON.stringify({ ...d, total: t }));
      }, total);
      await page.reload();
      await page.locator('nc-exam[ready]').waitFor();
      await page.getByRole('button', { name: 'Continue' }).click();
      // The questions come over the network: wait until the clock runs before moving it
      await expect(page.locator('.clock')).toHaveText(/\d/);
    };
    await later(111 * 60);
    await page.clock.runFor(2000);
    await expect(page.locator('.clock')).toHaveClass(/low/);
    await later(2 * 3600 - 3);
    await page.clock.runFor(8000);
    await expect(page.locator('.clock')).toHaveText(/^\+/);
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Continue another time' }).click();
    await expect(page.locator('.un-text')).toContainText('the time is over');
    await page.getByRole('button', { name: 'Throw it away' }).click();
    await expect(page.locator('.unfinished')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('nc-exam-draft'))).toBeNull();
  });

  test('an open exam and an open essay travel in the file to another device', async ({ page, browser, baseURL }) => {
    await page.goto('toolbox/essays/?essay=t-phantom');
    await page.getByRole('button', { name: 'Write without a plan' }).click();
    await page.locator('#text').fill('A first sentence.');
    await open(page);
    await start(page);
    await page.keyboard.press('4');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Continue another time' }).click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to a file' }).click()]);
    const buffer = readFileSync(await file.path());
    const other = await browser.newContext({ baseURL });
    const there = await other.newPage();
    await there.goto('toolbox/exam/');
    await there.locator('nc-exam[ready]').waitFor();
    const read = () => there.locator('input[type="file"]').setInputFiles({ name: 'neurocapybara-progress.json', mimeType: 'application/json', buffer });
    await read();
    await expect(there.locator('.data .done')).toContainText('Your open exam is here as well.');
    await expect(there.locator('.un-text')).toContainText('You have answered 1 of 32');
    await read();
    await expect(there.locator('.data .done')).toContainText('there is already one on this device');
    await there.getByRole('button', { name: 'Continue' }).click();
    await expect(there.locator('.ask .opt input').nth(3)).toBeChecked();
    await there.goto('toolbox/essays/');
    await expect(there.locator('.un-text')).toContainText('3 words so far');
    await other.close();
  });

  test('a question with a picture shows it, and shows it again in the review', async ({ page }) => {
    await open(page);
    await page.getByRole('radio', { name: /Only the questions/ }).check();
    await start(page);
    const painted = (sel: string) =>
      page.locator(sel).first().evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let blue = 0;
        for (let i = 0; i < d.length; i += 16) if (d[i + 3]! > 100 && d[i + 2]! > 170 && d[i]! < 110) blue++;
        return blue;
      });
    let at = 0;
    while (!(await page.locator('.ask canvas').count()) && ++at < 30) await page.getByRole('button', { name: 'Next', exact: true }).click();
    expect(at).toBeLessThan(30);
    await expect.poll(() => painted('.ask canvas'), { timeout: 20_000 }).toBeGreaterThan(20);
    await openMap(page);
    await page.locator('.hand').click();
    await page.locator('.really').click();
    await page.getByRole('button', { name: 'Without a guess' }).click();
    await expect(page.locator('.big')).toHaveText('0 of 30 right');
    await expect(page.getByRole('button', { name: 'Essays', exact: true })).toBeHidden();
    await page.locator(`[data-see="${at + 1}"]`).click();
    await expect.poll(() => painted(`#q${at + 1} canvas`), { timeout: 20_000 }).toBeGreaterThan(20);
  });

  test('an exam date gives a countdown, and everything can be deleted', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-04-20T10:00:00') });
    await open(page);
    await expect(page.locator('.lessons-list li')).toHaveCount(22);
    await page.locator('#date').fill('2027-05-03');
    await expect(page.locator('.days')).toHaveText(/^13 days to go\./);
    await page.getByRole('radio', { name: /^Final/ }).check();
    await expect(page.locator('#date')).toHaveValue('');
    await expect(page.locator('#list-h')).toHaveText('What the final is about');
    await page.reload();
    await page.locator('nc-exam[ready]').waitFor();
    await expect(page.locator('#date')).toHaveValue('2027-05-03');
    await start(page);
    await page.keyboard.press('1');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Continue another time' }).click();
    await page.getByRole('button', { name: 'Delete my progress' }).click();
    await page.getByRole('button', { name: 'Really delete everything?' }).click();
    await expect(page.locator('#date')).toHaveValue('');
    await expect(page.locator('.unfinished')).toBeHidden();
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /practice|draft/.test(k)))).toEqual([]);
  });

  test('fits a phone', async ({ page }) => {
    await page.setViewportSize(phone);
    await open(page);
    await noSideScroll(page);
    await start(page);
    await noSideScroll(page);
    await expect(page.locator('.map')).not.toHaveAttribute('open');
    await expect(page.locator('#qt')).toBeInViewport();
    await goTo(page, 31);
    await expect(page.locator('.ask textarea')).toBeVisible();
    await noSideScroll(page);
    await openMap(page);
    await page.locator('.hand').click();
    await page.locator('.really').click();
    await page.getByRole('button', { name: 'Show my result' }).click();
    await noSideScroll(page);
    await page.getByRole('button', { name: 'Every question' }).click();
    await noSideScroll(page);
    await page.getByRole('button', { name: 'Essays', exact: true }).click();
    await noSideScroll(page);
    await page.getByRole('button', { name: 'Back to the start' }).click();
    await noSideScroll(page);
  });
});

test.describe('essay trainer', () => {
  const pick = async (page: Page, text: string) => page.locator('[data-idea]', { hasText: text }).click();
  test('plan, write, mark, compare', async ({ page }) => {
    await seed(page);
    await page.goto('toolbox/essays/');
    await page.locator('nc-essay[ready]').waitFor();
    await axe(page);
    await page.getByRole('button', { name: /An alarm that ends itself/ }).click();
    await expect(page.locator('#et')).toBeFocused();
    await expect(page.locator('.check')).toBeDisabled();
    await pick(page, 'Pituitary gland: ACTH');
    await pick(page, 'A zebra has no exams');
    await pick(page, 'Hypothalamus: CRH');
    await axe(page);
    await page.getByRole('button', { name: 'Check my plan' }).click();
    await expect(page.locator('.fb')).toContainText('2 of 6 ideas are in your plan');
    await expect(page.locator('.fb')).toContainText('4 ideas are missing. 1 does not help here.');
    await expect(page.locator('.fb')).toContainText('Your order is different from ours');
    await axe(page);
    await page.getByRole('button', { name: 'Now write' }).click();
    await page.locator('#text').fill('The hypothalamus releases CRH. The pituitary gland answers with ACTH, and then the adrenal glands make cortisol.');
    await axe(page);
    // A look at another essay deletes nothing, and neither does a closed page
    await page.getByRole('button', { name: 'Back to the list' }).click();
    await page.locator('[data-essay="t-phantom"]').click();
    await page.getByRole('button', { name: 'Write without a plan' }).click();
    await page.locator('#text').fill('A first sentence.');
    await page.getByRole('button', { name: 'Back to the list' }).click();
    await expect(page.locator('.un-text')).toContainText('3 words so far');
    await expect(page.getByRole('button', { name: /An alarm that ends itself/ })).toContainText('Open: 17 words so far');
    await page.getByRole('button', { name: 'Throw it away' }).click();
    await page.reload();
    await page.locator('nc-essay[ready]').waitFor();
    await expect(page.locator('.un-text')).toContainText('“An alarm that ends itself”, 17 words so far.');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('#text')).toHaveValue(/^The hypothalamus/);
    await page.getByRole('button', { name: 'I am finished' }).click();
    const chain = page.locator('.points li').nth(2);
    await expect(chain.locator('.found')).toHaveText('4 words to look at');
    await chain.locator('.look').click();
    await expect(page.locator('mark')).toHaveText(['CRH', 'pituitary', 'ACTH', 'cortisol']);
    await chain.locator('label').last().click();
    await expect(page.locator('.sum-line')).toContainText('3 of 10 marks, 5 points are still open');
    await page.getByRole('button', { name: 'Show a good answer' }).click();
    await expect(page.locator('.piece.lit')).toContainText('The slow alarm begins in the hypothalamus');
    await axe(page);
    expect((await stored(page)).essays['t-thermostat']).toMatchObject({ marks: 3 });
    await page.getByRole('button', { name: 'Choose another essay' }).click();
    await expect(page.getByRole('button', { name: /An alarm that ends itself/ })).toContainText('Your last marks: 3 of 10');
    await expect(page.locator('.unfinished')).toBeHidden();
  });

  test('every essay opens from its address and can be marked without a text, on a phone', async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto('toolbox/essays/');
    await page.locator('nc-essay[ready]').waitFor();
    await noSideScroll(page);
    const ids = await page.locator('[data-essay]').evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.essay!));
    expect(ids).toHaveLength(9);
    for (const id of ids) {
      await page.goto(`toolbox/essays/?essay=${id}`);
      await page.getByRole('button', { name: 'Write without a plan' }).click();
      await noSideScroll(page);
      await page.getByRole('button', { name: 'I am finished' }).click();
      await expect(page.locator('.paper-text.none')).toContainText('Nothing is written here');
      await page.getByRole('button', { name: 'Show a good answer' }).click();
      await noSideScroll(page);
    }
  });
});
