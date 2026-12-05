import { test, expect, type Page } from '@playwright/test';

const GAME = { w: 1280, h: 720 };

async function tap(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

test('Meskel bubbles stay on screen for all four people', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
    localStorage.setItem('tow-credits-seen', '1');
  });
  const page = await ctx.newPage();
  await page.goto('/?week=5&country=ethiopia&seed=4640&debug=1');
  await page.waitForSelector('#game canvas');
  await expect.poll(() => page.evaluate(() => {
    const scenes = (window as any).__game?.scene?.getScenes(true) ?? [];
    return scenes.some((s: any) => s.scene.key === 'Explore' && s.player?.active);
  }), { timeout: 20000 }).toBe(true);

  await page.evaluate(() => {
    const explore = (window as any).__game.scene.getScene('Explore');
    const spot = explore.pack.map.hotspots.find((h: { scene: string }) => h.scene === 'holiday');
    explore.walkTo(spot.tile);
  });
  await expect.poll(() => page.evaluate(() => {
    const social = (window as any).__game.scene.getScene('Social');
    return social?.run?.def?.id ?? '';
  }), { timeout: 20000 }).toBe('meskel');

  const names = await page.evaluate(() => {
    const social = (window as any).__game.scene.getScene('Social');
    return social.ctx.actors.map((a: { id: string; name: string }) => ({ id: a.id, name: a.name }));
  });
  expect(names.map((n: { name: string }) => n.name).sort()).toEqual(['Biruk', 'Mikias', 'Rahel', 'Yared']);

  for (const person of names) {
    const rect = await page.evaluate((id: string) => {
      const social = (window as any).__game.scene.getScene('Social');
      social.showSpeech(id, 'The fire is up.', 'What do you say to that?', null, true);
      const r = social.bubbleRect;
      const pos = social.seatOf(id);
      const head = pos ? { x: pos.x - 48, y: pos.y - 50, w: 96, h: 110 } : null;
      return r ? { x: r.x, y: r.y, w: r.w, h: r.h, text: social.bubbleText, head } : null;
    }, person.id);
    expect(rect, person.name).toBeTruthy();
    expect(rect!.x, person.name).toBeGreaterThanOrEqual(8);
    expect(rect!.y, person.name).toBeGreaterThanOrEqual(8);
    expect(rect!.x + rect!.w, person.name).toBeLessThanOrEqual(1272);
    expect(rect!.y + rect!.h + 16, person.name).toBeLessThanOrEqual(400);
    const note = { x: 760, y: 0, w: 520, h: 120 };
    const hits = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    expect(hits(rect!, note), person.name).toBe(false);
    expect(rect!.head && hits(rect!, rect!.head), `${person.name} bubble covers their face`).toBe(false);
    expect(rect!.text).toContain(person.name);
  }
  await page.locator('#game canvas').screenshot({ path: '/opt/cursor/artifacts/after/meskel-bubbles.png' });
  await tap(page, 640, 400);
});
