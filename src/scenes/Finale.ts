import Phaser from 'phaser';
import { W, H, button, plateText, paperPanel, text, loadFace, loadBody, HAND, DISPLAY, DUSK_INK } from '../ui/kit';
import type { Tone } from '../ui/ink';
import { clearSavedRun, session } from '../game';
import { portraitColors } from '../core/faces';
import { makeRng } from '../core/rng';
import { collectArtBanana, readStoredBananas } from '../core/bananas';
import { artById, artUrl } from '../data/gallery';
import { coupleKey, endingOf, finaleRoute, loadPark, parkCast, placeName, rememberCouple, type ParkCouple } from '../core/park';
import type { Character } from '../core/characters';
import {
  BANANA_AT, ENDING_TIMING, GAME_OVER_LINE, MUSHROOMS, PATH_THEM, PATH_YOU, SIGN_DEMENTIA, SIGN_MANIA,
  SLOTS, SPINE_ENTRY, TEASER_MUSHROOMS, forkGround, iso, mazeWalls, mazeWater, parkGround, rightWorld, teaserWalls,
  type MushroomKind, type Tile,
} from '../art/finaleMap';
import {
  ENDING_KEYS, GROUND, bakeBananaStandIn, bakeClasp, bakeEndingArt, bakeSeatedPair, paintDiamond,
} from '../ui/endingArt';

type Who = Pick<Character, 'name' | 'faceSeed' | 'gender' | 'region'>;
type MazeBeat = 'frame1' | 'apart' | 'wade' | 'fade' | 'over';

const DEMO_A: Who = { name: 'You', faceSeed: 4, gender: 'f', region: 'any' };
const DEMO_B: Who = { name: 'Them', faceSeed: 11, gender: 'm', region: 'east-africa' };

/** Wide maze. 1.08 puts about 1140px of map between the exits; 0.85 left them near 940. */
const WIDE_ZOOM = 1.08;
const WIDE_AT = { x: 320, y: 280 };
/** A short step past the last path tile, still on that exit, not the screen edge. */
const EXIT_STEP = 16;

interface Follow {
  g: Phaser.GameObjects.Graphics;
  pos: () => { x: number; y: number };
}

/**
 * The fork, the mushroom park, and the two swamp mazes.
 * The game picks the path. Art is the baked textures in endingArt.ts.
 */
export class Finale extends Phaser.Scene {
  phase: 'visit' | 'fork' | 'park' | 'maze' | 'settled' | 'over' = 'visit';
  couplesShown = 0;

  private props: Phaser.GameObjects.GameObject[] = [];
  private masks: Follow[] = [];
  private clasp?: Phaser.GameObjects.Image;
  private you?: Phaser.GameObjects.Container;
  private them?: Phaser.GameObjects.Container;
  private lanterns: { x: number; y: number; a: Phaser.GameObjects.Image; b: Phaser.GameObjects.Image; phase: number }[] = [];
  private halos: Phaser.GameObjects.Image[] = [];
  private skipped = false;
  private done = false;
  private pressedAt = 0;
  private bananaDown = false;
  private veil?: Phaser.GameObjects.Image;

  constructor() { super('Finale'); }

  async create(data: { play?: boolean; visit?: boolean; view?: string } = {}) {
    this.props = [];
    this.masks = [];
    this.lanterns = [];
    this.halos = [];
    this.skipped = false;
    this.done = false;
    this.clasp = undefined;
    this.you = undefined;
    this.them = undefined;
    this.uiCam();
    bakeEndingArt(this);
    const a = session.state?.player ?? DEMO_A;
    const b = session.state?.partner ?? DEMO_B;
    const view = data.view ?? (data.play ? 'fork' : 'park');
    if (data.play && !data.view) {
      const st = session.state;
      if (!st) return this.scene.start('Title');
      await this.showFork(st.player, st.partner, true);
      this.bindSkip();
      await this.play(st);
      return;
    }
    if (view === 'fork') await this.showFork(a, b, false);
    else if (view === 'frame1' || view === 'apart' || view === 'wade' || view === 'fade') await this.showMaze(a, b, view);
    else if (view === 'over') { await this.showMaze(a, b, 'over'); this.card(true); }
    else if (view === 'settle') {
      await this.showPark(true);
      this.uiLine(W / 2, H - 48, 'A fair year, and you kept showing up. You’re going to be okay.', 18, 'day');
    }
    else await this.showPark(false);
    this.phase = view === 'park' || view === 'settle' || data.visit ? 'visit' : view === 'over' ? 'over' : view === 'fork' ? 'fork' : 'maze';
  }

