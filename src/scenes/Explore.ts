import Phaser from 'phaser';
import { cultureNotes } from '../core/wvs';
import { ABOUT_WVS } from '../core/credits';
import { W, H, COLORS, text, loadFace, loadBody, meterBar, button, DISPLAY, plateText, paperPanel, INK, INK_MUTED, type InkPlate } from '../ui/kit';
import { PASTEL } from '../ui/theme';
import { showGuide, seenTips, MAP_TIPS, HOW_TO_PLAY } from '../ui/tutorial';
import { isoToScreen, screenToIso, TILE_W, TILE_H } from '../core/iso';
import { findPath, type Tile } from '../core/path';
import { session, saveNow } from '../game';
import { SECRETS } from '../core/secrets';
import { reveal, endWeek, weekNote } from '../core/week';
import { availability } from '../core/calendar';
import { nextScheme, applySchemeChoice } from '../core/scheme';
import { packOf } from '../data/packs';
import { holidayThisWeek, nextHoliday, isFasting, sceneDef, type CountryPack, type Hotspot } from '../data/pack';
import { voice } from '../core/voice/player';
import { mountVoiceToggle } from '../core/voice/toggle';
import { mountDebugPanel } from '../ui/debugPanel';
import { exploreLine, hiddenFor, separateLabels, takeGloss } from '../ui/layout';
import { mountSaveButton } from '../ui/saveButton';

