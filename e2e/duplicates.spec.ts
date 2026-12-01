import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { start } from './helpers';

test('a rating of a joke since dropped as a duplicate counts for the one that stayed', async ({ page }) => {
  const { aliases } = JSON.parse(readFileSync('public/jokes.en.json', 'utf8')) as { aliases: Record<string, string> };
  const [[gone, stayed], [gone2, stayed2]] = Object.entries(aliases);
  const at = (m: number) => new Date(Date.UTC(2026, 0, 1, 0, m)).toISOString();
  // two old ratings of dropped duplicates, and the stayer of the second rated as well: three ratings, two jokes
  const ratings = [{ id: gone, verdict: 1, at: at(1) }, { id: gone2, verdict: 0, at: at(2) }, { id: stayed2, verdict: 2, at: at(3) }];
  await start(page);
  await page.goto('/#/settings');
  await page.getByTestId('restore-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'laughprint', version: 1, settings: { lang: 'en' }, ratings })) });
  await expect(page.getByTestId('toast')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('count')).toHaveText('2');
  const onScreen = await page.getByTestId('card').getAttribute('data-id');
  expect([stayed, stayed2]).not.toContain(onScreen);
});