  update(_t: number, dt: number) {
    const time = this.time.now;
    for (const m of this.masks) if (m.g.active) {
      const p = m.pos();
      m.g.setPosition(p.x, p.y);
    }
    if (this.clasp?.active && this.you?.active && this.them?.active) {
      this.clasp.setPosition((this.you.x + this.them.x) / 2, (this.you.y + this.them.y) / 2 - 36);
    }
    const bob = Math.sin(time / 3200) * 2;
    this.halos.forEach((h, i) => { if (h.active) h.y = (h.getData('base') as number) + bob * (i % 2 ? 1 : -1); });
    for (const L of this.lanterns) {
      const a = (time / 6000) * Math.PI * 2 + L.phase;
      L.a.setPosition(L.x + Math.cos(a) * 12, L.y + Math.sin(a) * 6);
      L.b.setPosition(L.x + Math.cos(a + Math.PI) * 12, L.y + Math.sin(a + Math.PI) * 6);
    }
    if (this.pressedAt && !this.done && time - this.pressedAt >= ENDING_TIMING.skipHold) this.skipped = true;
    void dt;
  }

  private async play(st: NonNullable<typeof session.state>) {
    const ending = endingOf(st);
    const route = finaleRoute(ending);
    this.phase = 'fork';
    await this.hold(ENDING_TIMING.beat + ENDING_TIMING.rejoinHold);
    if (this.skipped) return this.land(st, route);
    if (route === 'park') this.dim('right');
    else this.dim('left');
    await this.hold(ENDING_TIMING.dimSide);
    await this.land(st, route);
  }

  private async land(st: NonNullable<typeof session.state>, route: ReturnType<typeof finaleRoute>) {
    if (this.done) return;
    this.clearProps();
    if (route === 'park') {
      rememberCouple(st);
      await this.showPark(true);
      this.phase = 'settled';
      const line = loadPark().couples.find((c) => c.id === coupleKey(st))?.line ?? 'You’re going to be okay.';
      this.uiLine(W / 2, H - 48, line, 18, 'day');
      this.hit(W / 2, H - 120, 200, 48, 'Title', () => this.scene.start('Title'));
      this.done = true;
      return;
    }
    await this.showMaze(st.player, st.partner, 'frame1');
    this.phase = 'maze';
    await this.wade(route === 'split');
    if (!this.done) this.card();
  }

  private async showFork(a: Who, b: Who, live: boolean) {
    this.cameras.main.setZoom(1);
    this.cameras.main.centerOn(0, 560);
    this.sky(ENDING_KEYS.skyFork);
    const ground = this.track(this.add.graphics()).setDepth(-100000);
    for (const t of forkGround()) {
      const p = iso(t.tx, t.ty);
      const fill = t.kind === 'path' ? GROUND.path : t.kind === 'grass' ? GROUND.grass : GROUND.marsh;
      const dots = t.kind === 'path' ? GROUND.pathDot : t.kind === 'grass' ? GROUND.grassDot : GROUND.ripple;
      paintDiamond(ground, p.x, p.y, fill, t.tx * 7 + t.ty * 13 + 1, t.kind === 'marsh' ? 0.6 : 0.35, dots);
    }
    for (const w of teaserWalls()) this.wall(w);
    for (const m of TEASER_MUSHROOMS) this.mushroom(m.tx, m.ty, m.kind, m.seed);
    const cast = parkCast(loadPark().couples);
    for (let i = 0; i < Math.min(2, cast.seated.length); i++) this.seat(cast.seated[i], { tx: 3.4 + i * 1.3, ty: 9.2 });
    const start = iso(11, 11);
    this.you = await this.token(a, start.x - 18, start.y, 0.72);
    this.them = await this.token(b, start.x + 18, start.y, 0.72);
    this.hands(a, b);
    this.sign(iso(6.2, 8.6), SIGN_MANIA);
    this.sign(iso(9.2, 8.2), SIGN_DEMENTIA);
    this.fogAt(iso(9, 4), 4);
    this.uiLine(16, 14, 'The Fork', 26, 'day', 0, 0, { fontFamily: DISPLAY });
    this.uiLine(16, 50, 'Final week. The year chooses.', 15, 'day', 0, 0, { fontStyle: 'italic' });
    this.uiLine(W / 2, H - 36, 'The host has stepped away. Two ways on.', 20, 'day', 0.5, 0.5, { fontStyle: 'italic' });
    if (!live) this.back();
    const mania = iso(4, 9);
    this.motes(mania.x, mania.y, 700, 340, 18, 0xffffff, { min: -16, max: -6 }, 340);
  }

