import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, loadBody } from '../ui/kit';
import { TILE_W, TILE_H, isoToScreen } from '../core/iso';
import { findPath, type Tile } from '../core/path';
import { session } from '../game';
import type { SceneRun } from '../core/sceneRun';
import {
  DEMENTIA_SKY, INK, MANIA_WASH, TILE, arenaById, beginExit, dreamShade, enterPocket,
  fightTension, isExit, pathGrid, tensionBand, wobbleAmp, wobblePoints,
  type Arena, type ArenaId, type Dream, type FightOrigin,
} from '../core/fightSmoke';

/**
 * The walkable pocket under a big fight: a tiny map, incense-colored smoke,
 * and the two ways out. Art is drawn with Graphics. No image files.
 */

const SIDE_L = 0x3a3044;
const SIDE_R = 0x2a2434;

export interface PocketHooks {
  run: SceneRun;
  onAim: (id: string) => void;
  onWalkAway: () => void;
}

export class FightPocket {
  readonly origin: FightOrigin;
  readonly arena: Arena;
  flashedMania = false;
  band: 0 | 1 | 2 = 0;
  walkButton!: ReturnType<typeof button>;
  private locked = false;
  private leaving = false;
  private walking = false;
  private tile: Tile;
  private world!: Phaser.GameObjects.Container;
  private player!: Phaser.GameObjects.Container;
  private floor?: Phaser.GameObjects.Graphics;
  private readonly props: Phaser.GameObjects.Graphics[] = [];
  private readonly masks: Phaser.GameObjects.Graphics[] = [];
  private leaveLabels: Phaser.GameObjects.Text[] = [];
  private smoke?: Phaser.GameObjects.Container;
  private dream: Dream | undefined = 'dementia';

  constructor(private scene: Phaser.Scene, private hooks: PocketHooks, origin: FightOrigin) {
    this.origin = origin;
    this.arena = arenaById(origin.arena);
    this.tile = [...this.arena.start];
  }

  get lockedExits() { return this.locked || this.leaving; }

  /** Raise HUD (and the new finale buttons) above the map and the smoke. */
  liftHud() {
    const skip = new Set<Phaser.GameObjects.GameObject>([this.world, ...(this.smoke ? [this.smoke] : [])]);
    this.scene.children.each((c) => {
      if (skip.has(c)) return;
      (c as { setDepth?: (n: number) => void }).setDepth?.(900);
    });
    this.world?.setDepth(0);
    this.smoke?.setDepth(640);
  }

  syncTension() {
    const run = this.hooks.run;
    const band = tensionBand(fightTension({
      apRemaining: run.ctx.ap,
      apMax: run.ctx.apPerRound,
      failedChallenges: run.failedChallenges,
      challengesSeen: run.challengesSeen,
      vulnerability: run.vulnerability,
    }));
    if (band === this.band) return;
    this.band = band;
    this.redrawMap();
  }

  lockExits() {
    this.locked = true;
    this.walkButton?.setVisible(false);
    this.walkButton?.setEnabled(false);
    this.leaveLabels.forEach((t) => t.setVisible(false));
  }

  walkTo(target: Tile) {
    if (this.walking || this.leaving || !this.player?.active) return;
    const path = findPath(pathGrid(this.arena.grid), this.tile, target).slice(1);
    if (!path.length) return;
    this.walking = true;
    const step = () => {
      const next = path.shift();
      if (!next) {
        this.walking = false;
        if (!this.lockedExits && isExit(this.arena, this.tile)) this.hooks.onWalkAway();
        return;
      }
      const at = this.tileLocal(next[0], next[1]);
      this.scene.tweens.add({
        targets: this.player, x: at.x, y: at.y, duration: 150, ease: 'Sine.inOut',
        onComplete: () => { this.tile = next; step(); },
      });
    };
    step();
  }

  walkToExit() { this.walkTo(this.arena.exits[0]); }

  exit(o: { reason: 'resolve' | 'walk-away'; mania: boolean; done: () => void }) {
    if (this.leaving) return;
    this.leaving = true;
    this.lockExits();
    const st = session.state;
    if (st) beginExit(st);
    if (o.mania) this.flashMania(o.done);
    else o.done();
  }

