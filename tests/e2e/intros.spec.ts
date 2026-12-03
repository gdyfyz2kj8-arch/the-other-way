import { test, expect, type Page } from '@playwright/test';

// The log prefers y=458 and grows upward. Its bottom stays above the wheel's top theme, near y=518.
const WHEEL_TOP = 518;
const DESKTOP = { width: 1440, height: 900 };
const GAME = { w: 1280, h: 720 };

// Longest given name in each country, and the longest "Family politics" line.
// tests/core/scenesdata.test.ts checks these still match the name list and rivalryReason.
const longestName: Record<string, string> = {
  ethiopia: 'Bethlehem', mexico: 'Juan Carlos', japan: 'Hiroshi',
  egypt: 'Shaimaa', philippines: 'Christian', vietnam: 'Phương',
};
const longestPolitics = 'Family politics: The mother has never forgiven the brother for selling the family car. Every kindness you show him, she files away.';

async function tapGame(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

/** Open a scene directly. The check is the log's wrap, not the walk to the door. */
async function openScene(page: Page, sceneId: string) {
  await page.evaluate((id) => {
    const game = (window as any).__game;
    game.scene.stop('Social');
    game.scene.stop('Explore');
    game.scene.start('Social', { sceneId: id });
  }, sceneId);
  await page.waitForFunction((id) => {
    const s = (window as any).__game.scene.getScene('Social');
    const inner = s?.logText?.list?.[1];
    return !!(s?.scene?.isActive() && s.run?.def?.id === id && inner?.text?.length > 10);
  }, sceneId, { timeout: 20000 });
  await page.waitForTimeout(400);
}

test('scene intros stay inside the log', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
    localStorage.setItem('tow-credits-seen', '1');
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 430, 600); // New game
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','))).toBe('CharacterSelect');
  await page.waitForTimeout(800);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','))).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('600 20px "Alegreya Sans"'))).toBe(true);

  await openScene(page, 'dinner');
  const measured = await page.evaluate(async ({ longest, politics }) => {
    const s = (window as any).__game.scene.getScene('Social');
    const inner = s.logText.list[1];
    const style = inner.style;
    const measure = (str: string, size: number, width: number) => {
      const t = s.add.text(-4000, -4000, str, {
        fontFamily: style.fontFamily,
        fontSize: `${size}px`,
        fontStyle: size === 20 ? '600' : style.fontStyle,
        align: 'center',
        wordWrap: { width },
      });
      const lines = t.getWrappedText(str) as string[];
      const height = t.height as number;
      t.destroy();
      return { lines: lines.length, height };
    };
    const packsUrl = '/src/data/packs.ts';
    const { availablePacks } = await import(/* @vite-ignore */ packsUrl);
    const countries: Record<string, {
      intros: Record<string, { lines: number; bottom: number; top: number }>;
      dinnerWithPolitics: { lines: number; bottom: number; top: number };
      fights: Record<string, { lines: number; bottom: number; top: number }>;
      ends: Record<string, number>;
      fast: { lines: number; bottom: number } | null;
    }> = {};
    for (const pack of availablePacks()) {
      const name = longest[pack.id];
      const scenes: Record<string, { intro: string; endLine: string; spec: { actions: number } }> = { ...pack.scenes };
      for (const h of pack.holidays) scenes[h.scene.id] = h.scene;
      const intros: Record<string, { lines: number; bottom: number; top: number }> = {};
      for (const [id, def] of Object.entries(scenes)) {
        if (!def.intro) continue;
        s.showLog('', def.intro);
        const b = s.logText.getBounds();
        intros[id] = { lines: s.logText.list[1].getWrappedText(def.intro).length, bottom: b.bottom, top: b.y };
      }
      s.showLog('', `${pack.scenes.dinner.intro}\n${politics}`);
      const dinnerBox = s.logText.getBounds();
      const dinnerLive = { lines: s.logText.list[1].getWrappedText(s.logText.list[1].text).length, bottom: dinnerBox.bottom, top: dinnerBox.y };
      const actions = pack.scenes.fight.spec.actions;
      const fights: Record<string, { lines: number; bottom: number; top: number }> = {};
      for (const [id, f] of Object.entries(pack.fights) as [string, { title: string; setup: (n: string) => string }][]) {
        const assembled = `${f.title}. ${f.setup(name)} The last of your ${actions} actions decides how it ends.`;
        s.showLog('', assembled);
        const fb = s.logText.getBounds();
        fights[id] = { lines: s.logText.list[1].getWrappedText(assembled).length, bottom: fb.bottom, top: fb.y };
      }
      const ends: Record<string, number> = {};
      for (const [id, def] of Object.entries(scenes)) {
        s.showLog('', def.endLine);
        ends[id] = s.logText.getBounds().bottom;
      }
      // The fast panel is 22px, wrapped at 680, and its buttons sit at y=430.
      const fast = pack.fast ? measure(pack.fast.prompt(name), 22, 680) : null;
      countries[pack.id] = {
        intros,
        dinnerWithPolitics: dinnerLive,
        fights,
        ends,
        fast: fast ? { lines: fast.lines, bottom: 160 + fast.height } : null,
      };
    }
    s.showLog('', s.run.def.intro);
    const log = s.logText.getBounds();
    return {
      wrapWidth: style.wordWrapWidth as number,
      fontSize: style.fontSize as string,
      countries,
      live: { top: log.y as number, bottom: log.bottom as number, text: s.logText.list[1].text as string },
    };
  }, { longest: longestName, politics: longestPolitics });

  expect(measured.wrapWidth).toBe(700);
  expect(measured.fontSize).toBe('20px');
  expect(Object.keys(measured.countries).sort()).toEqual(['egypt', 'ethiopia', 'japan', 'mexico', 'philippines', 'vietnam']);
    for (const [country, pack] of Object.entries(measured.countries)) {
    for (const [id, m] of Object.entries(pack.intros)) {
      expect(m.bottom, `${country} ${id} (${m.lines} lines)`).toBeLessThan(WHEEL_TOP);
      expect(m.top, `${country} ${id}`).toBeGreaterThan(280);
    }
    expect(pack.dinnerWithPolitics.bottom, `${country} dinner+politics`).toBeLessThan(WHEEL_TOP);
    expect(pack.dinnerWithPolitics.top, `${country} dinner+politics`).toBeGreaterThan(280);
    for (const [id, m] of Object.entries(pack.fights)) {
      expect(m.bottom, `${country} fight ${id} (${m.lines} lines)`).toBeLessThan(WHEEL_TOP);
      expect(m.top, `${country} fight ${id}`).toBeGreaterThan(280);
    }
    for (const [id, bottom] of Object.entries(pack.ends)) expect(bottom, `${country} end ${id}`).toBeLessThan(WHEEL_TOP);
    if (pack.fast) {
      expect(pack.fast.lines, country).toBeLessThanOrEqual(5);
      expect(pack.fast.bottom, country).toBeLessThan(390);
    }
  }
  expect(measured.live.text).not.toMatch(/Q\d+/);
  expect(measured.live.text).toContain('Shoes stay by the door');
  expect(measured.live.bottom).toBeLessThan(WHEEL_TOP);
  expect(measured.live.top).toBeGreaterThan(280);
  await page.locator('#game canvas').screenshot({ path: 'test-results/intro-dinner.png' });

  for (const id of ['coffee', 'wedding', 'fight']) {
    await openScene(page, id);
    const live = await page.evaluate(() => {
      const s = (window as any).__game.scene.getScene('Social');
      const b = s.logText.getBounds();
      const lines = (s.logText.list[1].getWrappedText(s.logText.list[1].text) as string[]).length;
      return { lines, top: b.y as number, bottom: b.bottom as number, text: s.logText.list[1].text as string };
    });
    expect(live.text, id).not.toMatch(/Q\d+/);
    expect(live.bottom, `${id} (${live.lines} lines)`).toBeLessThan(WHEEL_TOP);
    expect(live.top, id).toBeGreaterThan(280);
    await page.locator('#game canvas').screenshot({ path: `test-results/intro-${id}.png` });
  }
  expect(errors).toEqual([]);
});
