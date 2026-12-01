import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { card, rate, toIntro } from './helpers';

test('kinds left out on the intro never come up, and Settings can bring them back @android', async ({ page }) => {
  await page.goto('/');
  await toIntro(page);
  await page.getByTestId('intro-kinds').locator('summary').tap();
  const before = Number((await page.getByTestId('kinds-left').textContent())!.match(/\d+/)![0]);
  await page.getByTestId('kind-styles-pun').tap();
  await page.getByTestId('kind-topics-work').tap();
  await expect(page.getByTestId('kind-styles-pun')).toHaveAttribute('aria-pressed', 'false');
  const after = Number((await page.getByTestId('kinds-left').textContent())!.match(/\d+/)![0]);
  expect(after).toBeLessThan(before);
  await page.getByTestId('start-1').tap();
  await expect(page.getByTestId('intro')).toBeHidden();
  for (let i = 0; i < 20; i++) {
    await expect(card(page)).not.toHaveAttribute('data-kinds', /(^| )(s:pun|t:work)( |$)/);
    await rate(page, i % 2 ? 'right' : 'left');
  }
  await page.goto('/#/settings');
  await expect(page.getByTestId('kind-styles-pun')).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Bring all back' }).tap();
  await expect(page.getByTestId('kind-styles-pun')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('kinds-left')).toContainText(String(before));
});

test('leaving out the kind of the joke on screen in Settings takes it away', async ({ page }) => {
  await page.goto('/');
  await toIntro(page);
  await page.getByTestId('start-1').tap();
  await expect(page.getByTestId('intro')).toBeHidden();
  const style = (await card(page).getAttribute('data-kinds'))!.split(' ')[0].slice(2);
  await page.goto('/#/settings');
  await page.getByTestId(`kind-styles-${style}`).tap();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(card(page)).not.toHaveAttribute('data-kinds', new RegExp(`(^| )s:${style}( |$)`));
});

test('a laugh from weeks ago and a joke not got days ago come back, marked; a second "didn\'t get it" is final', async ({ page }) => {
  const { jokes } = JSON.parse(readFileSync('public/jokes.en.json', 'utf8')) as { jokes: { i: string; e: number }[] };
  const day = 86_400_000, now = Date.now();
  const clean = jokes.filter((j) => j.e === 0);
  const [lol, notGot] = [clean[0].i, clean[1].i];
  // everything else rated funny a minute ago (never comes back), so the two due ones are all that is left
  const ratings = jokes.map((j, n) => ({ id: j.i, verdict: 1, at: new Date(now - 60_000 + n).toISOString() }));
  ratings[jokes.findIndex((j) => j.i === lol)] = { id: lol, verdict: 2, at: new Date(now - 20 * day).toISOString() };
  ratings[jokes.findIndex((j) => j.i === notGot)] = { id: notGot, verdict: -1, at: new Date(now - 4 * day).toISOString() };
  await page.goto('/');
  await toIntro(page);
  await page.getByTestId('start-0').tap();
  await expect(page.getByTestId('intro')).toBeHidden();
  await page.goto('/#/settings');
  await page.getByTestId('restore-file').setInputFiles({ name: 'b.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'laughprint', version: 1, settings: { lang: 'en', maxEdge: 0 }, ratings })) });
  await expect(page.getByTestId('toast')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  // both come back, each marked (which first is up to the picker); the laugh is rated again, the second try not got again
  for (let n = 0; n < 2; n++) {
    const id = await card(page).getAttribute('data-id');
    expect([lol, notGot]).toContain(id);
    if (id === lol) {
      await expect(page.getByTestId('again')).toHaveText('😂 You laughed at this before');
      // by key: when this is the last card, there is no next one for the swipe helper to wait for
      if ((await card(page).getAttribute('data-revealed')) === 'false') await page.keyboard.press(' ');
      await page.keyboard.press('ArrowUp');
      if (n === 0) await expect(card(page)).not.toHaveAttribute('data-id', lol);
    } else {
      await expect(page.getByTestId('again')).toHaveText('🤔 Second try');
      await page.keyboard.press('ArrowDown');
      if (n === 0) await expect(card(page)).not.toHaveAttribute('data-id', notGot);
    }
  }
  // nothing is due any more: every joke has been seen
  await expect(page.getByTestId('empty')).toBeVisible();
});