const BASE_TOP: Record<number, number> = { 0: 0xc9a27a, 2: COLORS.rust, 3: 0x7fa65a, 4: 0x6f9a4a, 5: 0xb5835a };
// walls are hedges and garden walls in soft painted greens
const BLOCK_TOP = PASTEL.seafoam;
const BLOCK_SIDE_L = 0x4f8580;
const BLOCK_SIDE_R = 0x3e6a66;
/** Soften a country's color toward warm linen, the way gouache dries lighter. */
const soften = (c: number, k = 0.3) => {
  const ch = (s: number) => Math.round(((c >> s) & 255) * (1 - k) + ((PASTEL.linen >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
const jitterOf = (c: number, j: number) => {
  const ch = (s: number) => Math.min(255, ((c >> s) & 255) + j * (s === 16 ? 3 : s === 8 ? 2 : 1));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
const ORIGIN = { x: W / 2, y: 70 };


export class Explore extends Phaser.Scene {
  private player!: Phaser.GameObjects.Container;
  private tile: Tile = [5, 9];
  private walkGen = 0;
  private toast?: InkPlate;
  private mapLabels: InkPlate[] = [];
  /** Set when a place-name was clicked, so arriving nearby still opens that place. */
  private enterSpot: Hotspot | null = null;
  /** The line currently shown at the bottom of the map (tests read this). */
  mapLine = '';
  private pack!: CountryPack;

  constructor() { super('Explore'); }

  async create(data: { arriving?: boolean; note?: string }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    if (st.week > 52 || st.meters.spirit <= 0 || st.flags.exposed) return this.scene.start('TellAll');
    this.pack = packOf(st);
    this.tile = st.pos.tile;
    this.cameras.main.setBackgroundColor('#1f2c56');
    this.add.graphics().setScrollFactor(0).setDepth(-10).fillGradientStyle(PASTEL.night, PASTEL.night, PASTEL.evening, PASTEL.evening, 1).fillRect(0, 0, W, H); // the evening sky behind the map

    const world = this.add.container(0, 0);
    this.drawMap(world);

    // the partner waits by the house door
    const pKey = await loadFace(this, st.partner);
    const meKey = await loadFace(this, st.player);
    const pBody = await loadBody(this, st.partner);
    const meBody = await loadBody(this, st.player);
    world.add(this.token(this.pack.map.partnerTile[0], this.pack.map.partnerTile[1], pKey, st.partner.name, pBody));
    this.player = this.token(this.tile[0], this.tile[1], meKey, 'You', meBody);
    world.add(this.player);
    // draw back to front: whoever stands lower on the screen is nearer, walls included
    const sortWorld = () => {
      for (const o of world.list) if (o instanceof Phaser.GameObjects.Container) o.setDepth(o.y);
      world.sort('depth');
    };
    sortWorld();
    this.events.on('update', sortWorld);
    this.events.once('shutdown', () => this.events.off('update', sortWorld));

    // Fit the compound by scaling the map, not the camera. A zoomed camera
    // drags the buttons out from under the cursor.
    this.fitMap(world);
    this.frameOpen(world);
    this.clampLabels(world);

    // A click that began on a button (for example Close) must not also walk the map
    // after that button removes itself.
    let pressedUi = false;
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => { pressedUi = over.length > 0; });
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      const fromUi = pressedUi;
      pressedUi = false;
      if (p.getDistance() > 12) return; // ignore drags
      if (fromUi || over.length) return; // the tap was on a button or a panel, not the map
      const localX = (p.x - world.x) / world.scaleX;
      const localY = (p.y - world.y) / world.scaleY;
      const { tx, ty } = screenToIso(localX - ORIGIN.x, localY - ORIGIN.y);
      const near = this.openHotspots().find((h) => Math.abs(h.tile[0] - tx) + Math.abs(h.tile[1] - ty) <= 1);
      this.walkTo(near ? near.tile : [tx, ty]);
    });

    const unlock = () => voice.unlock();
    this.input.on('pointerdown', unlock);
    this.input.keyboard?.on('keydown', unlock);
    voice.stop();
    const progress = st.sceneProgress;
    if (progress && progress.sceneId && progress.week === st.week) {
      this.scene.start('Social', { sceneId: progress.sceneId });
      return;
    }
    this.hud();
    if (!seenTips('map')) showGuide(this, MAP_TIPS, undefined, 'map');
    const ev = st.week % 2 === 0 && st.flags.schemeWeek !== st.week ? nextScheme(st) : null;
    if (ev) return this.schemePanel(ev);
    if (isFasting(this.pack, st.week) && st.flags.fasting === undefined) return this.fastPanel();
    const line = exploreLine({
      week: st.week,
      city: this.pack.city,
      arrival: this.pack.arrival(st.partner.name),
      note: weekNote(this.pack, st.week),
      arriving: !!data?.arriving,
      carried: data?.note ?? null,
    });
    const gloss = takeGloss(`${line} etiquettes`);
    this.say(gloss ? `${line}\n${gloss}` : line);
  }

  /** Scale the map once so the whole compound, including the right edge, is on screen. */
  private fitMap(world: Phaser.GameObjects.Container) {
    const grid = this.pack.map.grid;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[0].length; x++) {
        const { x: sx, y: sy } = isoToScreen(x, y);
        const px = ORIGIN.x + sx, py = ORIGIN.y + sy;
        minX = Math.min(minX, px - TILE_W / 2);
        maxX = Math.max(maxX, px + TILE_W / 2);
        minY = Math.min(minY, py - 8);
        maxY = Math.max(maxY, py + TILE_H + 36);
      }
    }
    const pad = 24;
    const zoom = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxY - minY));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    world.setScale(zoom);
    world.setPosition(W / 2 - cx * zoom, H / 2 - cy * zoom);
  }

  /** The places you can walk into this week. */
  private openHotspots(): Hotspot[] {
    const st = session.state!;
    return this.pack.map.hotspots.filter((h) => {
      const hol = holidayThisWeek(this.pack, st.week, st.flags);
      const id = h.scene === 'holiday' ? hol?.id : h.scene;
      return !!id && availability(st, id).open;
    });
  }

  /** Keep the glowing place on screen when the map first appears. */
  private frameOpen(world: Phaser.GameObjects.Container) {
    const open = this.openHotspots()[0];
    if (!open) return;
    const { x, y } = isoToScreen(open.tile[0], open.tile[1]);
    const sx = world.x + (ORIGIN.x + x) * world.scaleX;
    const sy = world.y + (ORIGIN.y + y) * world.scaleY;
    if (sx < 180 || sx > W - 180) world.x += W / 2 - sx;
    if (sy < 140 || sy > H - 220) world.y += (H / 2 - 40) - sy;
  }

  /** Long place-names stay inside the screen after the map is scaled. */
  private clampLabels(world: Phaser.GameObjects.Container) {
    const scale = world.scaleX || 1;
    for (const label of this.mapLabels) {
      const half = label.width / 2;
      const left = world.x + (label.x - half) * scale;
      const right = world.x + (label.x + half) * scale;
      if (right > W - 12) label.x -= (right - (W - 12)) / scale;
      if (left < 12) label.x += (12 - left) / scale;
      const screenX = world.x + label.x * scale;
      const screenTop = world.y + (label.y - label.height) * scale;
      if (screenTop < 176 && screenX < 470) label.y += (176 - screenTop) / scale + 6;
    }
  }

  private drawMap(world: Phaser.GameObjects.Container) {
    const g = this.add.graphics().setDepth(-100000); // the floor, under everything
    world.add(g);
    const grid = this.pack.map.grid;
    const TOP = { ...BASE_TOP, ...this.pack.map.palette };
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[0].length; x++) {
        const t = grid[y][x];
        const { x: sx, y: sy } = isoToScreen(x, y);
        const px = ORIGIN.x + sx, py = ORIGIN.y + sy;
        const j = (x * 7 + y * 13) % 5;
        if (t === 1) {
          // each wall block is its own drawing, so people behind it are hidden and people in front aren't
          const hgt = 46;
          const g = this.add.graphics().setDepth(py + TILE_H * 0.75);
          world.add(g);
          g.fillStyle(BLOCK_SIDE_L).fillPoints([{ x: px - TILE_W / 2, y: py + TILE_H / 2 - hgt }, { x: px, y: py + TILE_H - hgt }, { x: px, y: py + TILE_H }, { x: px - TILE_W / 2, y: py + TILE_H / 2 }], true);
          g.fillStyle(BLOCK_SIDE_R).fillPoints([{ x: px, y: py + TILE_H - hgt }, { x: px + TILE_W / 2, y: py + TILE_H / 2 - hgt }, { x: px + TILE_W / 2, y: py + TILE_H / 2 }, { x: px, y: py + TILE_H }], true);
          g.fillStyle(jitterOf(BLOCK_TOP, j)).fillPoints(this.diamond(px, py - hgt), true);
        } else {
          g.fillStyle(jitterOf(soften(TOP[t] ?? TOP[0]), j)).fillPoints(this.diamond(px, py), true);
          g.lineStyle(1, 0x000000, 0.08).strokePoints(this.diamond(px, py), true);
        }
      }
    }
    // Only what you can actually do this week gets a label and a glowing spot.
    const st = session.state!;
    const placed: { label: InkPlate; x: number; y: number; w: number; h: number }[] = [];
    for (const h of this.pack.map.hotspots) {
      const { x, y } = isoToScreen(h.tile[0], h.tile[1]);
      const hol = holidayThisWeek(this.pack, st.week, st.flags);
      const id = h.scene === 'holiday' ? hol?.id : h.scene;
      if (!id || !availability(st, id).open) continue;
      const def = h.scene === 'holiday' ? hol!.scene : this.pack.scenes[h.scene];
      const name = h.scene === 'holiday' ? `✦ ${hol!.name}` : def.spec.title;
      const glow = this.add.graphics().setDepth(-99999);
      glow.fillStyle(PASTEL.gold, 0.45).fillPoints(this.diamond(ORIGIN.x + x, ORIGIN.y + y), true);
      world.add(glow);
      this.tweens.add({ targets: glow, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      // Above the head of anyone standing on the tile, so the name and the place do not stack.
      const label = plateText(this, ORIGIN.x + x, ORIGIN.y + y - 78, name, 18, {}, 0.5, 1);
      label.setDepth(100000);
      label.setInteractive({ useHandCursor: true });
      label.on('pointerup', (p: Phaser.Input.Pointer) => {
        p.event?.stopPropagation?.();
        this.enterSpot = h;
        this.walkTo(h.tile, true);
      });
      world.add(label);
      this.mapLabels.push(label);
      placed.push({ label, x: ORIGIN.x + x, y: ORIGIN.y + y - 78, w: Math.max(120, label.width + 8), h: label.height + 6 });
    }
    const shifted = separateLabels(placed.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })));
    placed.forEach((p, i) => p.label.setPosition(shifted[i].x, shifted[i].y));
  }

  private diamond(px: number, py: number) {
    return [{ x: px, y: py }, { x: px + TILE_W / 2, y: py + TILE_H / 2 }, { x: px, y: py + TILE_H }, { x: px - TILE_W / 2, y: py + TILE_H / 2 }];
  }

  private tilePos(tx: number, ty: number) {
    const { x, y } = isoToScreen(tx, ty);
    return { x: ORIGIN.x + x, y: ORIGIN.y + y + TILE_H / 2 };
  }

  private token(tx: number, ty: number, faceKey: string, name: string, bodyKey: string) {
    const { x, y } = this.tilePos(tx, ty);
    const c = this.add.container(x, y);
    const HEAD = -84; // the head sits on the body's neck; the feet stand on the tile
    const shadow = this.add.ellipse(0, 2, 50, 16, 0x000000, 0.3);
    const body = this.add.image(0, -72, bodyKey).setOrigin(0.5, 0).setDisplaySize(56, 76.5);
    const ring = this.add.circle(0, HEAD, 28, COLORS.gold);
    const face = this.add.image(0, HEAD, faceKey).setDisplaySize(50, 60);
    const mask = this.make.graphics({}).fillCircle(0, 0, 25.5);
    face.setMask(mask.createGeometryMask());
    const label = plateText(this, 0, HEAD - 44, name, 16, { fontStyle: '700' });
    c.add([shadow, body, ring, face, label]);
    c.setData('mask', mask);
    c.on('destroy', () => mask.destroy());
    const sync = () => mask.setPosition(c.x, c.y + HEAD);
    sync();
    this.events.on('update', sync);
    return c;
  }

  private walkTo(target: Tile, fromLabel = false) {
    if (!fromLabel) this.enterSpot = null;
    if (!this.player?.active) return;
    const gen = ++this.walkGen;
    this.tweens.killTweensOf(this.player);
    const full = findPath(this.pack.map.grid, this.tile, target);
    const end = full[full.length - 1];
    const reached = !!end && end[0] === target[0] && end[1] === target[1];
    if (!reached) this.say("You can't get all the way there. You stop at the nearest open ground.");
    const path = full.slice(1);
    if (!path.length) {
      if (fromLabel) this.arrive();
      return;
    }
    const step = () => {
      if (gen !== this.walkGen) return;
      const next = path.shift();
      if (!next) {
        this.arrive();
        return;
      }
      const { x, y } = this.tilePos(next[0], next[1]);
      this.tweens.add({
        targets: this.player, x, y, duration: 170, ease: 'Sine.inOut',
        onComplete: () => { if (gen !== this.walkGen) return; this.tile = next; step(); },
      });
    };
    step();
  }

  private arrive() {
    const st = session.state!;
    st.pos.tile = this.tile;
    saveNow();
    const stoodOn = this.pack.map.hotspots.find((h) => h.tile[0] === this.tile[0] && h.tile[1] === this.tile[1]);
    const spot: Hotspot | undefined = stoodOn ?? this.enterSpot ?? undefined;
    this.enterSpot = null;
    if (!spot) return;
    let sceneId: string = spot.scene;
    if (spot.scene === 'holiday') {
      const hol = holidayThisWeek(this.pack, st.week, st.flags);
      if (!hol) return this.say('No holiday this week. One will come; the family will make sure of it.');
      sceneId = hol.id;
    }
    const open = availability(st, sceneId);
    if (!open.open) return this.say(open.why ?? 'Not yet.');
    sceneDef(this.pack, sceneId); // must exist
    this.cameras.main.fadeOut(350);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Social', { sceneId }));
  }

  /** The next thing on the calendar, so the player knows what's ahead without a map full of locked doors. */
  private comingUp(): string {
    const st = session.state!;
    const soon: [number, string][] = [];
    if (!st.flags.approved) soon.push([Math.max(st.week, 4), 'the elders meet']);
    else if (!st.flags.married) {
      if (!st.flags.fights) soon.push([Math.max(st.week, 6), 'your first big fight']);
      soon.push([Math.max(st.week, 12), 'the wedding']);
    }
    const hol = nextHoliday(this.pack, st.week);
    if (hol) soon.push([hol.week, hol.name]);
    const first = soon.filter(([w]) => w > st.week).sort((a, b) => a[0] - b[0])[0];
    return first ? `Coming up: ${first[1]} (week ${first[0]})` : 'Glowing spots are what you can do this week.';
  }

  private hud() {
    const st = session.state!;
    const panel = this.add.graphics().setScrollFactor(0);
    paperPanel(panel, 12, 12, 410, 148, 14);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0) && o;
    add(text(this, 28, 20, `Week ${st.week} of 52 · ${this.pack.city}`, 21, INK, { fontFamily: DISPLAY, fontStyle: '700' }));
    const love = meterBar(this, 28, 78, 170, '❤ Their love', COLORS.clay);
    const spirit = meterBar(this, 230, 78, 170, '✦ Your spirit', COLORS.gold);
    [...love.parts, ...spirit.parts].forEach(add); // the HUD stays put while the map camera moves
    add(text(this, 28, 116, this.comingUp(), 16, INK, { fontStyle: '600' }));
    if (st.coldWars.length) {
      const who = st.coldWars.map((c) => (c.with === 'partner' ? st.partner.name : st.relatives.find((r) => r.id === c.with)?.name ?? c.with));
      add(text(this, 28, 152, `Cold war with ${who.join(', ')}. Someone has to go first.`, 16, INK, { fontStyle: '600' }));
    }
    add(text(this, 28, 96, `$${st.player.money.toLocaleString()} · ${st.friends.length} friend${st.friends.length === 1 ? '' : 's'} · ${st.etiquettes.length ? st.etiquettes.join(', ') : 'no etiquettes yet'}`, 16, INK_MUTED, { wordWrap: { width: 380 } }));
    love.set(st.meters.loveThem);
    spirit.set(st.meters.spirit);
    if (session.saveWarning) {
      add(plateText(this, W - 20, 20, 'Saves are off on this device.', 16, {}, 1, 0));
    }
    add(button(this, W - 110, H - 46, 190, 60, 'Title', () => this.scene.start('Title'), COLORS.teal));
    const help = button(this, W - 56, 36, 72, 52, '?', () => showGuide(this, [...MAP_TIPS, ...HOW_TO_PLAY.slice(1)]), 0xe8b14a);
    help.setInk('#1a120c');
    help.list[1] && (help.list[1] as Phaser.GameObjects.Text).setFontSize(32);
    add(help);
    add(mountVoiceToggle(this, W - 90, 110).setScrollFactor(0));
    add(mountSaveButton(this, W - 90, 172, () => saveNow()).setScrollFactor(0));
    add(button(this, 120, H - 46, 210, 60, '🤫 Your secret', () => this.secretPanel(), COLORS.rust));
    add(button(this, 120, H - 116, 210, 60, `📖 Phrasebook (${st.phrasebook.length})`, () => this.phrasebookPanel(), COLORS.teal));
    add(button(this, 120, H - 186, 210, 60, '📊 By the numbers', () => this.numbersPanel(), 0x4a6b3a));
    mountDebugPanel(this);
    add(button(this, W - 110, H - 186, 190, 60, 'Step inside', () => this.scene.start('Home'), COLORS.clay));
    add(button(this, W - 110, H - 116, 190, 60, 'Quiet week ▸', () => {
      const lines = endWeek(st);
      saveNow();
      this.scene.restart({ note: lines.join(' ') || 'A quiet week. You read, you nap, you learn three new words.' });
    }, COLORS.plum));
  }

  /** Married life: the partner asks for something. */
  private schemePanel(ev: NonNullable<ReturnType<typeof nextScheme>>) {
    const st = session.state!;
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const panel = this.add.graphics(); paperPanel(panel, W / 2 - 380, 70, 760, 430, 22);
    const title = text(this, W / 2, 96, `Week ${st.week}: ${st.partner.name} asks for something`, 26, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, W / 2, 160, ev.text(st.partner.name), 22, INK_MUTED, { align: 'center', wordWrap: { width: 680 } }).setOrigin(0.5, 0);
    layer.add([shade, panel, title, body]);
    const choose = (c: 'comply' | 'ask' | 'refuse') => {
      st.flags.schemeWeek = st.week;
      const result = applySchemeChoice(st, ev, c);
      saveNow();
      layer.destroy();
      this.say(result);
    };
    layer.add(button(this, W / 2 - 245, 440, 230, 66, ev.cost ? `Say yes ($${ev.cost.toLocaleString()})` : 'Let it go', () => choose('comply'), COLORS.clay));
    layer.add(button(this, W / 2, 440, 230, 66, 'Ask questions', () => choose('ask'), COLORS.teal));
    layer.add(button(this, W / 2 + 245, 440, 230, 66, 'Say no', () => choose('refuse'), COLORS.plum));
    layer.setScrollFactor(0, 0, true); // buttons must stay put while the map camera moves
  }

  /** A fasting season (Abiy Tsom, Ramadan, Lent): fast with the family, or don't. */
  private fastPanel() {
    const st = session.state!;
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const panel = this.add.graphics(); paperPanel(panel, W / 2 - 380, 70, 760, 430, 22);
    const fast = this.pack.fast!;
    const title = text(this, W / 2, 96, fast.name, 28, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, W / 2, 160, fast.prompt(st.partner.name), 22, INK_MUTED, { align: 'center', wordWrap: { width: 680 } }).setOrigin(0.5, 0);
    layer.add([shade, panel, title, body]);
    const choose = (yes: boolean) => {
      st.flags.fasting = yes;
      st.log.push({ week: st.week, kind: 'fast', text: yes ? `Kept ${fast.name.split(',')[0]} with the family` : `Decided not to keep ${fast.name.split(',')[0]}`, weight: 5 });
      saveNow();
      layer.destroy();
      this.say(yes ? fast.yes : fast.no);
    };
    layer.add(button(this, W / 2 - 170, 430, 300, 66, 'Fast with them', () => choose(true), COLORS.teal));
    layer.add(button(this, W / 2 + 170, 430, 300, 66, 'Not this year', () => choose(false), COLORS.plum));
    layer.setScrollFactor(0, 0, true);
  }

  /** What the World Values Survey says about this country, next to the US. */
  private numbersPanel() {
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.75).setOrigin(0).setInteractive();
    const panel = this.add.graphics(); paperPanel(panel, W / 2 - 470, 40, 940, 620, 22);
    const title = text(this, W / 2, 62, `${this.pack.name.replace(/^the /, 'The ')}, by the numbers`, 28, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    layer.add([shade, panel, title]);
    const here = this.pack.name.replace(/^the /, '');
    layer.add(text(this, W / 2 + 150, 112, here, 16, INK, { fontStyle: '700' }).setOrigin(0.5, 0));
    layer.add(text(this, W / 2 + 330, 112, 'US', 16, INK, { fontStyle: '700' }).setOrigin(0.5, 0));
    cultureNotes(this.pack.id).forEach((n, i) => {
      const y = 140 + i * 48;
      layer.add(text(this, W / 2 - 440, y, `% who ${n.label}`, 17, INK_MUTED, { wordWrap: { width: 470 } }));
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.35).fillRect(W / 2 + 60, y + 2, 180, 12).fillRect(W / 2 + 260, y + 2, 140, 12);
      g.fillStyle(COLORS.gold, 1).fillRect(W / 2 + 60, y + 2, 180 * n.here, 12);
      g.fillStyle(0x8fb8de, 1).fillRect(W / 2 + 260, y + 2, 140 * n.us, 12);
      layer.add([g,
        text(this, W / 2 + 150, y + 18, `${Math.round(n.here * 100)}%`, 15, INK).setOrigin(0.5, 0),
        text(this, W / 2 + 330, y + 18, `${Math.round(n.us * 100)}%`, 15, INK).setOrigin(0.5, 0)]);
    });
    layer.add(text(this, W / 2, 600, ABOUT_WVS.short, 16, INK_MUTED, { align: 'center', wordWrap: { width: 880 } }).setOrigin(0.5, 1));
    layer.add(button(this, W / 2, 630, 200, 44, 'Close', () => layer.destroy(), COLORS.teal));
    layer.setScrollFactor(0, 0, true);
  }

  private phrasebookPanel() {
    const st = session.state!;
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.75).setOrigin(0).setInteractive();
    const panel = this.add.graphics(); paperPanel(panel, 60, 30, W - 120, 520, 22);
    const WORDS = this.pack.lang.words;
    const title = text(this, W / 2, 46, `📖 ${this.pack.lang.name} phrasebook · ${st.phrasebook.length} of ${WORDS.length} words`, 26, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    layer.add([shade, panel, title]);
    WORDS.forEach((w, i) => {
      const known = st.phrasebook.includes(w.id);
      const x = 100 + (i % 2) * 560, y = 100 + Math.floor(i / 2) * 58;
      layer.add(text(this, x, y, known ? `${w.am}  ${w.roman}` : '· · ·', 22, known ? INK : INK_MUTED, { fontStyle: '700' }));
      layer.add(text(this, x, y + 28, known ? w.means : 'Ask about theirs, and listen.', 15, INK_MUTED, { wordWrap: { width: 520 } }));
    });
    layer.add(button(this, W / 2, 500, 200, 56, 'Close', () => layer.destroy(), COLORS.plum));
    layer.setScrollFactor(0, 0, true);
  }

  private secretPanel() {
    const st = session.state!;
    const def = SECRETS[st.secret.id];
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const panel = this.add.graphics(); paperPanel(panel, W / 2 - 360, 60, 720, 450, 22);
    const title = text(this, W / 2, 90, `🤫 ${def.label}`, 30, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = st.secret.revealed
      ? `It's out in the open now. ${st.partner.name} knows.`
      : `This is yours alone: something you have not told ${st.partner.name}.\n\n${def.description}\n\n+$${def.weeklyIncome} a week · ${hiddenFor(st.secret.weeksHidden)}\nChance it slips out: ${Math.round(st.secret.risk / 2)}% a week${st.secret.active ? '' : ' (you\'ve gone quiet)'}\n${st.partner.name} doesn't know.`;
    const t = text(this, W / 2, 150, body, 21, INK_MUTED, { align: 'center', wordWrap: { width: 640 } }).setOrigin(0.5, 0);
    layer.add([shade, panel, title, t]);
    const close = () => layer.destroy();
    if (!st.secret.revealed) {
      layer.add(button(this, W / 2 - 240, 450, 220, 64, st.secret.active ? 'Go quiet' : 'Start again', () => {
        st.secret.active = !st.secret.active;
        saveNow();
        close();
        this.say(st.secret.active ? 'Back in business. The risk starts climbing again.' : 'You pause it. No money, but the risk cools off week by week.');
      }, COLORS.teal));
      layer.add(button(this, W / 2, 450, 240, 64, `Tell ${st.partner.name}`, () => {
        const lines = reveal(st, 'confess', Math.random());
        saveNow();
        close();
        this.say(lines.join(' '));
      }));
    }
    layer.add(button(this, W / 2 + 240, 450, 200, 64, 'Close', close, COLORS.plum));
    layer.setScrollFactor(0, 0, true);
  }

  private say(s: string) {
    this.mapLine = s;
    this.toast?.destroy();
    this.toast = plateText(this, W / 2, H - 40, s, 21, { wordWrap: { width: W - 420 }, align: 'center' }, 0.5, 1).setScrollFactor(0);
    this.time.delayedCall(6500, () => this.toast?.setAlpha(0.0));
  }
}
