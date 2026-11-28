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

  await tapGame(page, 120, 590 - 46); // open "Your secret"
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/03b-secret.png' });
  await tapGame(page, 640 + 240, 450); // Close
  await page.waitForTimeout(300);
  await tapGame(page, 300, 300); // tap somewhere on the map: must not freeze
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([7, 3]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/04-dinner.png' });

  // Play the whole 6-action dinner: compliment the mother each time.
  const bw = 198, gap = 10, left = (1280 - (bw * 6 + gap * 5)) / 2;
  const compliment = { x: left + bw / 2 + 2 * (bw + gap), y: 590 - 2 * 72 + 31 - 4 };
  for (let i = 0; i < 6; i++) {
    await tapGame(page, compliment.x, compliment.y);
    await tapGame(page, 640 - 130, 52);
    await page.waitForTimeout(1200); // the counter-action plays
    if (i === 0) await page.screenshot({ path: 'test-results/05-dinner-move.png' });
  }
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/06-dinner-end.png' });
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(save.log.filter((e: { kind: string }) => e.kind === 'counter').length).toBe(6); // one counter per action
  expect(save.week).toBe(2);

  // Back to the compound, then a coffee ceremony (7 actions) and a day at Merkato (7 actions).
  const row0 = 590 - 2 * 72 + 31 - 4;
  const col = (i: number) => left + bw / 2 + i * (bw + gap);
  const playScene = async (id: string, tile: [number, number], moveCol: number, target: [number, number], actions: number, shot: string) => {
    await tapGame(page, 640, 430); // Back to the compound
    await expect.poll(() => activeScene(page)).toBe('Explore');
    await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
    await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
    await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/${shot}-start.png` });
    for (let i = 0; i < actions; i++) {
      await tapGame(page, col(moveCol), row0);
      await tapGame(page, target[0], target[1]);
      await page.waitForTimeout(1200);
    }
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `test-results/${shot}-end.png` });
  };
  await playScene('coffee', [2, 5], 2, [640, 60], 7, '07-coffee'); // compliment the mother
  await playScene('market', [5, 10], 5, [640 + 340, 120], 7, '08-market'); // ask the stranger about theirs
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(after.week).toBe(4);
  expect(after.log.filter((e: { kind: string }) => e.kind === 'counter').length).toBe(6 + 7 + 7);
  expect(errors).toEqual([]);
});

test('portrait shows the turn-sideways overlay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 912 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('#rotate')).toBeVisible();
});
