/** Screenshots for visual review (not assertions): npx playwright test screens; written to SHOTS or test-results/shots. */
import { test } from '@playwright/test';
import { card, rate, start, tapCard, toIntro } from './helpers';

const dir = process.env.SHOTS ?? 'test-results/shots';
test.skip(!process.env.SHOTS, 'set SHOTS=<dir> to capture');

for (const scheme of ['light', 'dark'] as const) {
  test('screens ' + scheme, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    await toIntro(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dir}/${scheme}-0-intro.png` });
    await start(page);
    await page.screenshot({ path: `${dir}/${scheme}-1-hints.png` });
    for (let i = 0; i < 16; i++) await rate(page, ['right', 'left', 'up', 'right'][i % 4] as 'right');
    for (let i = 0; i < 10 && (await card(page).getAttribute('data-revealed')) === 'true'; i++) await rate(page, 'down');
    await page.screenshot({ path: `${dir}/${scheme}-2-setup.png` });
    await tapCard(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dir}/${scheme}-3-punchline.png` });
    // mid-drag: hold the finger to the right
    await page.evaluate(() => {
      const x = innerWidth / 2, y = innerHeight / 2;
      const el = document.elementFromPoint(x, y)!;
      const ev = (type: string, cx: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: y, buttons: 1 }));
      ev('pointerdown', x); ev('pointermove', x + 40); ev('pointermove', x + 90);
    });
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${dir}/${scheme}-4-drag.png` });
    await page.goto('/#/taste');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/${scheme}-5-taste.png`, fullPage: true });
    await page.goto('/#/settings');
    await page.screenshot({ path: `${dir}/${scheme}-6-settings.png` });
  });
}
