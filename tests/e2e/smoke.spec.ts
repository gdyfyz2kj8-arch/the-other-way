import { test, expect, type Page } from '@playwright/test';

// A laptop / desktop browser window
const DESKTOP = { width: 1440, height: 900 };
const GAME = { w: 1280, h: 720 };

async function tapGame(page: Page, gx: number, gy: number) {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const s = box.width / GAME.w;
  await page.mouse.click(box.x + gx * s, box.y + gy * s);
}

/** Where a move's button is, read from the scene itself (layouts change). */
async function tapMove(page: Page, move: string) {
  // Wait for the previous counter-action to finish (slow machines render slower).
  await expect.poll(() => page.evaluate(() => !(window as any).__game.scene.getScene('Social').busy), { timeout: 30000 }).toBe(true);
  // Moves live on a wheel: open the move's theme, wait for the bloom, then click the move.
  const pos = await page.evaluate((m) => (window as any).__game.scene.getScene('Social').revealMove(m), move);
  await page.waitForTimeout(350);
  await tapGame(page, pos.x, pos.y);
}

async function tapSeat(page: Page, id: string) {
  const pos = await page.evaluate((who) => (window as any).__game.scene.getScene('Social').seatOf(who), id);
  await tapGame(page, pos.x, pos.y);
}

/** Click or press Space through the move, the result, and on to the next challenge. */
async function advanceBeats(page: Page) {
  // A move can be several beats (the choice, the result, a misread, the reply).
  // Keep stepping until the wheel is free again. A fixed 40-poll cap gave up
  // while a beat was still armed on a loaded machine, and the next click waited forever.
  const start = Date.now();
  while (Date.now() - start < 20000) {
    const s = await page.evaluate(() => {
      const sc = (window as any).__game.scene.getScene('Social');
      return { busy: !!sc?.busy, armed: !!sc?.continueArmed, finale: sc?.finaleButtons?.length ?? 0 };
    });
    if (!s.busy || s.finale > 0) return;
    if (s.armed) { await page.keyboard.press('Space'); await page.waitForTimeout(50); }
    else await page.waitForTimeout(70);
  }
  const stuck = await page.evaluate(() => {
    const sc = (window as any).__game.scene.getScene('Social');
    return { busy: !!sc?.busy, armed: !!sc?.continueArmed, phase: sc?.phase, bubble: String(sc?.bubbleText ?? '').slice(0, 120) };
  });
  throw new Error(`beats did not finish: ${JSON.stringify(stuck)}`);
}

/** End of a scene: answer the confessional if the camera is rolling, then go back. */
async function leaveScene(page: Page, shot?: string) {
  const sc = () => page.evaluate(() => {
    const s = (window as any).__game.scene.getScene('Social');
    return { back: !!s.backButton?.active, booth: s.confessionalButtons?.some((b: any) => b.active) };
  });
  await expect.poll(async () => { const v = await sc(); return v.back || v.booth; }, { timeout: 60000 }).toBe(true);
  if ((await sc()).booth) {
    if (shot) await page.screenshot({ path: `test-results/${shot}` });
    const b = await page.evaluate(() => { const s = (window as any).__game.scene.getScene('Social'); return { x: s.confessionalButtons[0].x, y: s.confessionalButtons[0].y }; });
    await tapGame(page, b.x, b.y); // tell the truth
    await expect.poll(async () => (await sc()).back).toBe(true);
  }
  const back = await page.evaluate(() => { const s = (window as any).__game.scene.getScene('Social'); return { x: s.backButton.x, y: s.backButton.y }; });
  await tapGame(page, back.x, back.y); // Back to the compound
}

const activeScene = (page: Page) =>
  page.evaluate(() => (window as any).__game.scene.getScenes(true).map((s: any) => s.scene.key).join(','));

/** The first-time tips cover the screen; the other tests have seen them already. */
const skipTips = (ctx: import('@playwright/test').BrowserContext) => ctx.addInitScript(() => {
  localStorage.setItem('tow-tips-map', '1');
  localStorage.setItem('tow-tips-scene', '1');
  localStorage.setItem('tow-credits-seen', '1');
});

