import { expect, test, type Page } from '@playwright/test';
import { card, cardId, rate, start, swipe, tapCard, toIntro } from './helpers';

const toSettings = async (page: Page) => { await page.getByTestId('to-settings').tap(); await expect(page.getByTestId('theme')).toBeVisible(); };
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true }).tap();

test('a short drag springs back without a verdict @android', async ({ page }) => {
  await start(page);
  const id = await cardId(page);
  await swipe(page, 40, 0, { ms: 400 });
  await swipe(page, 0, 30, { ms: 400 });
  await expect(card(page)).toHaveAttribute('data-id', id!);
  await expect(page.getByTestId('count')).toHaveText('0');
});

test('fast swipes in a row each count, none is lost', async ({ page }) => {
  await start(page);
  // the next swipe as soon as the next card is on top, while the last verdict may still be saving
  for (let i = 0; i < 6; i++) {
    const id = await cardId(page);
    await page.keyboard.press('ArrowDown');
    await expect(card(page)).not.toHaveAttribute('data-id', id!, { timeout: 2000 });
  }
  await page.getByTestId('to-taste').tap();
  await page.getByTestId('to-history').tap();
  await page.getByRole('radio', { name: "Didn't get it" }).tap();
  await expect(page.getByTestId('history').locator('.item')).toHaveCount(6);
});

test('Undo goes away after a few seconds and a new swipe', async ({ page }) => {
  await start(page);
  await rate(page, 'right');
  await expect(page.getByTestId('undo')).toBeVisible();
  await expect(page.getByTestId('undo')).toBeHidden({ timeout: 6000 });
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('All ratings: a changed verdict moves between the filters and counts on the Swipe screen', async ({ page }) => {
  await start(page);
  await rate(page, 'left');
  await rate(page, 'right');
  await expect(page.getByTestId('count')).toHaveText('2');
  await page.getByTestId('to-taste').tap();
  await page.getByTestId('to-history').tap();
  await page.getByRole('radio', { name: 'Not funny' }).tap();
  const items = page.getByTestId('history').locator('.item');
  await expect(items).toHaveCount(1);
  await items.first().getByRole('button', { name: 'Funny', exact: true }).tap();
  await expect(items.first()).toContainText('Nothing here yet.');
  await page.getByRole('radio', { name: 'Funny', exact: true }).tap();
  await expect(items).toHaveCount(2);
  // a verdict changed to skip no longer counts as a rating with signal
  await items.first().getByRole('button', { name: "Didn't get it" }).tap();
  await back(page); await back(page);
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('a laugh-out-loud joke shows up in the favourites on Your taste', async ({ page }) => {
  await start(page);
  await rate(page, 'up');
  await page.getByTestId('to-taste').tap();
  await expect(page.locator('.fav')).toHaveCount(1);
  await expect(page.locator('.fav')).toContainText('😂');
});

test('backup, start over and restore bring the ratings back @android', async ({ page }) => {
  await start(page);
  for (const d of ['right', 'left', 'up'] as const) await rate(page, d);
  await toSettings(page);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).tap()]);
  const backup = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c));
  expect(JSON.parse(backup.toString()).ratings).toHaveLength(3);
  await page.getByRole('button', { name: 'Start over' }).tap();
  await page.getByTestId('confirm-reset').tap();
  await expect(page.getByTestId('toast')).toContainText('reset');
  await page.goto('/');
  await expect(page.getByTestId('intro')).toBeVisible();
  await toIntro(page);
  await page.getByTestId('start-1').tap();
  await expect(page.getByTestId('count')).toHaveText('0');
  await page.goto('/#/settings');
  await page.getByTestId('restore-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: backup });
  await expect(page.getByTestId('toast')).toContainText('Restored 3 ratings');
  await back(page);
  await expect(page.getByTestId('count')).toHaveText('3');
});