  private async showPark(arriving: boolean) {
    this.cameras.main.setZoom(0.8);
    this.cameras.main.centerOn(0, 400);
    this.sky(ENDING_KEYS.skyPark);
    const ground = this.track(this.add.graphics()).setDepth(-100000);
    for (const t of parkGround()) {
      const p = iso(t.tx, t.ty);
      paintDiamond(ground, p.x, p.y, t.kind === 'path' ? GROUND.path : GROUND.grass, t.tx * 7 + t.ty * 13, t.kind === 'path' ? 0 : 0.35, t.kind === 'path' ? GROUND.pathDot : GROUND.grassDot);
    }
    this.flowers(ground);
    this.haze();
    for (const m of MUSHROOMS) this.mushroom(m.tx, m.ty, m.kind, m.seed);
    const cast = parkCast(loadPark().couples);
    this.couplesShown = cast.seated.length;
    cast.seated.forEach((c, i) => this.seat(c, SLOTS[i % SLOTS.length], i === 0 && arriving));
    cast.lanterns.forEach((c, i) => this.lantern(c, MUSHROOMS[i % MUSHROOMS.length]));
    await this.banana();
    this.uiLine(16, 14, 'Mania', 28, 'day', 0, 0, { fontFamily: DISPLAY });
    this.uiLine(16, 52, cast.seated.length ? 'Couples who made it.' : 'No one has settled here yet.', 15, 'day', 0, 0, { fontStyle: 'italic' });
    if (!cast.seated.length) {
      this.uiLine(W / 2, H - 48, 'When a year ends well, the couple walks in. They’re going to be okay.', 18, 'day');
    }
    if (cast.more) this.uiLine(W - 120, H - 36, `and ${cast.more} more`, 18, 'day', 0.5, 0.5, { fontFamily: HAND });
    if (!arriving) this.back();
    this.motes(0, 380, 900, 420, 40, 0xffffff, { min: -18, max: -8 }, 160);
  }

  private async showMaze(a: Who, b: Who, mode: MazeBeat) {
    const entry = iso(SPINE_ENTRY.tx, SPINE_ENTRY.ty);
    const wide = mode === 'wade' || mode === 'fade' || mode === 'over';
    this.cameras.main.setZoom(wide ? WIDE_ZOOM : 1);
    this.cameras.main.centerOn(wide ? WIDE_AT.x : entry.x, wide ? WIDE_AT.y : entry.y - 20);
    this.sky(ENDING_KEYS.skyMaze);
    const ground = this.track(this.add.graphics()).setDepth(-100000);
    for (const t of mazeWater()) {
      const p = iso(t.tx, t.ty);
      const deep = t.tx === 7 || (t.tx + t.ty) % 4 === 0;
      paintDiamond(ground, p.x, p.y, deep ? GROUND.waterDeep : GROUND.water, t.tx * 7 + t.ty * 13, 0.6, GROUND.ripple);
    }
    for (const w of mazeWalls()) this.wall(w);
    this.canal();
    const youAt = this.mazeSpot('you', mode);
    const themAt = this.mazeSpot('them', mode);
    this.you = await this.token(a, youAt.x, youAt.y, 0.7);
    this.them = await this.token(b, themAt.x, themAt.y, 0.7);
    this.waterline(this.you);
    this.waterline(this.them);
    if (mode === 'fade') {
      this.you.setAlpha(0.45);
      this.them.setAlpha(0.45);
    }
    if (mode === 'over') {
      this.you.setAlpha(0);
      this.them.setAlpha(0);
    }
    if (mode === 'frame1') this.hands(a, b);
    this.fog();
    this.showVeil(mode === 'fade' || mode === 'over' ? 0.85 : 0.4);
    if (mode !== 'over') {
      this.uiLine(16, 14, 'Dementia', 28, 'dusk', 0, 0, { fontFamily: DISPLAY });
      this.uiLine(16, 52, 'Final week', 15, 'dusk', 0, 0, { fontStyle: 'italic' });
      const line = mode === 'frame1' ? 'You hold on. For one more breath.'
        : mode === 'apart' ? 'You let go. Each of you takes a maze.'
        : mode === 'fade' ? 'The map ends.'
        : 'You wade. The maze keeps turning.';
      this.uiLine(W / 2, H - 36, line, 20, 'dusk');
    }
    this.motes(256, 320, 980, 420, 14, 0x9fd6cf, { min: -6, max: 0 }, 500);
  }

