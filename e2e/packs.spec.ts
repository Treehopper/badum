import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { start } from './helpers';

const core = JSON.parse(readFileSync('public/jokes.en.json', 'utf8')) as { styles: string[]; topics: string[] };
const testPack = {
  id: 'test-en', name: 'Test pack', version: '1', lang: 'en', styles: core.styles, topics: core.topics,
  sources: [{ id: 'test-site', name: 'Test Site', author: 'Test Author', url: 'https://example.com', license: 'personal use only' }],
  jokes: [1, 2, 3].map((n) => ({ i: `zz-${n}`, s: `Pack joke ${n}?`, p: 'Pack punchline.', y: [0], t: [], q: 0.5, e: 0, o: 0 })),
};

/** the catalog the local server would offer (packs/index.json), with the test pack in it */
async function offerPack(page: Page) {
  await page.route('**/packs/index.json', (r) => r.fulfill({ json: [{ file: 'test.en.json', id: 'test-en', name: 'Test pack', lang: 'en', version: '1', jokes: 3, licence: 'personal use only' }] }));
  await page.route('**/packs/test.en.json', (r) => r.fulfill({ json: testPack }));
}
const allJokes = async (page: Page) => Number((await page.getByTestId('edge-2').innerText()).replace(/\D+(?=\D*$)/, '').match(/([\d,]+) jokes/)?.[1].replace(/,/g, ''));

test('a pack offered by the server can be added, switched off and removed; its jokes and its source come and go @android', async ({ page }) => {
  await offerPack(page);
  await start(page);
  await page.goto('/#/settings');
  const before = await allJokes(page);
  await page.getByTestId('pack-add-test-en').tap();
  await expect(page.getByTestId('toast')).toContainText('Added Test pack: 3 jokes');
  await expect(page.getByTestId('pack-test-en')).toContainText('personal use only');
  expect(await allJokes(page)).toBe(before + 3);
  await expect(page.getByTestId('sources')).toContainText('Test Site, Test Author');
  // off: the jokes go, the pack stays
  await page.getByTestId('pack-on-test-en').uncheck();
  await expect.poll(() => allJokes(page)).toBe(before);
  await page.getByTestId('pack-on-test-en').check();
  await expect.poll(() => allJokes(page)).toBe(before + 3);
  // it survives a reload (IndexedDB), then goes for good
  await page.reload();
  await expect(page.getByTestId('pack-test-en')).toBeVisible();
  await page.getByTestId('pack-remove-test-en').tap();
  await expect(page.getByTestId('pack-test-en')).toBeHidden();
  await expect.poll(() => allJokes(page)).toBe(before);
  await expect(page.getByTestId('pack-add-test-en')).toBeVisible();
});

test('a pack can be added from a file, and anything else is refused', async ({ page }) => {
  await start(page);
  await page.goto('/#/settings');
  await page.getByTestId('pack-file').setInputFiles({ name: 'nope.json', mimeType: 'application/json', buffer: Buffer.from('{"jokes":1}') });
  await expect(page.getByTestId('toast')).toContainText('not a Badum joke pack');
  await page.getByTestId('pack-file').setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(testPack)) });
  await expect(page.getByTestId('pack-test-en')).toBeVisible();
});

test('without a catalog on the server (GitHub Pages, a store build), nothing is offered', async ({ page }) => {
  await page.route('**/packs/index.json', (r) => r.fulfill({ status: 404, body: '' }));
  await start(page);
  await page.goto('/#/settings');
  await expect(page.getByTestId('packs')).toBeVisible();
  await expect(page.locator('[data-testid^="pack-add-"]')).toHaveCount(0);
});

test('the author shows under the card only when switched on in Settings', async ({ page }) => {
  await start(page);
  await expect(page.getByTestId('card')).toBeVisible();
  await expect(page.getByTestId('credit')).toHaveCount(0);
  await page.goto('/#/settings');
  await page.getByTestId('credits').check();
  // back in the app, not a reload: the setting is being saved this very moment
  await page.locator('.topbar .iconbtn').tap();
  await expect(page.getByTestId('credit')).toBeVisible();
  expect((await page.getByTestId('credit').innerText()).trim().length).toBeGreaterThan(2);
});
