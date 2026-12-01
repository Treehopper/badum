import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { rate, start } from './helpers';

test('after ten ratings, Your taste shows a taste card that shares as a PNG @android', async ({ page }) => {
  const sheet = test.info().project.name === 'iphone-15';
  // iPhone: a stand-in share sheet that records what it was given (the headless one never closes); Android: none
  await page.addInitScript((sheet) => {
    const nav = navigator as Navigator & { lastShared?: string };
    if (sheet) { nav.canShare = () => true; nav.share = async (d?: ShareData) => { nav.lastShared = `${d?.files?.[0].name} ${d?.files?.[0].type}`; }; }
    else { nav.canShare = () => false; }
  }, sheet);
  await start(page);
  for (let i = 0; i < 12; i++) await rate(page, i % 4 === 0 ? 'up' : i % 3 ? 'right' : 'left');
  await page.getByTestId('to-taste').tap();
  const preview = page.getByTestId('taste-card').locator('img');
  await expect(preview).toBeVisible();
  const size = await preview.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(size).toEqual([1080, 1350]);
  if (sheet) {
    await page.getByRole('button', { name: 'Share', exact: true }).tap();
    await expect.poll(() => page.evaluate(() => (navigator as Navigator & { lastShared?: string }).lastShared)).toBe('badum.png image/png');
  } else {
    // no share sheet that takes files: the card is saved instead
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Share', exact: true }).tap()]);
    expect(file.suggestedFilename()).toBe('badum.png');
    await expect(page.getByTestId('toast')).toContainText('Saved the card');
  }
  if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/card-${test.info().project.name}.png`, Buffer.from(
    await preview.evaluate(async (img: HTMLImageElement) => Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())))));
});