  private mazePaths() {
    return {
      yours: PATH_YOU.map((t) => iso(t.tx, t.ty)),
      theirs: PATH_THEM.map((t) => iso(rightWorld(t).tx, t.ty)),
    };
  }

  /** Last path tile, plus a short step onward so the fade happens at the exit. */
  private exitAt(who: 'you' | 'them') {
    const { yours, theirs } = this.mazePaths();
    const last = (who === 'you' ? yours : theirs)[who === 'you' ? yours.length - 1 : theirs.length - 1];
    const onTile = { x: last.x, y: last.y + 28 };
    return who === 'you'
      ? { x: onTile.x - EXIT_STEP, y: onTile.y }
      : { x: onTile.x + EXIT_STEP, y: onTile.y };
  }

  private mazeSpot(who: 'you' | 'them', mode: MazeBeat) {
    const { yours, theirs } = this.mazePaths();
    const path = who === 'you' ? yours : theirs;
    if (mode === 'frame1') {
      const entry = iso(SPINE_ENTRY.tx, SPINE_ENTRY.ty);
      return { x: entry.x + (who === 'you' ? -14 : 14), y: entry.y + 6 };
    }
    if (mode === 'apart') return path[0];
    if (mode === 'wade') return path[Math.floor(path.length / 2)];
    return this.exitAt(who);
  }

  private async wade(split: boolean) {
    const { yours } = this.mazePaths();
    const theirs = split ? this.mazePaths().theirs : yours;
    this.clasp?.setAlpha(0);
    if (split && this.you && this.them) {
      await Promise.all([
        this.move(this.you, yours[0].x, yours[0].y, ENDING_TIMING.pullApart),
        this.move(this.them, theirs[0].x, theirs[0].y, ENDING_TIMING.pullApart),
      ]);
    }
    this.cameras.main.zoomTo(WIDE_ZOOM, ENDING_TIMING.camera, 'Sine.InOut');
    this.cameras.main.pan(WIDE_AT.x, WIDE_AT.y, ENDING_TIMING.camera, 'Sine.InOut');
    const steps = Math.max(yours.length, theirs.length);
    for (let i = 0; i < steps; i++) {
      if (this.skipped || !this.you || !this.them) return;
      if (i === 3) await this.hold(ENDING_TIMING.lostLook);
      const y = yours[Math.min(i, yours.length - 1)];
      const t = theirs[Math.min(i, theirs.length - 1)];
      await Promise.all([
        this.move(this.you, y.x, y.y, 420),
        this.move(this.them, t.x + (split ? 0 : 22), t.y + (split ? 0 : 8), 420),
      ]);
    }
    if (this.skipped || !this.you || !this.them) return;
    this.showVeil(0.85);
    const youAt = this.exitAt('you');
    const themAt = split ? this.exitAt('them') : { x: this.them.x + EXIT_STEP, y: this.them.y };
    this.tweens.add({ targets: this.you, alpha: 0, duration: ENDING_TIMING.fadeOff, ease: 'Sine.In' });
    const lead = this.move(this.you, youAt.x, youAt.y, ENDING_TIMING.fadeOff);
    const follow = (async () => {
      await this.hold(300);
      if (this.skipped || !this.them) return;
      this.tweens.add({ targets: this.them, alpha: 0, duration: ENDING_TIMING.fadeOff, ease: 'Sine.In' });
      await this.move(this.them, themAt.x, themAt.y, ENDING_TIMING.fadeOff);
    })();
    await Promise.all([lead, follow]);
    await this.hold(200);
  }

