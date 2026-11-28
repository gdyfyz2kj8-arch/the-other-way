import { test, expect, type Page } from '@playwright/test';

// iPhone 17 Air-sized screen, held sideways
const LANDSCAPE = { width: 912, height: 420 };
const GAME = { w: 1280, h: 590 };

async function tapGame(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.touchscreen.tap(box.x + gx * s, box.y + gy * s);
}

const activeScene = (page: Page) =>
  page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','));

test('title → character select → compound → family dinner', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: LANDSCAPE, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/01-title.png' });

  await tapGame(page, 640, 300); // "Tap to begin"
  await page.waitForTimeout(300);
  await tapGame(page, 640, 500); // "Start a new life"
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/02-select.png' });

  await tapGame(page, 113, 286); // first card
  await tapGame(page, 1130, 34); // Fly to Addis
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/03-compound.png' });

  await tapGame(page, 300, 300); // tap somewhere on the map: must not freeze
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([7, 3]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Dinner');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/04-dinner.png' });

  // Compliment the mother
  const bw = 232, gap = 12, left = (1280 - (bw * 5 + gap * 4)) / 2;
  await tapGame(page, left + bw / 2 + 2 * (bw + gap), 590 - 2 * 76 + 32 - 6);
  await tapGame(page, 640 - 130, 60);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/05-dinner-move.png' });
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!).log.length);
  expect(log).toBeGreaterThan(0); // the move really happened

  const saved = await page.evaluate(() => localStorage.getItem('otw.save.v1'));
  expect(saved).toContain('"v":1');
  expect(errors).toEqual([]);
});

test('portrait shows the turn-sideways overlay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 912 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('#rotate')).toBeVisible();
});