  private tileLocal(tx: number, ty: number) {
    const { x, y } = isoToScreen(tx, ty);
    const h = this.arena.height[ty]?.[tx] ?? 0;
    return { x, y: y - h + TILE_H / 2 };
  }

  private redrawMap() {
    this.floor?.destroy();
    this.props.forEach((g) => g.destroy());
    this.props.length = 0;
    this.drawGround();
    this.drawProps();
    // The new ground is added last. A container draws in list order, so bring the couple back above the tiles.
    for (const child of [...this.world.list]) {
      if (child instanceof Phaser.GameObjects.Container || child instanceof Phaser.GameObjects.Text) this.world.bringToTop(child);
    }
  }

  private drawGround() {
    const g = this.scene.add.graphics().setDepth(-1000);
    this.world.add(g);
    this.floor = g;
    const amp = wobbleAmp(this.band);
    const seed = (session.state?.seed ?? 1) + this.band * 997;
    this.arena.grid.forEach((row, y) => row.forEach((t, x) => {
      const { x: sx, y: sy } = isoToScreen(x, y);
      const h = this.arena.height[y][x];
      const wobbleSeed = seed + x * 17 + y * 53;
      if (t === TILE.fog) {
        paintFog(g, sx, sy, wobbleSeed);
        return;
      }
      if (t === TILE.water) {
        paintWater(g, sx, sy, wobbleSeed, amp);
        return;
      }
      const fungalWall = this.arena.id === 'fungal-ring' && t === TILE.wall;
      const top = fungalWall ? dreamShade(0xb08968, this.dream) : dreamShade(floorColor(t), this.dream);
      if (t === TILE.wall || h > 0) {
        const lift = t === TILE.wall ? (fungalWall ? 58 : 36) : h;
        const riser = t === TILE.wall ? (fungalWall ? 58 : 36) : 16;
        paintBlock(g, sx, sy, lift, riser, top, dreamShade(fungalWall ? 0x8a6848 : SIDE_L, this.dream), dreamShade(fungalWall ? 0x6e5238 : SIDE_R, this.dream), wobbleSeed, amp);
      } else {
        const pts = wobblePoints(diamond(sx, sy), wobbleSeed, amp);
        g.fillStyle(top, 1).fillPoints(pts, true);
        g.lineStyle(2, INK, 0.8).strokePoints(pts, true);
      }
    }));
  }

  private drawProps() {
    for (const p of this.arena.props) {
      const { x, y } = isoToScreen(p.x, p.y);
      const h = this.arena.height[p.y]?.[p.x] ?? 0;
      const g = this.scene.add.graphics();
      this.world.add(g);
      g.setDepth(y + TILE_H);
      const py = y - h + TILE_H * 0.35;
      const onWall = this.arena.grid[p.y]?.[p.x] === TILE.wall;
      if (p.kind === 'cap-purple') paintCap(g, x, py - (onWall ? 18 : 0), dreamShade(0x6b4a7a, this.dream), onWall ? 4.4 : 1.7);
      else if (p.kind === 'cap-ochre') paintCap(g, x, py - (onWall ? 16 : 0), dreamShade(0xc4a15a, this.dream), onWall ? 4.0 : 1.6);
      else if (p.kind === 'stump') paintStump(g, x, py, 1.8);
      else if (p.kind === 'reed') paintReed(g, x, py, 1.8);
      else if (p.kind === 'puddle') paintPuddle(g, x, y + TILE_H * 0.45, 1.6);
      else if (p.kind === 'moss') paintMoss(g, x, py, 1.7);
      else paintSteam(g, x, py - 36);
      this.props.push(g);
    }
  }

