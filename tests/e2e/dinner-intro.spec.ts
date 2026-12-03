import { test, expect } from '@playwright/test';

test('the longest dinner intro stays above the wheel', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
    localStorage.setItem('tow-credits-seen', '1');
  });
  const page = await ctx.newPage();
  await page.goto('/?week=1&country=egypt&seed=1&debug=1');
  await page.waitForSelector('#game canvas');
  await expect.poll(() => page.evaluate(() => {
    const scenes = (window as any).__game?.scene?.getScenes(true) ?? [];
    return scenes.some((s: any) => s.scene.key === 'Explore' && s.player?.active);
  })).toBe(true);
  await page.evaluate(() => {
    const explore = (window as any).__game.scene.getScene('Explore');
    const spot = explore.pack.map.hotspots.find((h: { scene: string }) => h.scene === 'dinner');
    explore.enterSpot = spot;
    explore.walkTo(spot.tile, true);
  });
  const readPlate = () => page.evaluate(() => {
    const social = (window as any).__game.scene.getScene('Social');
    const log = social?.logText;
    const head = social?.logHead;
    const bodyObj = log?.list?.find((o: { text?: string; style?: { fontSize?: string; fontStyle?: string; wordWrapWidth?: number } }) => typeof o.text === 'string' && o.text.length > 20);
    const wheel = social?.wheel?.root;
    return {
      text: String(bodyObj?.text ?? ''),
      fontSize: bodyObj?.style?.fontSize ?? '',
      fontStyle: String(bodyObj?.style?.fontStyle ?? ''),
      wrap: bodyObj?.style?.wordWrapWidth ?? 0,
      top: log ? log.y - log.height : 0,
      bottom: log ? log.y : 0,
      headTop: head ? head.y - head.height : 0,
      wheelVisible: !!wheel?.visible,
      wheelTop: wheel ? wheel.y - 104 : 9999,
    };
  });
  await expect.poll(async () => (await readPlate()).text, { timeout: 20000 }).toContain('Everyone will answer back.');
  const plate = await readPlate();
  expect(plate.text).toContain('Everyone will answer back.');
  expect(plate.text).toContain('Family politics:');
  expect(plate.fontSize).toBe('20px');
  expect(plate.fontStyle).toMatch(/700|bold/);
  expect(plate.wrap).toBe(700);
  expect(plate.headTop).toBeGreaterThanOrEqual(8);
  expect(plate.top).toBeGreaterThanOrEqual(8);
  expect(plate.bottom).toBeLessThanOrEqual(512);
  expect(plate.wheelVisible).toBe(false);
  expect(plate.bottom).toBeLessThanOrEqual(plate.wheelTop);
  await page.locator('#game canvas').screenshot({ path: '/opt/cursor/artifacts/after/round4-egypt-intro.png' });
});
