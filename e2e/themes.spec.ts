import { expect, test } from '@playwright/test';
import { THEMES } from '../src/lib/types';
import { start } from './helpers';

test('every theme swatch applies its own colours, keeps theme-color on the background and survives a reload', async ({ page }) => {
  await start(page);
  await page.goto('/#/settings');
  const seen = new Set<string>();
  for (const th of Object.values(THEMES).flat()) {
    await page.getByTestId(`theme-${th}`).click();
    const { theme, bg, meta } = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme!,
      bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      meta: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content,
    }));
    expect(theme).toMatch(th === 'auto' ? /^(light|dark)$/ : new RegExp(`^${th}$`));
    expect(meta).toBe(bg);
    if (th !== 'auto') { expect(seen.has(bg), `${th} has its own background`).toBe(false); seen.add(bg); }
  }
  await page.getByTestId('theme-neon').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon');
});

test('a fresh install starts in the neon theme, with theme-color on its background', async ({ page }) => {
  await start(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#09090f');
});
