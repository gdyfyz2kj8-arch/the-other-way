import { test, expect, type Page } from '@playwright/test';

const GAME = { w: 1280, h: 720 };

async function tap(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

test('New game, Save, and Load game resume a scene', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
    localStorage.setItem('tow-credits-seen', '1');
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.waitForTimeout(700);
  const fresh = await page.evaluate(() => (window as any).__game.scene.getScene('Title').loadDetail as string);
  expect(fresh).toBe('No saved game yet');
  await page.screenshot({ path: '/opt/cursor/artifacts/after/title-new-and-load.png' });

  await tap(page, 430, 600); // New game
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'CharacterSelect'))).toBe(true);
  await page.waitForTimeout(800);
  await tap(page, 113, 286);
  await tap(page, 1130, 34);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Explore' && s.player?.active))).toBe(true);

  await tap(page, 1190, 172); // Save
  await page.waitForTimeout(300);
  const partner = await page.evaluate(() => (window as any).__session.state.partner.name as string);
  await page.reload();
  await page.waitForTimeout(800);
  const detail = await page.evaluate(() => (window as any).__game.scene.getScene('Title').loadDetail as string);
  expect(detail).toBe(`Week 1 of 52 · Ethiopia · with ${partner}`);

  await tap(page, 430, 600); // New game asks before replacing the save
  await page.waitForTimeout(300);
  await tap(page, 640 - 170, 440); // Keep this save
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Title'))).toBe(true);

  await tap(page, 850, 600); // Load game
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Explore' && s.player?.active))).toBe(true);

  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([2, 5]));
  await expect.poll(() => page.evaluate(() => {
    const scenes = (window as any).__game.scene.getScenes(true);
    return scenes.some((s: any) => s.scene.key === 'Social' && s.run?.def?.id === 'coffee');
  }), { timeout: 15000 }).toBe(true);
  await page.waitForTimeout(500);
  const mid = await page.evaluate(() => {
    const st = (window as any).__session.state;
    return { scene: st.sceneProgress?.sceneId as string, ap: st.sceneProgress?.ap as number };
  });
  expect(mid.scene).toBe('coffee');
  expect(mid.ap).toBeGreaterThan(0);

  await page.reload();
  await page.waitForTimeout(700);
  await tap(page, 850, 600);
  await expect.poll(() => page.evaluate(() => {
    const scenes = (window as any).__game.scene.getScenes(true);
    return scenes.some((s: any) => s.scene.key === 'Social' && s.run?.def?.id === 'coffee');
  }), { timeout: 15000 }).toBe(true);
  const resumed = await page.evaluate(() => (window as any).__game.scene.getScene('Social').run.ctx.ap as number);
  expect(resumed).toBe(mid.ap);
  expect(errors).toEqual([]);
  await ctx.close();
});