  /** Gold on the pocket itself, for 0.6–1.0s, then the caller smokes back to the yard. */
  flashMania(done: () => void) {
    this.flashedMania = true;
    this.dream = 'mania';
    const st = session.state;
    if (st) st.flags.dream = 'mania';
    this.redrawMap();
    const wash = this.scene.add.rectangle(0, 0, W, H, MANIA_WASH, 0).setOrigin(0).setDepth(700);
    this.scene.tweens.add({
      targets: wash, alpha: 0.42, duration: 350, yoyo: true, hold: 200,
      onComplete: () => {
        wash.destroy();
        if (session.state?.flags.dream === 'mania') delete session.state.flags.dream;
        this.dream = 'dementia';
        this.redrawMap();
        done();
      },
    });
  }

  destroy() {
    this.masks.forEach((m) => m.destroy());
    this.smoke?.destroy();
  }

  async build() {
    const scene = this.scene;
    scene.cameras.main.setBackgroundColor(DEMENTIA_SKY);
    const world = scene.add.container(0, 0).setDepth(0);
    this.world = world;
    const b = mapBounds(this.arena);
    const fit = Math.min(0.78, 1000 / b.w, 330 / b.h);
    world.setScale(fit);
    world.setPosition(W / 2 - b.cx * fit, 248 - b.cy * fit);
    this.drawGround();
    this.drawProps();

    const st = session.state!;
    const partner = this.hooks.run.people.get('partner') ?? st.partner;
    const mood = { dream: 'dementia' as const, band: 0 as const };
    const [pFace, meFace, pBody, meBody] = await Promise.all([
      loadFace(scene, partner, mood),
      loadFace(scene, st.player, mood),
      loadBody(scene, partner, mood),
      loadBody(scene, st.player, mood),
    ]);
    if (!scene.scene.isActive()) return;

    const partnerAt = this.tileLocal(this.arena.partner[0], this.arena.partner[1]);
    const meAt = this.tileLocal(this.arena.start[0], this.arena.start[1]);
    world.add(makeToken(scene, this, partnerAt.x, partnerAt.y, pFace, pBody, st.partner.name, () => this.hooks.onAim('partner')));
    this.player = makeToken(scene, this, meAt.x, meAt.y, meFace, meBody, 'You');
    world.add(this.player);

    for (const e of this.arena.exits) {
      const at = this.tileLocal(e[0], e[1]);
      const label = text(scene, at.x, at.y + 22, 'leave', 13, '#f3ead4', { fontStyle: '600' }).setOrigin(0.5, 0);
      world.add(label);
      this.leaveLabels.push(label);
    }

    scene.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.lockedExits || this.walking) return;
      if (p.getDistance() > 12) return;
      if (over.length) return;
      if (p.y > 500) return;
      const s = world.scaleX || 1;
      const hit = pickTile(this.arena, (p.x - world.x) / s, (p.y - world.y) / s);
      if (hit) this.walkTo(hit);
    });

    // The old fight screen aimed a move by clicking the partner up here.
    // Keep that spot so a click there still means "your partner".
    const pad = scene.add.zone(640, 90, 110, 80).setInteractive();
    pad.on('pointerup', () => this.hooks.onAim('partner'));

    this.walkButton = button(scene, W - 160, 248, 220, 50, 'Walk away', () => this.hooks.onWalkAway(), COLORS.plum);
    this.walkButton.setDepth(90);
    const hint = text(scene, W - 160, 286, 'Leave the argument unfinished', 15, '#000000', {
      align: 'center', backgroundColor: '#fbf6ea', padding: { x: 8, y: 3 },
    }).setOrigin(0.5).setDepth(90);
    this.leaveLabels.push(hint);

    this.smoke = creepSmoke(scene, 'out', () => {});
    this.liftHud();
  }
}

export async function mountFightPocket(scene: Phaser.Scene, hooks: PocketHooks): Promise<FightPocket> {
  const st = session.state;
  if (!st) throw new Error('no game');
  const origin = st.fightOrigin && st.fightOrigin.arena ? st.fightOrigin : enterPocket(st, hooks.run.pack.map.partnerTile, 'day');
  if (st.flags.dream !== 'mania') st.flags.dream = 'dementia';
  const pocket = new FightPocket(scene, hooks, origin);
  await pocket.build();
  return pocket;
}