test('title → character select → compound → family dinner', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await skipTips(ctx);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/01-title.png' });

  await tapGame(page, 430, 600); // New game
  await page.waitForTimeout(400);
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/02-select.png' });

  await tapGame(page, 113, 286); // first card
  await tapGame(page, 1130, 34); // Fly to Addis
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/03-compound.png' });

  await tapGame(page, 120, 720 - 46); // open "Your secret"
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/03b-secret.png' });
  await tapGame(page, 640 + 240, 450); // Close
  await page.waitForTimeout(300);
  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([7, 3]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/04-dinner.png' });
  expect(await page.evaluate(() => (window as any).__game.scene.getScene('Social').run.def.id)).toBe('dinner');

  // Play the whole 6-action dinner: compliment the mother each time.
  for (let i = 0; i < 6; i++) {
    await tapMove(page, 'compliment');
    await tapSeat(page, 'mother');
    await advanceBeats(page);
    if (i === 0) await page.screenshot({ path: 'test-results/05-dinner-move.png' });
  }
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/06-dinner-end.png' });
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(save.log.filter((e: { kind: string }) => e.kind === 'counter').length).toBe(6); // one counter per action
  expect(save.week).toBe(2);

  // Back to the compound, then a coffee ceremony (7 actions) and a day at Merkato (7 actions).
  const playScene = async (tile: [number, number], move: string, who: string, actions: number, shot: string) => {
    await leaveScene(page);
    await expect.poll(() => activeScene(page)).toBe('Explore');
    await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
    await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
    await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/${shot}-start.png` });
    for (let i = 0; i < actions; i++) {
      await tapMove(page, move);
      await tapSeat(page, who);
      await advanceBeats(page);
    }
    await page.screenshot({ path: `test-results/${shot}-end.png` });
  };
  await playScene([2, 5], 'compliment', 'mother', 7, '07-coffee');
  await playScene([5, 10], 'ask-theirs', 'stranger', 7, '08-market');
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(after.week).toBe(4);
  expect(after.log.filter((e: { kind: string }) => e.kind === 'counter').length).toBe(6 + 7 + 7);
  expect(errors).toEqual([]);
});

test('fills a desktop window, with keyboard shortcuts', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await skipTips(ctx);
  const page = await ctx.newPage();
  await page.goto('/');
  await page.waitForTimeout(800);
  const box = (await page.locator('#game canvas').boundingBox())!;
  expect(box.width).toBeGreaterThan(1900); // 16:9 fills a 1080p screen edge to edge
  expect(box.height).toBeGreaterThan(1070);
  await page.keyboard.press('Space'); // any key begins
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/00-desktop-title.png' });
});

test("the elders' meeting, then a big fight that ends in a conflict style", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await skipTips(ctx);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 430, 600); // New game
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);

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
    await tapMove(page, 'defer');
    await tapSeat(page, 'elder');
    await advanceBeats(page);
  }
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/10-shimagle-end.png' });
  await leaveScene(page);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);

  // Week 6, approved: the first big fight. Be honest all night, then choose "Work it out".
  await page.evaluate(() => { const s = (window as any).__session.state; s.week = 6; s.flags.approved = true; });
  await go([6, 6]);
  await page.screenshot({ path: 'test-results/11-fight-start.png' });
  for (let i = 0; i < 8; i++) {
    await tapMove(page, 'share-true');
    await tapSeat(page, 'partner');
    await advanceBeats(page);
  }
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').finaleButtons.length), { timeout: 20000 }).toBeGreaterThan(0);

  await page.screenshot({ path: 'test-results/12-fight-finale.png' });
  await tapGame(page, 25 + 150 + 3 * 310, 720 - 92); // Work it out
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'test-results/13-fight-end.png' });
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('otw.save.v1')!));
  expect(st.flags.fights).toBe(1);
  expect(st.log.some((e: { kind: string }) => e.kind === 'big-fight')).toBe(true);
  expect(errors).toEqual([]);
});

test('wedding → married-life ask → confrontation → Tell-All', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await skipTips(ctx);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 430, 600); // New game
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  const ready = () => expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();

  const go = async (tile: [number, number]) => {
    await page.evaluate((t) => (window as any).__game.scene.getScene('Explore').walkTo(t), tile);
    await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
    await page.waitForTimeout(1500);
  };
  const play = async (n: number, move: string, who: string) => {
    for (let i = 0; i < n; i++) { await tapMove(page, move); await tapSeat(page, who); await advanceBeats(page); }
  };

  // The wedding (10 actions): defer to the grandfather.
  await page.evaluate(() => { const s = (window as any).__session.state; Object.assign(s, { week: 12 }); Object.assign(s.flags, { approved: true, fights: 1 }); s.partner.motive = 'money'; });
  await go([3, 7]);
  await page.screenshot({ path: 'test-results/14-wedding-start.png' });
  await play(10, 'defer', 'elder');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/15-wedding-end.png' });
  await expect.poll(() => page.evaluate(() => (window as any).__session.state.flags.married), { timeout: 60000 }).toBe(true);
  await leaveScene(page, '15b-confessional.png');
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();

  // A quiet week, then the partner asks for something. Ask questions.
  await tapGame(page, 1280 - 110, 720 - 116);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/16-scheme-ask.png' });
  await tapGame(page, 640, 440);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__session.state.log.some((e: { kind: string }) => e.kind === 'scheme'))).toBe(true);

  // The confrontation (10 actions): be honest, then accuse.
  await page.evaluate(() => { (window as any).__session.state.meters.suspicion = 85; }); // overwhelming evidence
  await go([8, 8]);
  await play(9, 'defer', 'partner');
  await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('Social').finaleButtons.length), { timeout: 20000 }).toBeGreaterThan(0);

  await page.screenshot({ path: 'test-results/17-verdict.png' });
  await page.evaluate(() => { (window as any).__session.state.meters.suspicion = 100; }); // the evidence is overwhelming
  await tapGame(page, 640 - 220, 720 - 90); // Accuse
  await page.waitForTimeout(1500);
  await expect.poll(() => page.evaluate(() => (window as any).__session.state.flags.exposed), { timeout: 60000 }).toBe(true);
  await leaveScene(page); // Back → straight to the Tell-All (exposed ends the run)
  await expect.poll(() => activeScene(page)).toBe('TellAll');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/18-tellall.png' });
  const hasChoice = await page.evaluate(() => (window as any).__game.scene.getScene('TellAll').lines.length === 0);
  if (hasChoice) { await tapGame(page, 640 + 220, 720 - 70); await page.waitForTimeout(500); } // "The show's writers"
  await page.screenshot({ path: 'test-results/18b-tellall-first-line.png' });
  for (let i = 0; i < 40; i++) { await tapGame(page, 640, 200); await page.waitForTimeout(80); }
  await page.screenshot({ path: 'test-results/19-verdict-screen.png' });
  expect(await page.evaluate(() => (window as any).__session.state.flags.ending)).toBe('wise-as-sheba');
  expect(errors).toEqual([]);
});

test('holidays, Amharic, the phrasebook, fasting, a cold war and a confessional', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  await skipTips(ctx);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForTimeout(800);
  await tapGame(page, 430, 600); // New game
  await expect.poll(() => activeScene(page)).toBe('CharacterSelect');
  await page.waitForTimeout(1200);
  await tapGame(page, 113, 286);
  await tapGame(page, 1130, 34);
  const ready = () => expect.poll(() => page.evaluate(() => !!(window as any).__game.scene.getScene('Explore').player?.active)).toBe(true);
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();
  const restartExplore = async () => {
    await page.evaluate(() => (window as any).__game.scene.getScene('Explore').scene.restart({}));
    await page.waitForTimeout(400);
    await ready();
    await page.waitForTimeout(600);
  };

  // Week 5: Meskel. A few words in the phrasebook.
  await page.evaluate(() => { const s = (window as any).__session.state; s.week = 5; s.phrasebook.push('ameseginalehu', 'tena-yistilign', 'betam-konjo'); });
  await restartExplore();
  await page.screenshot({ path: 'test-results/20-compound-meskel.png' });
  await tapGame(page, 120, 720 - 116); // Phrasebook
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/21-phrasebook.png' });
  await tapGame(page, 640, 500); // Close
  await page.waitForTimeout(300);

  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([9, 7]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__game.scene.getScene('Social').run.def.id)).toBe('meskel');
  await page.screenshot({ path: 'test-results/22-meskel-start.png' });
  await tapMove(page, 'speak');
  await tapSeat(page, 'partner');
  await advanceBeats(page);
  await page.screenshot({ path: 'test-results/23-amharic.png' });
  for (let i = 0; i < 7; i++) {
    await tapMove(page, i % 2 ? 'ask-theirs' : 'compliment');
    await tapSeat(page, 'mother');
    await advanceBeats(page);
  }
  await expect.poll(() => page.evaluate(() => !!(window as any).__session.state.flags['holiday:meskel']), { timeout: 60000 }).toBe(true);
  const afterMeskel = await page.evaluate(() => (window as any).__session.state);
  expect(afterMeskel.log.some((e: { kind: string }) => e.kind === 'word' || e.kind === 'word-blunder')).toBe(true);
  await leaveScene(page, '24-confessional.png');
  await expect.poll(() => activeScene(page)).toBe('Explore');
  await ready();

  // Week 29: the great fast begins.
  await page.evaluate(() => { (window as any).__session.state.week = 29; });
  await restartExplore();
  await page.screenshot({ path: 'test-results/25-fast.png' });
  await tapGame(page, 640 - 170, 430); // Fast with them
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).__session.state.flags.fasting)).toBe(true);

  // A cold war with the mother: it shows on the map and costs an action at dinner.
  await page.evaluate(() => { const s = (window as any).__session.state; s.week = 30; s.coldWars.push({ with: 'mother', weeksLeft: 3, since: 30 }); });
  await restartExplore();
  await page.screenshot({ path: 'test-results/26-cold-war-hud.png' });
  await page.evaluate(() => (window as any).__game.scene.getScene('Explore').walkTo([7, 3]));
  await expect.poll(() => activeScene(page), { timeout: 15000 }).toBe('Social');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/27-cold-war-dinner.png' });
  expect(await page.evaluate(() => (window as any).__game.scene.getScene('Social').run.ctx.ap)).toBe(5);
  await tapMove(page, 'share-true');
  await tapSeat(page, 'mother');
  await advanceBeats(page);
  await page.screenshot({ path: 'test-results/28-break-ice.png' });
  expect(errors).toEqual([]);
});
