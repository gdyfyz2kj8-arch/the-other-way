import { test, expect, type Page } from '@playwright/test';

const DESKTOP = { width: 1440, height: 900 };
const GAME = { w: 1280, h: 720 };

async function tapGame(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

async function tapMove(page: Page, move: string) {
  await expect.poll(() => page.evaluate(() => !(window as any).__game.scene.getScene('Social').busy), { timeout: 30000 }).toBe(true);
  const pos = await page.evaluate((m) => (window as any).__game.scene.getScene('Social').revealMove(m), move);
  await page.waitForTimeout(350);
  await tapGame(page, pos.x, pos.y);
}

const activeScene = (page: Page) =>
  page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','));

async function leaveScene(page: Page) {
  const sc = () => page.evaluate(() => {
    const s = (window as any).__game.scene.getScene('Social');
    return { back: !!s.backButton?.active, booth: s.confessionalButtons?.some((b: any) => b.active) };
  });
  await expect.poll(async () => { const v = await sc(); return v.back || v.booth; }, { timeout: 60000 }).toBe(true);
  if ((await sc()).booth) {
    const b = await page.evaluate(() => {
      const s = (window as any).__game.scene.getScene('Social');
      return { x: s.confessionalButtons[0].x, y: s.confessionalButtons[0].y };
    });
    await tapGame(page, b.x, b.y);
    await expect.poll(async () => (await sc()).back).toBe(true);
  }
  const back = await page.evaluate(() => {
    const s = (window as any).__game.scene.getScene('Social');
    return { x: s.backButton.x, y: s.backButton.y };
  });
  await tapGame(page, back.x, back.y);
}

test('a fight carries you into each pocket, and both ways out snap you back', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  // The week hook opens Ethiopia in week 6, with the big fight already available.
  await page.goto('/?week=6&country=ethiopia&seed=1');
  await expect.poll(() => activeScene(page), { timeout: 20000 }).toBe('Explore');
  const ready = () => expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  await ready();

  const enter = async (arena: string) => {
    await page.evaluate((a) => {
      (window as any).__fightArena = a;
      const s = (window as any).__session.state;
      s.week = 6;
      s.flags.approved = true;
      s.flags.fights = 0;
      s.pos.tile = [2, 8];
    }, arena);
    await page.evaluate(() => (window as any).__game.scene.getScene('Explore').scene.restart({}));
    await page.waitForTimeout(400);
    await ready();
    await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([6, 6]));
    await expect.poll(() => activeScene(page), { timeout: 20000 }).toBe('Social');
    await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket?.arena.id), { timeout: 20000 }).toBe(arena);
    await expect.poll(() => page.evaluate(() => (window as any).__session.state.flags.dream)).toBe('dementia');
    const voice = await page.evaluate(() => {
      const see = (o: any, depth: number): boolean => {
        if (!o || depth > 8) return false;
        if (typeof o.text === 'string' && /^(Voice|Sound)\b/.test(o.text)) return true;
        const list = o.list || o.children?.list;
        return !!list?.some((c: any) => see(c, depth + 1));
      };
      return see((window as any).__game.scene.getScene('Social'), 0);
    });
    expect(voice).toBe(true);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `test-results/arena-${arena}.png` });
  };

  // Shore tile: step on Leave. No gold flash. Back on the same yard tile, with a mushroom.
  await enter('swamp-island');
  const loveBefore = await page.evaluate(() => (window as any).__session.state.meters.loveThem);
  await page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.walkToExit());
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.flashedMania)).toBe(false);
  await leaveScene(page);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();
  const afterEdge = await page.evaluate(() => (window as any).__session.state);
  expect(afterEdge.pos.tile).toEqual([6, 6]);
  expect(afterEdge.flags.fights).toBe(1);
  expect(afterEdge.flags.dream).toBeUndefined();
  expect(afterEdge.souvenirs).toHaveLength(1);
  expect(afterEdge.souvenirs[0].tile).toEqual([6, 6]);
  expect(afterEdge.souvenirs[0].kind).toBe('swamp-island');
  expect(afterEdge.log.some((e: { text: string }) => e.text.includes('Walked away'))).toBe(true);
  expect(afterEdge.meters.loveThem).toBeLessThan(loveBefore);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/snapback-mushroom.png' });

  // The button, on the ring that has no gap in the wall.
  await enter('fungal-ring');
  const btn = await page.evaluate(() => {
    const b = (window as any).__game.scene.getScene('Social').pocket.walkButton;
    return { x: b.x, y: b.y };
  });
  await tapGame(page, btn.x, btn.y);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.flashedMania)).toBe(false);
  await leaveScene(page);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();
  const afterButton = await page.evaluate(() => (window as any).__session.state);
  expect(afterButton.pos.tile).toEqual([6, 6]);
  expect(afterButton.log.filter((e: { text: string }) => e.text.includes('Walked away')).length).toBeGreaterThan(1);

  // Talk it through. An honest agreement flashes gold, then the same tiles.
  await enter('fog-stair');
  for (let i = 0; i < 8; i++) {
    await tapMove(page, 'share-true');
    await tapGame(page, 640, 90);
    await page.waitForTimeout(1100);
  }
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').finaleButtons.length), { timeout: 20000 }).toBeGreaterThan(0);
  await page.evaluate(() => { (window as any).__game.scene.getScene('Social').run.vulnerability = 6; });
  await page.screenshot({ path: 'test-results/arena-fog-stair-finale.png' });
  await tapGame(page, 25 + 150 + 3 * 310, 720 - 92); // Work it out
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.flashedMania), { timeout: 10000 }).toBe(true);
  await leaveScene(page);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();
  const afterResolve = await page.evaluate(() => (window as any).__session.state);
  expect(afterResolve.pos.tile).toEqual([6, 6]);
  expect(afterResolve.flags.dream).toBeUndefined();
  expect(afterResolve.souvenirs).toHaveLength(1);
  expect(afterResolve.souvenirs[0].kind).toBe('fog-stair');
  expect(afterResolve.log.some((e: { text: string }) => e.text.includes('Work it out'))).toBe(true);
  expect(errors).toEqual([]);
});