export function creepSmoke(scene: Phaser.Scene, dir: 'in' | 'out' | 'linger', done: () => void): Phaser.GameObjects.Container {
  ensureWisp(scene);
  (globalThis as { __otwSmoke?: string | null }).__otwSmoke = dir;
  const layer = scene.add.container(0, 0).setScrollFactor(0);
  // Soft radial puffs. A filled ellipse with an ink stroke read as a balloon.
  // Over the map only. The corners are buttons, and smoke there reads as covering the HUD.
  const blobs = [
    { x: 640, y: 300, w: 420, h: 240, c: 0x6b4a7a },
    { x: 480, y: 340, w: 280, h: 180, c: 0x4e3859 },
    { x: 800, y: 280, w: 260, h: 170, c: 0x3d6b5c },
    { x: 620, y: 420, w: 300, h: 150, c: 0x5a4068 },
    { x: 700, y: 220, w: 200, h: 120, c: 0x7a5a88 },
  ];
  const puffs = blobs.map((b) => {
    const img = scene.add.image(b.x, b.y, 'ink-wisp').setDisplaySize(b.w, b.h).setTint(b.c);
    layer.add(img);
    return img;
  });
  // Stacked translucent discs. The wisp image from the scene we just left often
  // does not draw after that scene shuts down, so the return needs a fill.
  let wash: Phaser.GameObjects.Graphics | undefined;
  if (dir === 'linger') {
    wash = scene.add.graphics();
    const spots = [[560, 280], [740, 300], [640, 390], [680, 230]];
    for (const [x, y] of spots) {
      wash.fillStyle(0x6b4a7a, 0.1).fillCircle(x, y, 90);
      wash.fillStyle(0x4e3859, 0.1).fillCircle(x, y, 54);
      wash.fillStyle(0x3d6b5c, 0.08).fillCircle(x, y, 28);
    }
    layer.add(wash);
    // A container built at the end of Explore.create stays in the display list
    // and still does not composite. Put the wash on the scene itself.
    layer.remove(wash);
    scene.add.existing(wash);
    wash.setDepth(650).setScrollFactor(0);
  }
  const from = dir === 'in' ? 0.16 : dir === 'linger' ? 0.55 : 0.4;
  const to = dir === 'in' ? 0.38 : 0;
  const proxy = { t: 0 };
  const draw = (alpha: number) => {
    for (const img of puffs) img.setAlpha(alpha);
    wash?.setAlpha(alpha / 0.7);
  };
  draw(from);
  const emitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  if (scene.textures.exists('ink-wisp')) {
    const edges = [
      { x: 460, y: 320, sx: 18, sy: 0 },
      { x: 820, y: 320, sx: -18, sy: 0 },
      { x: 640, y: 180, sx: 0, sy: 14 },
      { x: 640, y: 440, sx: 0, sy: -14 },
    ];
    for (const e of edges) {
      const emitter = scene.add.particles(e.x, e.y, 'ink-wisp', {
        lifespan: 1600,
        speedX: { min: e.sx - 18, max: e.sx + 18 },
        speedY: { min: e.sy - 14, max: e.sy + 14 },
        scale: { start: 0.8, end: 1.8 },
        alpha: { start: 0.35, end: 0 },
        frequency: dir === 'linger' ? 140 : 70,
        quantity: 1,
        tint: [0x6b4a7a, 0x3d6b5c, 0x4e3859],
        blendMode: Phaser.BlendModes.NORMAL,
      });
      emitters.push(emitter);
      layer.add(emitter);
    }
  }
  // Above the map, under the paper HUD (which sits at depth 900).
  scene.children.each((c) => {
    const obj = c as { scrollFactorX?: number; depth?: number; setDepth?: (n: number) => void };
    const hud = obj.scrollFactorX === 0 && c !== layer;
    const d = obj.depth ?? 0;
    // The sky is a full-screen graphic at a negative depth. Leave it behind the map.
    if (hud && d >= 0 && d < 900) obj.setDepth?.(900);
  });
  layer.setDepth(640);
  scene.tweens.add({
    targets: proxy, t: 1, duration: dir === 'in' ? 1200 : dir === 'linger' ? 1800 : 800, ease: 'Sine.easeInOut',
    onUpdate: () => draw(from + (to - from) * proxy.t),
    onComplete: () => {
      emitters.forEach((e) => e.stop());
      done();
      const fade = dir === 'linger' ? 400 : 700;
      if (scene.sys?.isActive()) scene.time.delayedCall(fade, () => {
        if ((globalThis as { __otwSmoke?: string | null }).__otwSmoke === dir) (globalThis as { __otwSmoke?: string | null }).__otwSmoke = null;
        wash?.destroy();
        if (layer.active) layer.destroy();
      });
    },
  });
  return layer;
}

