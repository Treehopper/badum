import { expect, test } from '@playwright/test';
import { card, cardId, rate, start, swipes, tapCard, toIntro } from './helpers';

test('first launch: intro, reveal, swipe right counts @android', async ({ page }) => {
  await start(page);
  await expect(page.getByTestId('count')).toHaveText('0');
  await rate(page, 'right');
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('a two-part joke needs its punchline before a verdict, skipping does not', async ({ page }) => {
  await start(page);
  // find a two-part joke (skip one-liners)
  for (let i = 0; i < 20 && (await card(page).getAttribute('data-revealed')) === 'true'; i++) await rate(page, 'down');
  await expect(card(page)).toHaveAttribute('data-revealed', 'false');
  const id = await cardId(page);
  await swipes.right(page);
  await expect(page.getByTestId('toast')).toContainText('punchline');
  await expect(card(page)).toHaveAttribute('data-id', id!);
  await tapCard(page);
  await expect(page.getByTestId('punchline')).toBeVisible();
  await expect(card(page)).toHaveAttribute('data-revealed', 'true');
});

test('up is LOL, down is skip, Undo brings the card back', async ({ page }) => {
  await start(page);
  await rate(page, 'up');
  await expect(page.getByTestId('count')).toHaveText('1');
  await rate(page, 'down');
  await expect(page.getByTestId('count')).toHaveText('1');
  const third = await cardId(page);
  await rate(page, 'left');
  await expect(page.getByTestId('count')).toHaveText('2');
  await page.getByTestId('undo').tap();
  await expect(card(page)).toHaveAttribute('data-id', third!);
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('no buttons under the card: swipes and the arrow keys rate', async ({ page }) => {
  await start(page);
  await expect(page.locator('.actions')).toHaveCount(0);
  for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowUp']) {
    const id = await cardId(page);
    if ((await card(page).getAttribute('data-revealed')) === 'false') await page.keyboard.press('Space');
    await page.keyboard.press(key);
    await expect(card(page)).not.toHaveAttribute('data-id', id!);
  }
  await expect(page.getByTestId('count')).toHaveText('3');
});

test('German at the start: German jokes and interface; each language keeps its own ratings @android', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang-de').tap();
  await expect(page.getByTestId('intro')).toContainText('Badum auf den Home-Bildschirm');
  await toIntro(page);
  await expect(page.getByTestId('intro')).toContainText('Worüber lachst du?');
  await page.getByTestId('start-1').tap();
  await expect(page.getByTestId('intro')).toBeHidden();
  await expect(card(page)).toHaveAttribute('data-id', /^(rw|fw|mf|ts|jad|wm|rr|tk|fb)-/);
  await expect(page.getByTestId('stage')).toContainText('bewertet');
  await rate(page, 'right');
  await expect(page.getByTestId('count')).toHaveText('1');
  // switching to English: English jokes, no ratings yet; back to German: the rating is still there
  await page.getByTestId('to-settings').tap();
  await page.getByTestId('set-lang-en').tap();
  await expect(page.getByText('Jokes and language')).toBeVisible();
  await page.goBack();
  await expect(card(page)).not.toHaveAttribute('data-id', /^(rw|fw|mf|ts|jad|wm|rr|tk|fb)-/);
  await expect(page.getByTestId('count')).toHaveText('0');
  await page.getByTestId('to-settings').tap();
  await page.getByTestId('set-lang-de').tap();
  await page.goBack();
  await expect(page.getByTestId('count')).toHaveText('1');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});

test('ratings and the card on screen survive a relaunch', async ({ page }) => {
  await start(page);
  await rate(page, 'right');
  await rate(page, 'left');
  const id = await cardId(page);
  await page.reload();
  await expect(card(page)).toHaveAttribute('data-id', id!);
  await expect(page.getByTestId('count')).toHaveText('2');
  await expect(page.getByTestId('intro')).toHaveCount(0);
});

test('clean mode never shows an edgy joke; the taste screen fills in', async ({ page }) => {
  await start(page, 0);
  for (let i = 0; i < 14; i++) {
    await expect(card(page).getByText('18+')).toHaveCount(0);
    await rate(page, i % 3 ? 'right' : 'left');
  }
  await page.getByTestId('to-taste').tap();
  await expect(page.getByTestId('summary')).not.toContainText('Swipe a few more');
  await expect(page.getByText('14', { exact: true }).first()).toBeVisible();
  await page.getByTestId('to-history').tap();
  await expect(page.getByTestId('history').locator('.item')).toHaveCount(14);
  // change a verdict in the history
  await page.getByTestId('history').locator('.item').first().getByRole('button', { name: 'Laughed out loud' }).tap();
  await expect(page.getByTestId('history').locator('.item').first().getByRole('button', { name: 'Laughed out loud' })).toHaveAttribute('aria-pressed', 'true');
});
