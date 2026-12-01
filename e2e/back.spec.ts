import { expect, test } from '@playwright/test';
import { start } from './helpers';

test('Settings › back returns to the jokes @android', async ({ page }) => {
  await start(page);
  await page.getByTestId('to-settings').tap();
  await expect(page.getByTestId('theme')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(page.getByTestId('stage')).toBeVisible();
});

test('back works when the app was opened straight on Settings @android', async ({ page }) => {
  await start(page);
  await page.goto('/#/settings');
  await page.reload();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(page.getByTestId('stage')).toBeVisible();
});

test('back from All ratings goes to Your taste, then to the jokes', async ({ page }) => {
  await start(page);
  await page.getByTestId('to-taste').tap();
  await page.getByTestId('to-history').tap();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(page.getByTestId('to-history')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(page.getByTestId('stage')).toBeVisible();
});