/** A tiny original mushroom, drawn on the tile a fight started from. */
export function paintMushroom(g: Phaser.GameObjects.Graphics, x: number, y: number, scale: number, kind: ArenaId) {
  const cap = kind === 'fog-stair' ? 0x8a7048 : kind === 'swamp-island' ? 0x5d6e58 : 0x6b4a7a;
  paintCap(g, x, y, cap, scale);
}

function ensureWisp(scene: Phaser.Scene) {
  if (scene.textures.exists('ink-wisp')) return;
  const canvas = scene.textures.createCanvas('ink-wisp', 32, 32);
  if (!canvas) return;
  const ctx = canvas.getContext();
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, 'rgba(90, 60, 110, 0.85)');
  grad.addColorStop(1, 'rgba(90, 60, 110, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(16, 16, 15, 0, Math.PI * 2);
  ctx.fill();
  canvas.refresh();
}

function floorColor(t: number): number {
  if (t === TILE.sage) return 0x7f9a6a;
  if (t === TILE.grass) return 0x8fb878;
  if (t === TILE.stair) return 0x8a6a62;
  if (t === TILE.wall) return 0x5c6a52;
  return 0xc9a27a;
}

function diamond(px: number, py: number) {
  return [
    { x: px, y: py },
    { x: px + TILE_W / 2, y: py + TILE_H / 2 },
    { x: px, y: py + TILE_H },
    { x: px - TILE_W / 2, y: py + TILE_H / 2 },
  ];
}

function paintBlock(g: Phaser.GameObjects.Graphics, px: number, py: number, lift: number, riser: number, top: number, left: number, right: number, seed: number, amp: number) {
  const west = wobblePoints([
    { x: px - TILE_W / 2, y: py + TILE_H / 2 - lift },
    { x: px, y: py + TILE_H - lift },
    { x: px, y: py + TILE_H - lift + riser },
    { x: px - TILE_W / 2, y: py + TILE_H / 2 - lift + riser },
  ], seed, amp * 0.65);
  const east = wobblePoints([
    { x: px, y: py + TILE_H - lift },
    { x: px + TILE_W / 2, y: py + TILE_H / 2 - lift },
    { x: px + TILE_W / 2, y: py + TILE_H / 2 - lift + riser },
    { x: px, y: py + TILE_H - lift + riser },
  ], seed + 3, amp * 0.65);
  const cap = wobblePoints(diamond(px, py - lift), seed + 1, amp);
  g.fillStyle(left, 1).fillPoints(west, true);
  g.fillStyle(right, 1).fillPoints(east, true);
  g.fillStyle(top, 1).fillPoints(cap, true);
  g.lineStyle(2.5, INK, 0.9).strokePoints(cap, true);
  g.lineStyle(2, INK, 0.75).strokePoints(west, true);
  hatch(g, px + 6, py - lift + TILE_H * 0.45, 3);
}

function paintWater(g: Phaser.GameObjects.Graphics, px: number, py: number, seed: number, amp: number) {
  const pts = wobblePoints(diamond(px, py), seed, amp * 0.35);
  g.fillStyle(0x2c615c, 1).fillPoints(pts, true);
  g.lineStyle(2.5, INK, 0.8).strokePoints(pts, true);
  g.fillStyle(0x6ea8a0, 0.45);
  g.fillEllipse(px, py + TILE_H / 2, 52, 16);
  g.lineStyle(2, INK, 0.35);
  g.strokeEllipse(px - 8, py + TILE_H / 2 + 2, 28, 8);
}