test('a file that is not a backup is refused and changes nothing', async ({ page }) => {
  await start(page);
  await rate(page, 'right');
  await page.goto('/#/settings');
  await page.getByTestId('restore-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByTestId('toast')).toContainText('not a Badum backup');
  await back(page);
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('switching the language in Settings swaps jokes and interface, and back again keeps the English ratings', async ({ page }) => {
  await start(page);
  await rate(page, 'right');
  await toSettings(page);
  await page.getByTestId('set-lang-de').tap();
  await page.getByRole('button', { name: 'Zurück', exact: true }).tap();
  await expect(card(page)).toHaveAttribute('data-id', /^(rw|fw|mf|ts|jad|wm|rr|tk|fb)-/);
  await expect(page.getByTestId('count')).toHaveText('0');
  await expect(page.getByTestId('stage')).toContainText('bewertet');
  await page.getByTestId('to-settings').tap();
  await page.getByTestId('set-lang-en').tap();
  await back(page);
  await expect(page.getByTestId('count')).toHaveText('1');
  await expect(card(page)).not.toHaveAttribute('data-id', /^(rw|fw|mf|ts|jad|wm|rr|tk|fb)-/);
});

test('lowering the content level in Settings takes an edgy joke off the screen', async ({ page }) => {
  await start(page, 2);
  // swipe until an edgy joke is on top (the pool has plenty)
  for (let i = 0; i < 40 && (await card(page).getAttribute('data-edge')) === '0'; i++) await rate(page, 'down');
  expect(await card(page).getAttribute('data-edge')).not.toBe('0');
  await toSettings(page);
  await page.getByTestId('edge-0').tap();
  await back(page);
  for (let i = 0; i < 8; i++) {
    await expect(card(page)).toHaveAttribute('data-edge', '0');
    await expect(page.getByTestId('card-behind')).toHaveAttribute('data-edge', '0');
    await rate(page, 'down');
  }
});

test('each hint shows once, in turn, above the card; once switched off, none', async ({ page }) => {
  await start(page);
  // a punchline still to come: the card's own box says to tap, nothing else
  if ((await card(page).getAttribute('data-revealed')) === 'false') {
    await expect(page.getByTestId('hints')).toHaveCount(0);
    await tapCard(page);
  }
  await expect(page.getByTestId('hints')).toHaveAttribute('data-hint', 'side');
  // never over the joke
  const [h, c] = [await page.getByTestId('hints').boundingBox(), await card(page).boundingBox()];
  expect(h!.y + h!.height).toBeLessThanOrEqual(c!.y);
  await rate(page, 'right');
  await tapCard(page);
  await expect(page.getByTestId('hints')).toHaveAttribute('data-hint', 'up');
  // leaving the stage and coming back does not bring a seen hint back
  await toSettings(page);
  await back(page);
  await rate(page, 'left');
  await tapCard(page);
  await expect(page.getByTestId('hints')).toHaveAttribute('data-hint', 'down');
  await page.reload();
  await expect(card(page)).toBeVisible();
  await tapCard(page);
  await expect(page.getByTestId('hints')).toHaveAttribute('data-hint', 'down');
  await rate(page, 'down');
  await tapCard(page);
  await expect(card(page)).toHaveAttribute('data-revealed', 'true');
  await expect(page.getByTestId('hints')).toHaveCount(0);
});

test('hints stay off once switched off', async ({ page }) => {
  await start(page);
  await tapCard(page);
  await expect(page.getByTestId('hints')).toBeVisible();
  await toSettings(page);
  await page.getByText('Gesture hints on the first cards').tap();
  await back(page);
  await expect(page.getByTestId('hints')).toHaveCount(0);
  await page.reload();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('hints')).toHaveCount(0);
});

test('layout: the top bar clears the status bar, Undo sits below the card inside the screen @android', async ({ page }) => {
  await start(page);
  await rate(page, 'right');
  const undo = page.getByTestId('undo');
  await expect(undo).toBeVisible();
  await page.waitForTimeout(300);
  const vp = page.viewportSize()!;
  const bar = (await page.getByTestId('to-settings').boundingBox())!;
  const face = (await card(page).boundingBox())!;
  const u = (await undo.boundingBox())!;
  // the gist's rule: env(safe-area-inset-top) + 14px before the first element (the test browser has no inset)
  expect(bar.y).toBeGreaterThanOrEqual(14);
  expect(u.y).toBeGreaterThanOrEqual(face.y + face.height);
  expect(u.y + u.height).toBeLessThanOrEqual(vp.height);
  expect(u.height).toBeGreaterThanOrEqual(44);
});

test('the page background is one plain colour beyond the glow, the colour theme-color reports', async ({ page }) => {
  await start(page);
  const bg = await page.evaluate(() => {
    const html = getComputedStyle(document.documentElement), body = getComputedStyle(document.body);
    const stage = getComputedStyle(document.querySelector('[data-testid="stage"]')!);
    return { repeat: [html.backgroundRepeat, body.backgroundRepeat], color: html.backgroundColor, stage: stage.backgroundColor,
      meta: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content };
  });
  expect(bg.repeat.every((r) => r.split(',').every((x) => x.trim() === 'no-repeat'))).toBe(true);
  const hex = (rgb: string) => '#' + rgb.match(/\d+/g)!.slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('');
  expect(hex(bg.color)).toBe(bg.meta);
  expect(bg.stage).toBe('rgba(0, 0, 0, 0)');
});
