import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { card, cardId, rate, start, toIntro } from './helpers';

const back = (page: Page) => page.getByRole('button', { name: /^(Back|Zurück)$/ }).tap();
async function restore(page: Page, backup: object) {
  await page.goto('/#/settings');
  await page.getByTestId('restore-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByTestId('toast')).toBeVisible();
}
const toHistory = async (page: Page) => { await page.getByTestId('to-taste').tap(); await page.getByTestId('to-history').tap(); };

test('once everything is seen, a skipped joke rated again replaces its skip, and Undo brings the skip back', async ({ page }) => {
  const { jokes } = JSON.parse(readFileSync('public/jokes.en.json', 'utf8')) as { jokes: { i: string }[] };
  const ratings = jokes.map((j, n) => ({ id: j.i, verdict: -1, at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString() }));
  await start(page);
  await restore(page, { app: 'laughprint', version: 1, settings: { lang: 'en', maxEdge: 2 }, ratings });
  await back(page);
  await expect(page.getByTestId('count')).toHaveText('0');
  const id = await cardId(page);
  await rate(page, 'right');
  await expect(page.getByTestId('count')).toHaveText('1');
  // the joke must not come straight back as "skipped" again
  await expect(card(page)).not.toHaveAttribute('data-id', id!);
  await page.getByTestId('undo').tap();
  await expect(card(page)).toHaveAttribute('data-id', id!);
  await expect(page.getByTestId('count')).toHaveText('0');
  await toHistory(page);
  await page.getByRole('radio', { name: "Didn't get it" }).tap();
  await expect(page.getByRole('button', { name: 'Show more' })).toBeVisible();
  await page.getByRole('radio', { name: 'Funny', exact: true }).tap();
  await expect(page.getByTestId('history').locator('.item')).toContainText(['Nothing here yet.']);
});

test('a backup with settings this version does not know restores the ratings and keeps the app working', async ({ page }) => {
  await start(page);
  const { jokes } = JSON.parse(readFileSync('public/jokes.en.json', 'utf8')) as { jokes: { i: string }[] };
  await restore(page, { app: 'laughprint', version: 9, settings: { lang: 'fr', maxEdge: 7, theme: 'plaid', mode: 'chaos' },
    ratings: [{ id: jokes[0].i, verdict: 1, at: '2026-01-01T00:00:00.000Z' }] });
  await expect(page.getByTestId('toast')).toContainText('Restored 1 rating');
  await page.goto('/');
  await page.reload();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('count')).toHaveText('1');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon');
});

test('a second language tap while the first is still loading is ignored: jokes and interface end in one language @android', async ({ page }) => {
  await start(page);
  await page.goto('/#/settings');
  await page.getByTestId('set-lang-de').click();
  await page.getByTestId('set-lang-en').click({ force: true });
  await expect(page.getByTestId('set-lang-en')).toBeEnabled();
  const de = (await page.getByTestId('set-lang-de').getAttribute('aria-checked')) === 'true';
  await back(page);
  await page.waitForTimeout(500);
  await expect(page.getByTestId('stage')).toContainText(de ? 'bewertet' : 'rated');
  if (de) await expect(card(page)).toHaveAttribute('data-id', /^(rw|fw|mf|ts|jad|wm|rr|tk|fb)-/);
  else await expect(card(page)).not.toHaveAttribute('data-id', /^(rw|fw|mf|ts|jad|wm|rr|tk|fb)-/);
});

test('a second finger during a drag cancels it: no tap, no verdict, the card springs back', async ({ page }) => {
  await start(page);
  const id = await cardId(page);
  await page.evaluate(async () => {
    const at = (x: number, y: number) => document.elementFromPoint(x, y) ?? document.body;
    const fire = (type: string, pointerId: number, x: number, y: number) => at(x, y).dispatchEvent(new PointerEvent(type,
      { bubbles: true, cancelable: true, pointerId, pointerType: 'touch', isPrimary: pointerId === 1, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 }));
    const wait = (t: number) => new Promise((r) => setTimeout(r, t));
    const cx = innerWidth / 2, cy = innerHeight / 2;
    fire('pointerdown', 1, cx, cy);
    for (let i = 1; i <= 5; i++) { await wait(20); fire('pointermove', 1, cx + i * 14, cy); }
    fire('pointerdown', 2, cx - 60, cy + 80);
    await wait(30);
    fire('pointerup', 2, cx - 60, cy + 80);
    fire('pointerup', 1, cx + 70, cy);
  });
  await page.waitForTimeout(400);
  await expect(card(page)).toHaveAttribute('data-id', id!);
  await expect(page.getByTestId('punchline')).toHaveCount(0);
  await expect(page.getByTestId('count')).toHaveText('0');
  const box = (await card(page).boundingBox())!, vp = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(2);
});

test('keys pressed on the intro do not rate the card underneath', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('intro')).toBeVisible();
  await page.locator('body').press('ArrowRight');
  await page.locator('body').press('ArrowDown');
  await toIntro(page);
  await page.locator('body').press('ArrowRight');
  await page.getByTestId('start-1').tap();
  await expect(page.getByTestId('count')).toHaveText('0');
  await toHistory(page);
  await expect(page.getByTestId('history')).toContainText('Nothing here yet.');
});

test('Start over names every rating it deletes, in all languages, and keeps the language for the intro', async ({ page }) => {
  await start(page);
  await rate(page, 'right');
  await page.goto('/#/settings');
  await page.getByTestId('set-lang-de').tap();
  await back(page);
  await rate(page, 'right');
  await rate(page, 'left');
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Von vorn anfangen' }).tap();
  await expect(page.getByText('Alle 3 Bewertungen löschen')).toBeVisible();
  await page.getByTestId('confirm-reset').tap();
  await page.goto('/');
  await page.reload();
  await toIntro(page);
  await expect(page.getByTestId('intro')).toContainText('Worüber lachst du?');
});