function paintFog(g: Phaser.GameObjects.Graphics, px: number, py: number, seed: number) {
  const pts = wobblePoints(diamond(px, py), seed, 1.2);
  g.fillStyle(0x3d4c52, 0.35).fillPoints(pts, true);
  g.fillStyle(0x8aa0a4, 0.72);
  g.fillEllipse(px, py + 18, 150, 58);
  g.fillStyle(0x5e7278, 0.8);
  g.fillEllipse(px + 24, py + 30, 120, 46);
  g.lineStyle(2.5, INK, 0.55);
  g.strokeEllipse(px, py + 18, 150, 58);
  g.strokeEllipse(px + 20, py + 32, 90, 34);
}

function paintCap(g: Phaser.GameObjects.Graphics, x: number, y: number, fill: number, scale: number) {
  g.fillStyle(0x3a2e28, 1);
  g.fillEllipse(x + 3 * scale, y + 2, 8 * scale, 22 * scale);
  g.lineStyle(2, INK, 1);
  g.strokeEllipse(x + 3 * scale, y + 2, 8 * scale, 22 * scale);
  g.fillStyle(0xd9c7aa, 1);
  g.fillEllipse(x, y, 11 * scale, 24 * scale);
  g.strokeEllipse(x, y, 11 * scale, 24 * scale);
  g.fillStyle(fill, 1);
  g.fillEllipse(x, y - 14 * scale, 38 * scale, 16 * scale);
  g.lineStyle(2.5, INK, 1);
  g.strokeEllipse(x, y - 14 * scale, 38 * scale, 16 * scale);
  g.fillStyle(dreamShade(fill, 'dementia'), 1);
  g.fillEllipse(x + 8 * scale, y - 12 * scale, 16 * scale, 8 * scale);
  g.fillStyle(fill, 0.9);
  g.fillEllipse(x - 14 * scale, y - 4 * scale, 7 * scale, 12 * scale);
  g.lineStyle(2, INK, 0.8);
  g.strokeEllipse(x - 14 * scale, y - 4 * scale, 7 * scale, 12 * scale);
  hatch(g, x - 4, y - 16 * scale, 3);
}

function paintStump(g: Phaser.GameObjects.Graphics, x: number, y: number, scale = 1) {
  g.fillStyle(0x5a4636, 1);
  g.fillEllipse(x, y + 4 * scale, 16 * scale, 28 * scale);
  g.lineStyle(2.5, INK, 1);
  g.strokeEllipse(x, y + 4 * scale, 16 * scale, 28 * scale);
  g.fillStyle(0x8a7058, 1);
  g.fillEllipse(x, y - 12 * scale, 22 * scale, 12 * scale);
  g.strokeEllipse(x, y - 12 * scale, 22 * scale, 12 * scale);
  g.lineStyle(1.5, INK, 0.6);
  g.strokeEllipse(x, y - 12 * scale, 10 * scale, 5 * scale);
  hatch(g, x - 2, y - 4 * scale, 2);
}

function paintReed(g: Phaser.GameObjects.Graphics, x: number, y: number, scale = 1) {
  g.lineStyle(3, INK, 0.85);
  g.beginPath();
  g.moveTo(x - 8 * scale, y + 10); g.lineTo(x - 12 * scale, y - 28 * scale);
  g.moveTo(x, y + 12); g.lineTo(x + 2 * scale, y - 36 * scale);
  g.moveTo(x + 8 * scale, y + 10); g.lineTo(x + 14 * scale, y - 24 * scale);
  g.strokePath();
  g.fillStyle(0x8eae72, 1);
  g.fillEllipse(x - 12 * scale, y - 30 * scale, 12 * scale, 6 * scale);
  g.fillEllipse(x + 2 * scale, y - 38 * scale, 12 * scale, 6 * scale);
  g.lineStyle(2, INK, 0.6);
  g.strokeEllipse(x - 12 * scale, y - 30 * scale, 12 * scale, 6 * scale);
}

