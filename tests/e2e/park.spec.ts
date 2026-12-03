import { test, expect, type Page } from '@playwright/test';

const GAME = { w: 1280, h: 720 };

async function tapGame(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

test('the title opens the mushroom park', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
    localStorage.setItem('tow-credits-seen', '1');
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForTimeout(600);
  await tapGame(page, 1150, 108);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: { scene: { key: string } }) => s.scene.key).join(','))).toContain('Finale');
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Finale').phase)).toBe('visit');
  expect(errors).toEqual([]);
});
