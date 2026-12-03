import { test, expect, type Page } from '@playwright/test';

// The log is 19px Alegreya Sans, wrapped at 1120px, centred at y=392.
// Four lines end near y=448. The wheel's top theme starts near y=509.
const LOG_Y = 392;
const LOG_BOTTOM_MAX = 500;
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
    return !!(s?.scene?.isActive() && s.run?.def?.id === id && s.logText?.text?.length > 10);
  }, sceneId, { timeout: 20000 });
  await page.waitForTimeout(400);
}

test('scene intros stay inside the log', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await ctx.addInitScript(() => {
    localStorage.setItem('tow-tips-map', '1');
    localStorage.setItem('tow-tips-scene', '1');
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 640, 300);
  await page.waitForTimeout(300);
  await tapGame(page, 640, 630);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','))).toBe('CharacterSelect');
  await page.waitForTimeout(800);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','))).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('19px "Alegreya Sans"'))).toBe(true);

  await openScene(page, 'dinner');
  const measured = await page.evaluate(async ({ longest, politics }) => {
    const s = (window as any).__game.scene.getScene('Social');
    const style = s.logText.style;
    const measure = (str: string, size: number, width: number) => {
      const t = s.add.text(-4000, -4000, str, {
        fontFamily: style.fontFamily,
        fontSize: `${size}px`,
        align: 'center',
        wordWrap: { width },
        padding: size === 19 ? { x: 14, y: 8 } : { x: 0, y: 0 },
      });
      const lines = t.getWrappedText(str) as string[];
      const height = t.height as number;
      t.destroy();
      return { lines: lines.length, height };
    };
    const { availablePacks } = await import('/src/data/packs.ts');
    const countries: Record<string, {
      intros: Record<string, { lines: number; bottom: number }>;
      dinnerWithPolitics: { lines: number; bottom: number };
      fights: Record<string, { lines: number; bottom: number }>;
      ends: Record<string, number>;
      fast: { lines: number; bottom: number } | null;
    }> = {};
    for (const pack of availablePacks()) {
      const name = longest[pack.id];
      const scenes: Record<string, { intro: string; endLine: string; spec: { actions: number } }> = { ...pack.scenes };
      for (const h of pack.holidays) scenes[h.scene.id] = h.scene;
      const intros: Record<string, { lines: number; bottom: number }> = {};
      for (const [id, def] of Object.entries(scenes)) {
        if (!def.intro) continue;
        const m = measure(def.intro, 19, style.wordWrapWidth);
        intros[id] = { lines: m.lines, bottom: 392 + m.height / 2 };
      }
      const dinnerLive = measure(`${pack.scenes.dinner.intro}\n${politics}`, 19, style.wordWrapWidth);
      const actions = pack.scenes.fight.spec.actions;
      const fights: Record<string, { lines: number; bottom: number }> = {};
      for (const [id, f] of Object.entries(pack.fights) as [string, { title: string; setup: (n: string) => string }][]) {
        const assembled = `${f.title}. ${f.setup(name)} The last of your ${actions} actions decides how it ends.`;
        const m = measure(assembled, 19, style.wordWrapWidth);
        fights[id] = { lines: m.lines, bottom: 392 + m.height / 2 };
      }
      const ends: Record<string, number> = {};
      for (const [id, def] of Object.entries(scenes)) ends[id] = measure(def.endLine, 19, style.wordWrapWidth).lines;
      // The fast panel is 22px, wrapped at 680, and its buttons sit at y=430.
      const fast = pack.fast ? measure(pack.fast.prompt(name), 22, 680) : null;
      countries[pack.id] = {
        intros,
        dinnerWithPolitics: { lines: dinnerLive.lines, bottom: 392 + dinnerLive.height / 2 },
        fights,
        ends,
        fast: fast ? { lines: fast.lines, bottom: 160 + fast.height } : null,
      };
    }
    const log = s.logText.getBounds();
    return {
      wrapWidth: style.wordWrapWidth as number,
      fontSize: style.fontSize as string,
      countries,
      live: { top: log.y as number, bottom: log.bottom as number, text: s.logText.text as string },
    };
  }, { longest: longestName, politics: longestPolitics });

  expect(measured.wrapWidth).toBe(1120);
  expect(measured.fontSize).toBe('19px');
  expect(Object.keys(measured.countries).sort()).toEqual(['egypt', 'ethiopia', 'japan', 'mexico', 'philippines', 'vietnam']);
  for (const [country, pack] of Object.entries(measured.countries)) {
    expect(pack.intros.dinner.lines, country).toBeLessThanOrEqual(3);
    for (const [id, m] of Object.entries(pack.intros)) {
      expect(m.lines, `${country} ${id}`).toBeLessThanOrEqual(id === 'dinner' ? 3 : 4);
      expect(m.bottom, `${country} ${id}`).toBeLessThan(LOG_BOTTOM_MAX);
      expect(m.bottom, `${country} ${id}`).toBeGreaterThan(LOG_Y);
    }
    expect(pack.dinnerWithPolitics.bottom, country).toBeLessThan(LOG_BOTTOM_MAX);
    for (const [id, m] of Object.entries(pack.fights)) {
      expect(m.lines, `${country} fight ${id}`).toBeLessThanOrEqual(4);
      expect(m.bottom, `${country} fight ${id}`).toBeLessThan(LOG_BOTTOM_MAX);
    }
    for (const [id, lines] of Object.entries(pack.ends)) expect(lines, `${country} end ${id}`).toBeLessThanOrEqual(2);
    if (pack.fast) {
      expect(pack.fast.lines, country).toBeLessThanOrEqual(5);
      expect(pack.fast.bottom, country).toBeLessThan(390);
    }
  }
  expect(measured.live.text).not.toMatch(/Q\d+/);
  expect(measured.live.bottom).toBeLessThan(LOG_BOTTOM_MAX);
  expect(measured.live.top).toBeGreaterThan(300);
  await page.locator('#game canvas').screenshot({ path: 'test-results/intro-dinner.png' });

  for (const id of ['coffee', 'wedding', 'fight']) {
    await openScene(page, id);
    const live = await page.evaluate(() => {
      const s = (window as any).__game.scene.getScene('Social');
      const b = s.logText.getBounds();
      const lines = (s.logText.getWrappedText(s.logText.text) as string[]).length;
      return { lines, top: b.y as number, bottom: b.bottom as number, text: s.logText.text as string };
    });
    expect(live.text, id).not.toMatch(/Q\d+/);
    expect(live.lines, id).toBeLessThanOrEqual(4);
    expect(live.bottom, id).toBeLessThan(LOG_BOTTOM_MAX);
    expect(live.top, id).toBeGreaterThan(300);
    await page.locator('#game canvas').screenshot({ path: `test-results/intro-${id}.png` });
  }
  expect(errors).toEqual([]);
});