function paintPuddle(g: Phaser.GameObjects.Graphics, x: number, y: number, scale = 1) {
  g.fillStyle(0x2a2444, 0.9);
  g.fillEllipse(x, y, 40 * scale, 16 * scale);
  g.lineStyle(2.5, INK, 0.75);
  g.strokeEllipse(x, y, 40 * scale, 16 * scale);
}

function paintMoss(g: Phaser.GameObjects.Graphics, x: number, y: number, scale = 1) {
  g.fillStyle(0x6d8a55, 1);
  g.fillEllipse(x - 10 * scale, y, 22 * scale, 10 * scale);
  g.fillEllipse(x + 8 * scale, y + 3, 18 * scale, 9 * scale);
  g.lineStyle(2, INK, 0.6);
  g.strokeEllipse(x - 10 * scale, y, 22 * scale, 10 * scale);
}

function paintSteam(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.lineStyle(3, 0xc5d0d2, 0.7);
  g.beginPath();
  g.arc(x, y, 9, Math.PI * 1.15, Math.PI * 1.95, false);
  g.strokePath();
  g.fillStyle(0xc5d0d2, 0.75);
  g.fillCircle(x, y + 14, 2.2);
}

function hatch(g: Phaser.GameObjects.Graphics, x: number, y: number, n: number) {
  g.lineStyle(1.6, INK, 0.55);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    g.moveTo(x + i * 5, y + 6);
    g.lineTo(x + i * 5 + 7, y - 6);
  }
  g.strokePath();
}

function mapBounds(arena: Arena) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  arena.grid.forEach((row, y) => row.forEach((_, x) => {
    const p = isoToScreen(x, y);
    const h = arena.height[y][x];
    for (const q of [
      { x: p.x - TILE_W / 2, y: p.y - h },
      { x: p.x + TILE_W / 2, y: p.y + TILE_H / 2 },
      { x: p.x, y: p.y + TILE_H },
    ]) {
      minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
      minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
    }
  }));
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
}

function pickTile(arena: Arena, lx: number, ly: number): Tile | null {
  let best: Tile | null = null;
  let bestD = 54;
  arena.grid.forEach((row, y) => row.forEach((t, x) => {
    if (t === TILE.wall || t === TILE.water || t === TILE.fog) return;
    const at = isoToScreen(x, y);
    const h = arena.height[y][x];
    const cx = at.x;
    const cy = at.y - h + TILE_H / 2;
    const d = Math.hypot(lx - cx, ly - cy);
    if (d < bestD) { bestD = d; best = [x, y]; }
  }));
  return best;
}

function makeToken(
  scene: Phaser.Scene,
  pocket: FightPocket,
  x: number,
  y: number,
  faceKey: string,
  bodyKey: string,
  name: string,
  onClick?: () => void,
) {
  const c = scene.add.container(x, y);
  const head = -78;
  const shadow = scene.add.ellipse(0, 2, 46, 14, 0x000000, 0.28);
  const body = scene.add.image(0, -70, bodyKey).setOrigin(0.5, 0).setDisplaySize(52, 70);
  const ring = scene.add.circle(0, head, 24, COLORS.gold);
  const face = scene.add.image(0, head, faceKey).setDisplaySize(44, 52);
  const mask = scene.make.graphics({});
  mask.fillCircle(0, 0, 22);
  face.setMask(mask.createGeometryMask());
  const label = text(scene, 0, head - 36, name, 20, '#000000', {
    fontStyle: '700', backgroundColor: '#f4ecdaf2', padding: { x: 6, y: 2 },
  }).setOrigin(0.5);
  c.add([shadow, body, ring, face, label]);
  const bag = pocket as unknown as { masks: Phaser.GameObjects.Graphics[] };
  bag.masks.push(mask);
  const sync = () => {
    const m = face.getWorldTransformMatrix();
    mask.setPosition(m.tx, m.ty);
  };
  sync();
  scene.events.on('update', sync);
  c.on('destroy', () => { scene.events.off('update', sync); mask.destroy(); });
  if (onClick) {
    c.setInteractive(new Phaser.Geom.Rectangle(-40, -140, 80, 150), Phaser.Geom.Rectangle.Contains);
    c.on('pointerup', onClick);
  }
  return c;
}
