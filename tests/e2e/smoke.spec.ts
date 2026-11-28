import { test, expect, type Page } from '@playwright/test';

// iPhone 17 Air-sized screen, held sideways
const LANDSCAPE = { width: 912, height: 420 };
const GAME = { w: 1280, h: 590 };

async function tapGame(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.touchscreen.tap(box.x + gx * s, box.y + gy * s);
}

const activeScene = (page: Page) =>
  page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','));

test('title → character select → compound → family dinner', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: LANDSCAPE, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/01-title.png' });

  await tapGame(page, 640, 300); // "Tap to begin"
  await page.waitForTimeout(300);
  await tapGame(page, 640, 500); // "Start a new life"
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/02-select.png' });

  await tapGame(page, 113, 286); // first card
  await tapGame(page, 1130, 34); // Fly to Addis
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/03-compound.png' });

  await tapGame(page, 120, 590 - 46); // open "Your secret"
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/03b-secret.png' });
  await tapGame(page, 640 + 240, 450); // Close
  await page.waitForTimeout(300);
  await tapGame(page, 300, 300); // tap somewhere on the map: must not freeze
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([7, 3]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/04-dinner.png' });

  // Play the whole 6-action dinner: compliment the mother each time.
  const bw = 198, gap = 10, left = (1280 - (bw * 6 + gap * 5)) / 2;
  const compliment = { x: left + bw / 2 + 2 * (bw + gap), y: 590 - 2 * 72 + 31 - 4 };
  for (let i = 0; i < 6; i++) {
    await tapGame(page, compliment.x, compliment.y);
    await tapGame(page, 640 - 130, 52);
    await page.waitForTimeout(1200); // the counter-action plays
    if (i === 0) await page.screenshot({ path: 'test-results/05-dinner-move.png' });
  }
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/06-dinner-end.png' });
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(save.log.filter((e: { kind: string }) => e.kind === 'counter').length).toBe(6); // one counter per action
  expect(save.week).toBe(2);

  // Back to the compound, then a coffee ceremony (7 actions) and a day at Merkato (7 actions).
  const row0 = 590 - 2 * 72 + 31 - 4;
  const col = (i: number) => left + bw / 2 + i * (bw + gap);
  const playScene = async (id: string, tile: [number, number], moveCol: number, target: [number, number], actions: number, shot: string) => {
    await tapGame(page, 640, 430); // Back to the compound
    await expect.poll(() => activeScene(page)).toBe('Explore');
    await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
    await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
    await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/${shot}-start.png` });
    for (let i = 0; i < actions; i++) {
      await tapGame(page, col(moveCol), row0);
      await tapGame(page, target[0], target[1]);
      await page.waitForTimeout(1200);
    }
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `test-results/${shot}-end.png` });
  };
  await playScene('coffee', [2, 5], 2, [640, 60], 7, '07-coffee'); // compliment the mother
  await playScene('market', [5, 10], 5, [640 + 340, 120], 7, '08-market'); // ask the stranger about theirs
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(after.week).toBe(4);
  expect(after.log.filter((e: { kind: string }) => e.kind === 'counter').length).toBe(6 + 7 + 7);
  expect(errors).toEqual([]);
});

test('portrait shows the turn-sideways overlay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 912 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('#rotate')).toBeVisible();
});

test("the elders' meeting, then a big fight that ends in a conflict style", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: LANDSCAPE, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 640, 300);
  await page.waitForTimeout(300);
  await tapGame(page, 640, 500);
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);

  const bw = 198, gap = 10, left = (1280 - (bw * 6 + gap * 5)) / 2;
  const col = (i: number) => left + bw / 2 + i * (bw + gap);
  const row0 = 590 - 2 * 72 + 31 - 4;
  const go = async (tile: [number, number]) => {
    await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
    await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
    await page.waitForTimeout(1500);
  };

  // Week 4: the elders meet. Defer to the grandfather all evening.
  await page.evaluate(() => { (window as any).__session.state.week = 4; });
  await go([10, 5]);
  await page.screenshot({ path: 'test-results/09-shimagle-start.png' });
  for (let i = 0; i < 8; i++) {
    await tapGame(page, col(2), row0); // Defer
    await tapGame(page, 510, 52); // the grandfather
    await page.waitForTimeout(1200);
  }
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/10-shimagle-end.png' });
  await tapGame(page, 640, 430);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);

  // Week 6, approved: the first big fight. Be honest all night, then choose "Work it out".
  await page.evaluate(() => { const s = (window as any).__session.state; s.week = 6; s.flags.approved = true; });
  await go([6, 6]);
  await page.screenshot({ path: 'test-results/11-fight-start.png' });
  for (let i = 0; i < 8; i++) {
    await tapGame(page, col(4), row0); // Be Honest
    await tapGame(page, 640, 90); // the partner
    await page.waitForTimeout(1200);
  }
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').finaleButtons.length), { timeout: 20000 }).toBeGreaterThan(0);

  await page.screenshot({ path: 'test-results/12-fight-finale.png' });
  await tapGame(page, 25 + 150 + 3 * 310, 590 - 92); // Work it out
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'test-results/13-fight-end.png' });
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(st.flags.fights).toBe(1);
  expect(st.log.some((e: { kind: string }) => e.kind === 'big-fight')).toBe(true);
  expect(errors).toEqual([]);
});

test('wedding → married-life ask → confrontation → Tell-All', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: LANDSCAPE, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 640, 300);
  await page.waitForTimeout(300);
  await tapGame(page, 640, 500);
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  const ready = () => expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();

  const bw = 198, gap = 10, left = (1280 - (bw * 6 + gap * 5)) / 2;
  const col = (i: number) => left + bw / 2 + i * (bw + gap);
  const row0 = 590 - 2 * 72 + 31 - 4;
  const go = async (tile: [number, number]) => {
    await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
    await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
    await page.waitForTimeout(1500);
  };
  const play = async (n: number, c: number, target: [number, number]) => {
    for (let i = 0; i < n; i++) { await tapGame(page, col(c), row0); await tapGame(page, ...target); await page.waitForTimeout(1200); }
  };

  // The wedding (10 actions): defer to the grandfather.
  await page.evaluate(() => { const s = (window as any).__session.state; Object.assign(s, { week: 12 }); Object.assign(s.flags, { approved: true, fights: 1 }); s.partner.motive = 'money'; });
  await go([3, 7]);
  await page.screenshot({ path: 'test-results/14-wedding-start.png' });
  await play(10, 3, [640 + 130, 52]);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/15-wedding-end.png' });
  expect(await page.evaluate(() => (window as any).__session.state.flags.married)).toBe(true);
  await tapGame(page, 640, 430);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();

  // A quiet week, then the partner asks for something. Ask questions.
  await tapGame(page, 1280 - 110, 590 - 116);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/16-scheme-ask.png' });
  await tapGame(page, 640, 440);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__session.state.log.some((e: { kind: string }) => e.kind === 'scheme'))).toBe(true);

  // The confrontation (10 actions): be honest, then accuse.
  await page.evaluate(() => { (window as any).__session.state.meters.suspicion = 60; });
  await go([8, 8]);
  await play(9, 3, [640, 90]);
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').finaleButtons.length), { timeout: 20000 }).toBeGreaterThan(0);

  await page.screenshot({ path: 'test-results/17-verdict.png' });
  await tapGame(page, 640 - 220, 590 - 90); // Accuse
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__session.state.flags.exposed)).toBe(true);
  await tapGame(page, 640, 430); // Back → straight to the Tell-All (exposed ends the run)
  await expect.poll(() => activeScene(page)).toBe('TellAll');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/18-tellall.png' });
  const hasChoice = await page.evaluate(() => (window as any).__game.scene.getScene('TellAll').lines.length === 0);
  if (hasChoice) { await tapGame(page, 640 + 220, 590 - 70); await page.waitForTimeout(500); } // "The show's writers"
  await page.screenshot({ path: 'test-results/18b-tellall-first-line.png' });
  for (let i = 0; i < 40; i++) { await tapGame(page, 640, 200); await page.waitForTimeout(80); }
  await page.screenshot({ path: 'test-results/19-verdict-screen.png' });
  expect(await page.evaluate(() => (window as any).__session.state.flags.ending)).toBe('wise-as-sheba');
  expect(errors).toEqual([]);
});
