import { expect, type Page } from '@playwright/test';

/**
 * A finger drag as touch Pointer Events (what iOS Safari sends), with real timing so the
 * recogniser sees a realistic velocity (from Chapter 0's e2e helpers).
 */
export async function swipe(page: Page, dx: number, dy: number, opts: { steps?: number; ms?: number } = {}) {
  const vp = page.viewportSize()!;
  const from = { x: vp.width / 2, y: vp.height / 2 };
  const steps = opts.steps ?? 10;
  const ms = opts.ms ?? 200;
  await page.evaluate(async ({ from, dx, dy, steps, ms }) => {
    const fire = (type: string, x: number, y: number) =>
      (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch',
        isPrimary: true, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 }));
    const wait = (t: number) => new Promise((r) => setTimeout(r, t));
    fire('pointerdown', from.x, from.y);
    for (let i = 1; i <= steps; i++) {
      await wait(ms / steps);
      fire('pointermove', from.x + (dx * i) / steps, from.y + (dy * i) / steps);
    }
    fire('pointerup', from.x + dx, from.y + dy);
  }, { from, dx, dy, steps, ms });
}

export const swipes = {
  right: (page: Page) => swipe(page, 220, 0),
  left: (page: Page) => swipe(page, -220, 0),
  up: (page: Page) => swipe(page, 0, -160),
  down: (page: Page) => swipe(page, 0, 160),
};

export async function tapCard(page: Page) {
  const vp = page.viewportSize()!;
  await page.touchscreen.tap(vp.width / 2, vp.height / 2);
}

export const card = (page: Page) => page.getByTestId('card');
export const cardId = (page: Page) => card(page).getAttribute('data-id');

/** the first launch in a browser opens on the install screen: on to the intro */
export async function toIntro(page: Page) {
  await page.getByTestId('install-skip').tap();
  await expect(page.getByTestId('start-1')).toBeVisible();
}

export async function start(page: Page, level: 0 | 1 | 2 = 1) {
  await page.goto('/');
  await toIntro(page);
  await page.getByTestId(`start-${level}`).tap();
  await expect(page.getByTestId('intro')).toBeHidden();
  await expect(card(page)).toBeVisible();
}

/** reveal the punchline if there is one, then swipe; waits for the next card */
export async function rate(page: Page, dir: keyof typeof swipes = 'right') {
  const before = await cardId(page);
  if ((await card(page).getAttribute('data-revealed')) === 'false') {
    await tapCard(page);
    await expect(page.getByTestId('punchline')).toBeVisible();
  }
  await swipes[dir](page);
  await expect(card(page)).not.toHaveAttribute('data-id', before!);
}
