import { expect, test } from '@playwright/test';
import { toIntro } from './helpers';

test('in a browser, the first screen shows how to install on this platform, then the intro @android', async ({ page }) => {
  await page.goto('/');
  const steps = page.getByTestId('install-steps');
  await expect(page.getByTestId('intro')).toContainText('Put Badum on your home screen');
  if (test.info().project.name === 'iphone-15') {
    await expect(steps).toHaveAttribute('data-platform', 'ios');
    await expect(steps).toContainText('Add to Home Screen');
    await expect(steps).toContainText('Open as Web App');
  } else {
    await expect(steps).toHaveAttribute('data-platform', 'android');
    await expect(steps).toContainText('Install app');
  }
  // the language can be switched right here, and the steps follow
  await page.getByTestId('lang-de').tap();
  await expect(page.getByTestId('intro')).toContainText('Badum auf den Home-Bildschirm');
  await page.getByTestId('lang-en').tap();
  await toIntro(page);
  await expect(page.getByTestId('intro')).toContainText('What makes you laugh?');
  // the privacy promise always; offline only where a service worker can run (localhost counts as secure)
  await expect(page.getByTestId('intro-privacy')).toContainText('Nothing is sent anywhere');
  await expect(page.getByTestId('intro-privacy')).toContainText('Works fully offline');
});

test('where the browser offers to install, the screen has an Install button that opens its prompt @android', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('install-steps')).toBeVisible();
  await page.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => { (window as Window & { prompted?: boolean }).prompted = true; },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    dispatchEvent(e);
  });
  await page.getByTestId('install-now').tap();
  await expect.poll(() => page.evaluate(() => (window as Window & { prompted?: boolean }).prompted)).toBe(true);
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
  await expect(page.getByTestId('install-steps')).toContainText('open Badum from your home screen');
});

test('the installed app opens straight on the intro, and Settings has no install section', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await page.goto('/');
  await expect(page.getByTestId('start-1')).toBeVisible();
  await expect(page.getByTestId('install-steps')).toHaveCount(0);
  await page.getByTestId('start-1').tap();
  await page.goto('/#/settings');
  await expect(page.getByTestId('theme')).toBeVisible();
  await expect(page.getByTestId('install-steps')).toHaveCount(0);
});

test('in a browser, Settings keeps the install steps', async ({ page }) => {
  await page.goto('/');
  await toIntro(page);
  await page.getByTestId('start-1').tap();
  await page.goto('/#/settings');
  await expect(page.getByTestId('install-steps')).toHaveAttribute('data-platform', 'ios');
});
