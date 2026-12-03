import { test, expect, type Page } from '@playwright/test';

const DESKTOP = { width: 1440, height: 900 };

const activeScene = (page: Page) =>
  page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','));

/** Canvas text, including text inside containers (the debug panel). */
function canvasText(page: Page, sceneKey: string) {
  return page.evaluate((key) => {
    const scene = (window as any).__game.scene.getScene(key);
    const out: string[] = [];
    const walk = (obj: any) => {
      if (obj && typeof obj.text === 'string') out.push(obj.text);
      if (obj?.list) obj.list.forEach(walk);
    };
    scene?.children?.list?.forEach(walk);
    return out.join('\n');
  }, sceneKey);
}

test('?week=12&country=ethiopia opens the wedding and leaves the real save alone', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
    localStorage.setItem('otw.save.v1', '{"v":1,"marker":"real-player"}');
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?week=12&country=ethiopia&seed=7');
  await expect.poll(() => activeScene(page), { timeout: 20000 }).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  const seeded = await page.evaluate(() => {
    const s = (window as any).__session.state;
    return { week: s.week, country: s.country, debug: (window as any).__session.debug, approved: s.flags.approved, married: !!s.flags.married };
  });
  expect(seeded).toEqual({ week: 12, country: 'ethiopia', debug: true, approved: true, married: false });
  expect(await canvasText(page, 'Explore')).toContain('Debug · week 12');
  await page.screenshot({ path: 'test-results/debug-explore.png' });

  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([3, 7]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
  await page.waitForTimeout(800);
  const sceneId = await page.evaluate(() => (window as any).__game.scene.getScene('Social').run.def.id);
  expect(sceneId).toBe('wedding');
  expect(await canvasText(page, 'Social')).toContain('Debug · week 12');
  await page.screenshot({ path: 'test-results/debug-wedding.png' });

  expect(await page.evaluate(() => localStorage.getItem('otw.save.v1'))).toBe('{"v":1,"marker":"real-player"}');
  expect(errors).toEqual([]);
  await ctx.close();
});