  private card(immediate = false) {
    if (this.done) return;
    this.done = true;
    this.phase = 'over';
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x08101a, 0.59).setDepth(170000);
    this.track(dim, 'ui');
    const g = this.add.graphics().setDepth(180000);
    paperPanel(g, W / 2 - 260, H / 2 - 140, 520, 260, 22, 'dusk');
    g.lineStyle(1, 0xebc23a, 1).strokeRoundedRect(W / 2 - 252, H / 2 - 132, 504, 244, 16);
    this.track(g, 'ui');
    const title = this.track(text(this, W / 2, H / 2 - 78, 'Game over', 48, DUSK_INK, { fontFamily: DISPLAY }).setOrigin(0.5), 'ui').setDepth(190000);
    const line = this.track(text(this, W / 2, H / 2 - 20, GAME_OVER_LINE, 20, DUSK_INK, { fontStyle: 'italic', align: 'center', wordWrap: { width: 460 } }).setOrigin(0.5), 'ui').setDepth(190000);
    if (!immediate) {
      title.setAlpha(0);
      line.setAlpha(0);
      this.tweens.add({ targets: [g, title, line], alpha: 1, duration: ENDING_TIMING.cardIn, ease: 'Cubic.Out' });
    }
    const buttons = () => {
      this.hit(W / 2 - 100, H / 2 + 72, 168, 48, 'Try again', () => {
        clearSavedRun();
        session.state = null;
        this.scene.start('CharacterSelect');
      }, true);
      this.hit(W / 2 + 100, H / 2 + 72, 168, 48, 'Title', () => this.scene.start('Title'), true);
    };
    if (immediate) buttons();
    else this.time.delayedCall(ENDING_TIMING.cardButtons, buttons);
  }

  private seat(c: ParkCouple, at: Tile, halo = false) {
    const p = iso(at.tx, at.ty);
    const key = bakeSeatedPair(this, c.id, portraitColors(c.player.faceSeed, c.player), portraitColors(c.partner.faceSeed, c.partner));
    this.track(this.add.image(p.x, p.y, ENDING_KEYS.lightPool)).setDepth(p.y - 2);
    this.track(this.add.image(p.x, p.y, key).setOrigin(0.5, 0.8)).setDepth(p.y);
    if (halo) {
      const h = this.track(this.add.image(p.x, p.y - 58, ENDING_KEYS.haloS)).setDepth(p.y + 1);
      h.setData('base', h.y);
      this.halos.push(h);
    }
    const spot = this.labelSpot(p.x, p.y);
    const label = plateText(this, spot.x, spot.y, `${c.player.name} & ${c.partner.name}\nWeek ${c.week} · ${placeName(c.country)}`, 13, { align: 'center', fontStyle: '700' }).setDepth(p.y + 8);
    this.track(label);
  }

  private lantern(c: ParkCouple, m: { tx: number; ty: number }) {
    const p = iso(m.tx, m.ty);
    const a = this.track(this.add.image(p.x, p.y - 30, ENDING_KEYS.mote).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8)).setDepth(90000);
    const b = this.track(this.add.image(p.x, p.y - 30, ENDING_KEYS.mote).setTint(0xfba020).setBlendMode(Phaser.BlendModes.ADD).setScale(0.7)).setDepth(90000);
    this.lanterns.push({ x: p.x, y: p.y - 36, a, b, phase: (c.at % 10) / 2 });
  }

  private mushroom(tx: number, ty: number, kind: MushroomKind, seed: number) {
    const p = iso(tx, ty);
    this.track(this.add.image(p.x, p.y, ENDING_KEYS.mush(kind, seed)).setOrigin(0.5, 1)).setDepth(p.y);
    const capW = kind === 'wing-L' ? 96 : kind === 'wing-M' ? 56 : kind === 'bell' ? 14 : 0;
    const glow = kind === 'wing-L' || kind === 'bell' ? 0.4 : kind === 'wing-M' ? 0.25 : 0;
    if (glow) {
      this.track(this.add.image(p.x, p.y - (kind === 'wing-L' ? 78 : 42), ENDING_KEYS.mote)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(glow).setScale((capW * 1.6) / 16)).setDepth(p.y - 2);
    }
    const haloKey = kind === 'wing-L' ? ENDING_KEYS.haloL : kind === 'halo-M' ? ENDING_KEYS.haloM : kind === 'halo-S' ? ENDING_KEYS.haloS : null;
    const lift = kind === 'wing-L' ? 96 : kind === 'halo-M' ? 58 : 36;
    if (haloKey && this.halos.length < 10) {
      const h = this.track(this.add.image(p.x, p.y - lift, haloKey)).setDepth(p.y - 1);
      h.setData('base', h.y);
      this.halos.push(h);
    }
  }

  private wall(t: Tile) {
    const p = iso(t.tx, t.ty);
    const v = Math.abs(t.tx * 7 + t.ty * 13) % 4;
    this.track(this.add.image(p.x, p.y, ENDING_KEYS.wall(v)).setOrigin(0.5, 54 / 122)).setDepth(p.y + 20);
  }

  private async token(who: Who, x: number, y: number, scale: number) {
    const faceKey = await loadFace(this, who);
    const bodyKey = await loadBody(this, who);
    const root = this.track(this.add.container(x, y)).setDepth(2000 + y);
    const head = -78 * scale;
    const shadow = this.add.ellipse(0, 2, 36 * scale, 12 * scale, 0x000000, 0.25);
    const body = this.add.image(0, -66 * scale, bodyKey).setOrigin(0.5, 0).setDisplaySize(56 * scale, 76 * scale);
    const face = this.add.image(0, head, faceKey).setDisplaySize(48 * scale, 58 * scale);
    const mask = this.make.graphics({ x: 0, y: 0 });
    mask.setVisible(false);
    mask.fillCircle(0, 0, 22 * scale);
    face.setMask(mask.createGeometryMask());
    root.add([shadow, body, face]);
    this.masks.push({ g: mask, pos: () => ({ x: root.x, y: root.y + head }) });
    const line = this.track(this.add.image(x, y + 4, ENDING_KEYS.waterline).setVisible(false)).setDepth(y + 0.2);
    root.setData('water', line);
    return root;
  }

  private waterline(root: Phaser.GameObjects.Container) {
    const line = root.getData('water') as Phaser.GameObjects.Image | undefined;
    line?.setVisible(true);
    this.tweens.add({
      targets: line, alpha: 0, scale: 1.3, duration: 1400, repeat: -1,
      onRepeat: () => { line?.setPosition(root.x, root.y); line?.setAlpha(0.8); line?.setScale(0.4); },
    });
  }

  private hands(a: Who, b: Who) {
    const key = bakeClasp(this, (a.faceSeed ^ b.faceSeed) >>> 0, portraitColors(a.faceSeed, a).skin, portraitColors(b.faceSeed, b).skin);
    this.clasp = this.track(this.add.image(0, 0, key)).setDepth(100000);
    this.clasp.setScale(0.6);
    this.tweens.add({ targets: this.clasp, scale: 1, duration: 200, ease: 'Back.Out' });
  }

  private async banana() {
    let storage: Storage | undefined;
    try { storage = localStorage; } catch { storage = undefined; }
    const found = readStoredBananas(storage).includes('g05') || !!session.state?.flags['banana.art.g05'];
    const p = iso(BANANA_AT.tx, BANANA_AT.ty);
    const at = { x: p.x + 22, y: p.y - 18 };
    this.track(this.add.rectangle(at.x, at.y + 16, 5, 22, 0x5a3a22)).setDepth(p.y);
    if (found) return;
    await this.ensureBanana();
    const pic = this.track(this.add.image(at.x, at.y, ENDING_KEYS.banana).setDisplaySize(26, 25).setInteractive({ useHandCursor: true })).setDepth(p.y + 1);
    pic.on('pointerdown', () => { this.bananaDown = true; });
    pic.on('pointerup', () => {
      this.bananaDown = false;
      const fresh = collectArtBanana('g05', storage, session.state);
      pic.destroy();
      if (fresh) this.track(plateText(this, at.x, at.y - 28, 'You pocket a banana.', 16));
    });
  }

  private ensureBanana() {
    const key = ENDING_KEYS.banana;
    if (this.textures.exists(key)) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.load.image(key, artUrl(artById('g05').file));
      this.load.once(Phaser.Loader.Events.COMPLETE, () => {
        if (!this.textures.exists(key)) bakeBananaStandIn(this);
        resolve();
      });
      this.load.start();
    });
  }

  private sky(key: string) {
    const cam = this.cameras.main;
    const img = this.track(this.add.image(cam.midPoint.x, cam.midPoint.y, key)).setDepth(-200000);
    img.setDisplaySize(cam.width / cam.zoom + 4, cam.height / cam.zoom + 4);
  }

  private fog() {
    const spots = [
      [1.4, 1.2], [3.6, 3.4], [5.2, 5.2], [2.2, 4.6],
      [10.2, 1.4], [12.4, 3.2], [14.2, 5.0], [11.0, 4.8],
    ];
    spots.forEach(([tx, ty], i) => this.fogBlob(iso(tx, ty), i));
  }

  /** A wide canal on top of the hedge overhang, so the two mazes stay two. */
  private canal() {
    const g = this.track(this.add.graphics()).setDepth(900);
    for (let y = 0; y <= 6; y++) {
      for (const tx of [7, 8]) {
        const p = iso(tx, y);
        paintDiamond(g, p.x, p.y, GROUND.waterDeep, tx * 5 + y, 0.45, GROUND.ripple);
      }
    }
  }

  private fogAt(at: { x: number; y: number }, n: number) {
    for (let i = 0; i < n; i++) this.fogBlob({ x: at.x + (i - n / 2) * 70, y: at.y + (i % 2) * 40 }, i + 3);
  }

  private fogBlob(p: { x: number; y: number }, i: number) {
    const ids = ['a', 'b', 'c'] as const;
    const img = this.track(this.add.image(p.x, p.y, ENDING_KEYS.fog(ids[i % 3]))
      .setAlpha(0.35 + (i % 4) * 0.05).setScale(1.2 + (i % 4) * 0.2)).setDepth(90000);
    this.tweens.add({ targets: img, x: img.x + 36, duration: 14000 + i * 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private dim(side: 'left' | 'right') {
    const x = side === 'left' ? -200 : 280;
    const veil = this.track(this.add.rectangle(x, 480, 700, 900, 0x10202a, 0)).setDepth(70000);
    this.tweens.add({ targets: veil, alpha: 0.45, duration: ENDING_TIMING.dimSide, ease: 'Sine.InOut' });
  }

  private motes(x: number, y: number, ew: number, eh: number, max: number, tint: number, speedY: { min: number; max: number }, frequency: number) {
    try {
      const emitter = this.add.particles(x, y, ENDING_KEYS.mote, {
        emitZone: new Phaser.GameObjects.Particles.Zones.RandomZone(new Phaser.Geom.Ellipse(0, 0, ew, eh) as Phaser.Types.GameObjects.Particles.RandomZoneSource),
        frequency, lifespan: { min: 5000, max: 8000 }, quantity: 1, maxParticles: max,
        speedY, speedX: { min: -6, max: 6 },
        scale: { start: 0.25, end: 0.7 },
        alpha: { values: [0, 0.9, 0] },
        blendMode: 'ADD', tint,
      });
      emitter.setDepth(80000);
      this.track(emitter);
    } catch { /* motes are atmosphere; the scene still reads without them */ }
  }

  private flowers(g: Phaser.GameObjects.Graphics) {
    const r = makeRng(11);
    const colors = [0xf3b9ae, 0xf5d95a];
    const grass = parkGround().filter((t) => t.kind !== 'path');
    let n = 0;
    let guard = 0;
    while (n < 20 && guard < grass.length * 3) {
      const t = grass[guard % grass.length];
      guard++;
      if (r.next() > 0.34) continue;
      n++;
      const p = iso(t.tx + 0.25 + r.next() * 0.5, t.ty + 0.25 + r.next() * 0.5);
      g.fillStyle(colors[n % 2], 1);
      const s = 3.4;
      g.fillCircle(p.x, p.y - s, 2.3);
      g.fillCircle(p.x - s * 0.86, p.y + s * 0.5, 2.3);
      g.fillCircle(p.x + s * 0.86, p.y + s * 0.5, 2.3);
    }
  }

  private haze() {
    const g = this.track(this.add.graphics()).setDepth(-50000);
    g.fillStyle(0xfef3bd, 0.15);
    for (const m of MUSHROOMS.filter((m) => m.kind === 'wing-L')) {
      const p = iso(m.tx, m.ty);
      g.fillEllipse(p.x, p.y - 70, 280, 150);
    }
  }

  private uiLine(x: number, y: number, s: string, size: number, tone: Tone, originX = 0.5, originY = 0.5, extra: Phaser.Types.GameObjects.Text.TextStyle = {}) {
    const plate = plateText(this, x, y, s, size, extra, originX, originY, tone).setDepth(160000);
    return this.track(plate, 'ui');
  }

  private showVeil(alpha: number) {
    if (!this.veil?.active) {
      this.veil = this.add.image(0, 0, ENDING_KEYS.vignette).setOrigin(0).setDisplaySize(W, H).setDepth(150000);
      this.track(this.veil, 'ui');
    }
    this.tweens.killTweensOf(this.veil);
    this.tweens.add({ targets: this.veil, alpha, duration: 600, ease: 'Sine.InOut' });
  }

  private labelSpot(wx: number, wy: number) {
    const options = [
      { x: wx, y: wy - 72 },
      { x: wx, y: wy + 28 },
      { x: wx + 96, y: wy - 8 },
      { x: wx - 96, y: wy - 8 },
    ];
    const cam = this.cameras.main;
    const z = cam.zoom || 1;
    const toScreen = (p: { x: number; y: number }) => ({ x: (p.x - cam.scrollX) * z, y: (p.y - cam.scrollY) * z });
    const hud = { x: 12, y: 12, w: 360, h: 80 };
    for (const o of options) {
      const s = toScreen(o);
      const left = s.x - 75;
      const top = s.y - 22;
      const hitsHud = left < hud.x + hud.w && left + 150 > hud.x && top < hud.y + hud.h && top + 44 > hud.y;
      const off = left < 8 || top < 8 || left + 150 > W - 8 || top + 44 > H - 16;
      if (!hitsHud && !off) return o;
    }
    return options[1];
  }

  private sign(at: { x: number; y: number }, label: string) {
    this.track(this.add.rectangle(at.x, at.y, 6, 36, 0x5a3a22)).setDepth(140000);
    this.track(plateText(this, at.x, at.y - 32, label, 28, { fontFamily: HAND }).setDepth(140001));
  }

  private hit(x: number, y: number, w: number, h: number, label: string, onTap: () => void, night = false) {
    const plate = button(this, x, y, w, h, label, onTap, night ? 0x186068 : 0x1f6f78).setDepth(200000);
    if (night) plate.setInk(DUSK_INK);
    return this.track(plate, 'ui');
  }

  private back() {
    this.hit(W - 110, H - 36, 160, 44, 'Back', () => this.scene.start('Title'));
  }

  private move(who: Phaser.GameObjects.Container | undefined, x: number, y: number, ms: number) {
    if (!who || this.skipped) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.tweens.add({
        targets: who, x, y, duration: ms, ease: 'Sine.inOut',
        onUpdate: () => { if (who.active) who.setDepth(2000 + who.y); },
        onComplete: () => resolve(),
        onStop: () => resolve(),
      });
    });
  }

  private hold(ms: number) {
    if (this.skipped) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const ev = this.time.delayedCall(ms, () => resolve());
      const check = () => { if (this.skipped) { ev.remove(false); resolve(); } };
      this.time.addEvent({ delay: 80, repeat: Math.ceil(ms / 80), callback: check });
    });
  }

  private bindSkip() {
    this.input.on('pointerdown', () => { if (!this.bananaDown) this.pressedAt = this.time.now; });
    this.input.on('pointerup', () => { this.pressedAt = 0; });
  }

  private uiCam() {
    let cam = this.cameras.getCamera('ui');
    if (!cam) cam = this.cameras.add(0, 0, W, H, false, 'ui');
    cam.setZoom(1).setScroll(0, 0);
    cam.transparent = true;
    return cam;
  }

  private track<T extends Phaser.GameObjects.GameObject>(o: T, where: 'world' | 'ui' = 'world'): T {
    if (where === 'ui') this.cameras.main.ignore(o);
    else this.uiCam().ignore(o);
    this.props.push(o);
    return o;
  }

  private clearProps() {
    this.props.forEach((o) => o.destroy());
    this.props = [];
    this.lanterns = [];
    this.halos = [];
    this.masks = [];
    this.clasp = undefined;
    this.you = undefined;
    this.them = undefined;
    this.veil = undefined;
  }
}
