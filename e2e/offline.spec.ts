import { expect, test } from '@playwright/test';
import { card, start } from './helpers';

test.use({ serviceWorkers: 'allow' });

test('works offline after the first visit', async ({ page, context }) => {
  await start(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // the page that registered the worker is not controlled yet: a reload is
  await page.reload();
  await expect(card(page)).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // both joke pools are precached, so the language can be switched offline too
  expect(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat()
    .filter((u) => /jokes\.(en|de)\.json/.test(u)).length)).toBe(2);
  await context.setOffline(true);
  await page.reload();
  await expect(card(page)).toBeVisible();
});
