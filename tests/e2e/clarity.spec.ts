import { test, expect, type Page } from '@playwright/test';

const GAME = { w: 1280, h: 720 };

async function tap(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

async function boot(page: Page) {
  await page.goto('/');
  await page.waitForTimeout(600);
  await tap(page, 430, 600); // New game
  await page.waitForTimeout(900);
  await tap(page, 113, 286);
  await page.waitForTimeout(200);
  await tap(page, 1130, 34);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Explore' && s.player?.active))).toBe(true);
}

async function advance(page: Page) {
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate(() => {
      const sc = (window as any).__game.scene.getScene('Social');
      return { busy: !!sc?.busy, armed: !!sc?.continueArmed };
    });
    if (!s.busy) return;
    if (s.armed) { await page.keyboard.press('Space'); await page.waitForTimeout(40); }
    else await page.waitForTimeout(60);
  }
}

async function oneMove(page: Page, tile: [number, number], who: string) {
  await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Social')), { timeout: 15000 }).toBe(true);
  await expect.poll(async () => {
    const s = await page.evaluate(() => {
      const sc = (window as any).__game.scene.getScene('Social');
      return { busy: !!sc?.busy, armed: !!sc?.continueArmed };
    });
    if (!s.busy) return true;
    if (s.armed) await page.keyboard.press('Space');
    return false;
  }, { timeout: 15000 }).toBe(true);
  const pos = await page.evaluate(() => (window as any).__game.scene.getScene('Social').revealMove('compliment'));
  await page.waitForTimeout(300);
  await tap(page, pos.x, pos.y);
  const seat = await page.evaluate((id) => (window as any).__game.scene.getScene('Social').seatOf(id), who);
  await tap(page, seat.x, seat.y);
  // The chosen move is on screen before the result.
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').phase)).toBe('beat');
  await advance(page);
  const bubble = await page.evaluate(() => {
    const s = (window as any).__game.scene.getScene('Social');
    return { text: s.bubbleText as string, rect: s.bubbleRect, label: s.barLabel('partner') as string, ap: s.run.ctx.ap as number };
  });
  return bubble;
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 1366, height: 768 }]) {
  test(`coffee and meskel read clearly at ${viewport.width}x${viewport.height}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport });
    await ctx.addInitScript(() => {
      localStorage.setItem('tow-tips-map', '1');
      localStorage.setItem('tow-tips-scene', '1');
      localStorage.setItem('tow-credits-seen', '1');
    });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await boot(page);
    const tag = `${viewport.width}x${viewport.height}`;

    const coffee = await oneMove(page, [2, 5], 'mother');
    expect(coffee.text).toMatch(/Answer /);
    expect(coffee.rect.x).toBeGreaterThanOrEqual(8);
    expect(coffee.rect.y).toBeGreaterThanOrEqual(8);
    expect(coffee.rect.x + coffee.rect.w).toBeLessThanOrEqual(1272);
    expect(coffee.rect.y + coffee.rect.h).toBeLessThanOrEqual(712);
    expect(coffee.label).toMatch(/Loves you:/);
    await page.screenshot({ path: `/opt/cursor/artifacts/after/coffee-challenge-${tag}.png` });

    // Week 2 on the map must not still say you just landed.
    await page.evaluate(() => {
      const s = (window as any).__session.state;
      s.week = 2;
      s.sceneProgress = null;
      (window as any).__game.scene.getScene('Social').scene.start('Explore');
    });
    await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Explore' && s.player?.active))).toBe(true);
    await page.waitForTimeout(400);
    const line = await page.evaluate(() => (window as any).__game.scene.getScene('Explore').mapLine as string);
    expect(line).not.toMatch(/landed at/);
    expect(line).toMatch(/Week 2/);
    await page.screenshot({ path: `/opt/cursor/artifacts/after/map-week2-${tag}.png` });

    await page.evaluate(() => { (window as any).__session.state.week = 5; (window as any).__game.scene.getScene('Explore').scene.restart({}); });
    await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).some((s: any) => s.scene.key === 'Explore' && s.player?.active))).toBe(true);
    const meskel = await oneMove(page, [9, 7], 'mother');
    expect(meskel.text).toMatch(/Answer /);
    expect(meskel.rect.y).toBeGreaterThanOrEqual(8);
    expect(meskel.rect.y + meskel.rect.h).toBeLessThanOrEqual(712);
    await page.screenshot({ path: `/opt/cursor/artifacts/after/meskel-challenge-${tag}.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
