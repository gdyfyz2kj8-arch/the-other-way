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

async function advanceBeats(page: Page) {
  for (let i = 0; i < 8; i++) {
    const state = await page.evaluate(() => {
      const s = (window as any).__game.scene.getScene('Social');
      if (!s?.scene?.isActive()) return { stop: true, finale: 0, armed: false, phase: '' };
      return { stop: false, finale: s.finaleButtons?.length ?? 0, armed: !!s.continueArmed, phase: s.phase as string };
    });
    if (state.stop || state.finale > 0 || state.phase === 'play' || state.phase === 'aim' || state.phase === 'finale') return;
    if (state.armed) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(400);
    } else await page.waitForTimeout(200);
  }
}

/** The pocket smokes straight back to the compound. A confessional may ask one question first. */
async function leavePocket(page: Page) {
  const started = Date.now();
  while (Date.now() - started < 25000) {
    const view = await page.evaluate(() => {
      const keys = (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key);
      const social = (window as any).__game.scene.getScene('Social');
      const booth = !!(social?.scene?.isActive() && social.confessionalButtons?.some((b: any) => b.active));
      const button = booth ? { x: social.confessionalButtons[0].x, y: social.confessionalButtons[0].y } : null;
      return { explore: keys.includes('Explore') && !keys.includes('Social'), booth, button };
    });
    if (view.explore) return;
    if (view.booth && view.button) {
      await tapGame(page, view.button.x, view.button.y);
      await page.waitForTimeout(400);
    } else await page.waitForTimeout(250);
  }
  throw new Error('the pocket did not return to the compound');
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
      (window as any).__otwSmoke = null;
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
    if (arena === 'swamp-island') {
      await expect.poll(() => page.evaluate(() => (window as any).__otwSmoke), { timeout: 15000 }).toBe('in');
      await page.waitForTimeout(450);
      await page.screenshot({ path: 'test-results/smoke-creep.png' });
    }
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
    // The incense has finished its creep by the time the pocket is up. Catch it on the yard.
    await page.waitForTimeout(1700);
    await page.screenshot({ path: `test-results/arena-${arena}.png` });
  };

  // Shore tile: step on Leave. No gold flash. Back on the same yard tile, with a mushroom.
  await enter('swamp-island');
  const loveBefore = await page.evaluate(() => (window as any).__session.state.meters.loveThem);
  await page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.walkToExit());
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.flashedMania)).toBe(false);
  await leavePocket(page);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();
  const afterEdge = await page.evaluate(() => (window as any).__session.state);
  expect(afterEdge.pos.tile).toEqual([6, 6]);
  expect(afterEdge.flags.fights).toBe(1);
  expect(afterEdge.flags.dream).toBeUndefined();
  expect(afterEdge.souvenirs).toHaveLength(1);
  expect(afterEdge.souvenirs[0].tile).not.toEqual([6, 6]);
  expect(afterEdge.souvenirs[0].kind).toBe('swamp-island');
  expect(afterEdge.log.some((e: { text: string }) => e.text.includes('Walked away'))).toBe(true);
  expect(afterEdge.meters.loveThem).toBeLessThan(loveBefore);
  await expect.poll(() => page.evaluate(() => (window as any).__otwSmoke)).toBe('linger');
  await page.waitForTimeout(280);
  await page.screenshot({ path: 'test-results/snapback-mushroom.png' });

  // The button, on the ring that has no gap in the wall.
  await enter('fungal-ring');
  const btn = await page.evaluate(() => {
    const b = (window as any).__game.scene.getScene('Social').pocket.walkButton;
    return { x: b.x, y: b.y };
  });
  await tapGame(page, btn.x, btn.y);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.flashedMania)).toBe(false);
  await leavePocket(page);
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
    await advanceBeats(page);
  }
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').finaleButtons.length), { timeout: 20000 }).toBeGreaterThan(0);
  await page.evaluate(() => { (window as any).__game.scene.getScene('Social').run.vulnerability = 6; });
  await page.screenshot({ path: 'test-results/arena-fog-stair-finale.png' });
  await tapGame(page, 25 + 150 + 3 * 310, 720 - 92); // Work it out
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').pocket.flashedMania), { timeout: 10000 }).toBe(true);
  await leavePocket(page);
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
