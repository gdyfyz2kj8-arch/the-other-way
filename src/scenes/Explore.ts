import Phaser from 'phaser';
import { cultureNotes } from '../core/wvs';
import { ABOUT_WVS } from '../core/credits';
import { W, H, COLORS, text, loadFace, meterBar, button } from '../ui/kit';
import { isoToScreen, screenToIso, TILE_W, TILE_H } from '../core/iso';
import { findPath, type Tile } from '../core/path';
import { session, saveNow } from '../game';
import { SECRETS } from '../core/secrets';
import { reveal } from '../core/week';
import { availability } from '../core/calendar';
import { endWeek } from '../core/week';
import { nextScheme, applySchemeChoice } from '../core/scheme';
import { packOf } from '../data/packs';
import { holidayThisWeek, nextHoliday, isFasting, sceneDef, type CountryPack, type Hotspot } from '../data/pack';

const BASE_TOP: Record<number, number> = { 0: 0xc9a27a, 2: 0x8c2f39, 3: 0x7fa65a, 4: 0x6f9a4a, 5: 0xb5835a };
const BLOCK_TOP = 0x8a6a52;
const BLOCK_SIDE_L = 0x5e4636;
const BLOCK_SIDE_R = 0x4a372a;
const ORIGIN = { x: W / 2, y: 70 };


export class Explore extends Phaser.Scene {
  private player!: Phaser.GameObjects.Container;
  private tile: Tile = [5, 9];
  private walking = false;
  private toast?: Phaser.GameObjects.Text;
  private pack!: CountryPack;

  constructor() { super('Explore'); }

  async create(data: { arriving?: boolean; note?: string }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    if (st.week > 52 || st.meters.spirit <= 0 || st.flags.exposed) return this.scene.start('TellAll');
    this.pack = packOf(st);
    this.tile = st.pos.tile;
    this.cameras.main.setBackgroundColor('#2a201a');

    const world = this.add.container(0, 0);
    this.drawMap(world);

    // the partner waits by the house door
    const pKey = await loadFace(this, st.partner);
    const meKey = await loadFace(this, st.player);
    world.add(this.token(this.pack.map.partnerTile[0], this.pack.map.partnerTile[1], pKey, st.partner.name));
    this.player = this.token(this.tile[0], this.tile[1], meKey, 'You');
    world.add(this.player);

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(260, 140);

    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (p.getDistance() > 12) return; // ignore drags
      if (over.length) return; // the tap was on a button or a panel, not the map
      const wx = p.worldX - ORIGIN.x, wy = p.worldY - ORIGIN.y;
      const { tx, ty } = screenToIso(wx, wy);
      this.walkTo([tx, ty]);
    });

    this.hud();
    const ev = st.week % 2 === 0 && st.flags.schemeWeek !== st.week ? nextScheme(st) : null;
    if (ev) return this.schemePanel(ev);
    if (isFasting(this.pack, st.week) && st.flags.fasting === undefined) return this.fastPanel();
    if (data?.arriving) {
      this.say(this.pack.arrival(st.partner.name));
    } else if (data?.note) {
      this.say(`Week ${st.week}. ${data.note}`);
    } else {
      this.say(`Week ${st.week}. A quiet morning in ${this.pack.city}. Somewhere, someone is cooking for twelve.`);
    }
  }

  private drawMap(world: Phaser.GameObjects.Container) {
    const g = this.add.graphics();
    world.add(g);
    const grid = this.pack.map.grid;
    const TOP = { ...BASE_TOP, ...this.pack.map.palette };
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[0].length; x++) {
        const t = grid[y][x];
        const { x: sx, y: sy } = isoToScreen(x, y);
        const px = ORIGIN.x + sx, py = ORIGIN.y + sy;
        const jitter = ((x * 7 + y * 13) % 5) * 0x030201;
        if (t === 1) {
          const hgt = 46;
          g.fillStyle(BLOCK_SIDE_L).fillPoints([{ x: px - TILE_W / 2, y: py + TILE_H / 2 - hgt }, { x: px, y: py + TILE_H - hgt }, { x: px, y: py + TILE_H }, { x: px - TILE_W / 2, y: py + TILE_H / 2 }], true);
          g.fillStyle(BLOCK_SIDE_R).fillPoints([{ x: px, y: py + TILE_H - hgt }, { x: px + TILE_W / 2, y: py + TILE_H / 2 - hgt }, { x: px + TILE_W / 2, y: py + TILE_H / 2 }, { x: px, y: py + TILE_H }], true);
          g.fillStyle(BLOCK_TOP + jitter).fillPoints(this.diamond(px, py - hgt), true);
        } else {
          g.fillStyle((TOP[t] ?? TOP[0]) + jitter).fillPoints(this.diamond(px, py), true);
          g.lineStyle(1, 0x000000, 0.08).strokePoints(this.diamond(px, py), true);
        }
      }
    }
    for (const h of this.pack.map.hotspots) {
      const { x, y } = isoToScreen(h.tile[0], h.tile[1]);
      const st = session.state!;
      const hol = holidayThisWeek(this.pack, st.week, st.flags);
      const next = nextHoliday(this.pack, st.week);
      const def = h.scene === 'holiday' ? null : this.pack.scenes[h.scene];
      const name = def ? `${def.spec.title} · ${def.spec.actions} actions`
        : hol ? `✦ ${hol.name} · ${hol.scene.spec.actions} actions` : next ? `Next holiday: ${next.name} (wk ${next.week})` : 'No more holidays this year';
      const label = text(this, ORIGIN.x + x, ORIGIN.y + y - 30, name, 18, COLORS.cream, { backgroundColor: '#000000aa', padding: { x: 8, y: 4 } }).setOrigin(0.5);
      world.add(label);
    }
  }

  private diamond(px: number, py: number) {
    return [{ x: px, y: py }, { x: px + TILE_W / 2, y: py + TILE_H / 2 }, { x: px, y: py + TILE_H }, { x: px - TILE_W / 2, y: py + TILE_H / 2 }];
  }

  private tilePos(tx: number, ty: number) {
    const { x, y } = isoToScreen(tx, ty);
    return { x: ORIGIN.x + x, y: ORIGIN.y + y + TILE_H / 2 };
  }

  private token(tx: number, ty: number, faceKey: string, name: string) {
    const { x, y } = this.tilePos(tx, ty);
    const c = this.add.container(x, y);
    const shadow = this.add.ellipse(0, 4, 54, 18, 0x000000, 0.3);
    const ring = this.add.circle(0, -40, 32, COLORS.gold);
    const face = this.add.image(0, -40, faceKey).setDisplaySize(56, 67);
    const mask = this.make.graphics({}).fillCircle(0, 0, 29);
    face.setMask(mask.createGeometryMask());
    const label = text(this, 0, -86, name, 16, COLORS.cream, { fontStyle: '700', backgroundColor: '#00000088', padding: { x: 6, y: 2 } }).setOrigin(0.5);
    c.add([shadow, ring, face, label]);
    c.setData('mask', mask);
    c.on('destroy', () => mask.destroy());
    const sync = () => mask.setPosition(c.x, c.y - 40);
    sync();
    this.events.on('update', sync);
    return c;
  }

  private walkTo(target: Tile) {
    if (this.walking || !this.player?.active) return;
    const path = findPath(this.pack.map.grid, this.tile, target).slice(1);
    if (!path.length) return;
    this.walking = true;
    const step = () => {
      const next = path.shift();
      if (!next) {
        this.walking = false;
        this.arrive();
        return;
      }
      const { x, y } = this.tilePos(next[0], next[1]);
      this.tweens.add({
        targets: this.player, x, y, duration: 170, ease: 'Sine.inOut',
        onComplete: () => { this.tile = next; step(); },
      });
    };
    step();
  }

  private arrive() {
    const st = session.state!;
    st.pos.tile = this.tile;
    saveNow();
    const spot: Hotspot | undefined = this.pack.map.hotspots.find((h) => h.tile[0] === this.tile[0] && h.tile[1] === this.tile[1]);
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

  private hud() {
    const st = session.state!;
    const panel = this.add.graphics().setScrollFactor(0);
    panel.fillStyle(0x000000, 0.45).fillRoundedRect(12, 12, 410, 118, 14);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0) && o;
    add(text(this, 28, 22, `Week ${st.week} of 52 · ${this.pack.city}`, 20, COLORS.cream, { fontStyle: '700' }));
    const love = meterBar(this, 28, 78, 170, '❤ Their love', COLORS.clay);
    const spirit = meterBar(this, 230, 78, 170, '✦ Your spirit', COLORS.gold);
    [...love.parts, ...spirit.parts].forEach(add); // the HUD stays put while the map camera moves
    if (st.coldWars.length) {
      const who = st.coldWars.map((c) => (c.with === 'partner' ? st.partner.name : st.relatives.find((r) => r.id === c.with)?.name ?? c.with));
      add(text(this, 28, 140, `❄ Cold war with ${who.join(', ')}. Someone has to go first.`, 16, '#a8d0ff', { backgroundColor: '#00000088', padding: { x: 8, y: 4 } }));
    }
    add(text(this, 28, 96, `$${st.player.money.toLocaleString()} · ${st.friends.length} friend${st.friends.length === 1 ? '' : 's'} · ${st.etiquettes.length ? st.etiquettes.join(', ') : 'no etiquettes yet'}`, 15, COLORS.sand, { wordWrap: { width: 380 } }));
    love.set(st.meters.loveThem);
    spirit.set(st.meters.spirit);
    if (session.saveWarning) {
      add(text(this, W - 20, 20, 'Saves are off on this device.', 16, '#f2a541').setOrigin(1, 0));
    }
    add(button(this, W - 110, H - 46, 190, 60, 'Title', () => this.scene.start('Title'), COLORS.teal));
    add(button(this, 120, H - 46, 210, 60, '🤫 Your secret', () => this.secretPanel(), 0x8c2f39));
    add(button(this, 120, H - 116, 210, 60, `📖 Phrasebook (${st.phrasebook.length})`, () => this.phrasebookPanel(), COLORS.teal));
    add(button(this, 120, H - 186, 210, 60, '📊 By the numbers', () => this.numbersPanel(), 0x4a6b3a));
    add(button(this, W - 110, H - 116, 190, 60, 'Quiet week ▸', () => {
      const lines = endWeek(st);
      saveNow();
      this.scene.restart({ note: lines.join(' ') || 'A quiet week. You read, you nap, you learn three new words.' });
    }, 0x5b4b8a));
  }

  /** Married life: the partner asks for something. */
  private schemePanel(ev: NonNullable<ReturnType<typeof nextScheme>>) {
    const st = session.state!;
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(0x2a201a, 1).fillRoundedRect(W / 2 - 380, 70, 760, 430, 22);
    const title = text(this, W / 2, 96, `Week ${st.week}: ${st.partner.name} asks for something`, 26, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, W / 2, 160, ev.text(st.partner.name), 22, COLORS.sand, { align: 'center', wordWrap: { width: 680 } }).setOrigin(0.5, 0);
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
    layer.add(button(this, W / 2 + 245, 440, 230, 66, 'Say no', () => choose('refuse'), 0x5b4b8a));
    layer.setScrollFactor(0, 0, true); // buttons must stay put while the map camera moves
  }

  /** A fasting season (Abiy Tsom, Ramadan, Lent): fast with the family, or don't. */
  private fastPanel() {
    const st = session.state!;
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(0x2a201a, 1).fillRoundedRect(W / 2 - 380, 70, 760, 430, 22);
    const fast = this.pack.fast!;
    const title = text(this, W / 2, 96, fast.name, 28, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, W / 2, 160, fast.prompt(st.partner.name), 22, COLORS.sand, { align: 'center', wordWrap: { width: 680 } }).setOrigin(0.5, 0);
    layer.add([shade, panel, title, body]);
    const choose = (yes: boolean) => {
      st.flags.fasting = yes;
      st.log.push({ week: st.week, kind: 'fast', text: yes ? `Kept ${fast.name.split(',')[0]} with the family` : `Decided not to keep ${fast.name.split(',')[0]}`, weight: 5 });
      saveNow();
      layer.destroy();
      this.say(yes ? fast.yes : fast.no);
    };
    layer.add(button(this, W / 2 - 170, 430, 300, 66, 'Fast with them', () => choose(true), COLORS.teal));
    layer.add(button(this, W / 2 + 170, 430, 300, 66, 'Not this year', () => choose(false), 0x5b4b8a));
    layer.setScrollFactor(0, 0, true);
  }

  /** What the World Values Survey says about this country, next to the US. */
  private numbersPanel() {
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.75).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(0x2a201a, 1).fillRoundedRect(W / 2 - 470, 40, 940, 620, 22);
    const title = text(this, W / 2, 62, `${this.pack.name.replace(/^the /, 'The ')}, by the numbers`, 28, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    layer.add([shade, panel, title]);
    const here = this.pack.name.replace(/^the /, '');
    layer.add(text(this, W / 2 + 150, 112, here, 16, '#f2a541', { fontStyle: '700' }).setOrigin(0.5, 0));
    layer.add(text(this, W / 2 + 330, 112, 'US', 16, '#8fb8de', { fontStyle: '700' }).setOrigin(0.5, 0));
    cultureNotes(this.pack.id).forEach((n, i) => {
      const y = 140 + i * 48;
      layer.add(text(this, W / 2 - 440, y, `% who ${n.label}`, 17, COLORS.sand, { wordWrap: { width: 470 } }));
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.35).fillRect(W / 2 + 60, y + 2, 180, 12).fillRect(W / 2 + 260, y + 2, 140, 12);
      g.fillStyle(COLORS.gold, 1).fillRect(W / 2 + 60, y + 2, 180 * n.here, 12);
      g.fillStyle(0x8fb8de, 1).fillRect(W / 2 + 260, y + 2, 140 * n.us, 12);
      layer.add([g,
        text(this, W / 2 + 150, y + 18, `${Math.round(n.here * 100)}%`, 15, COLORS.cream).setOrigin(0.5, 0),
        text(this, W / 2 + 330, y + 18, `${Math.round(n.us * 100)}%`, 15, COLORS.cream).setOrigin(0.5, 0)]);
    });
    layer.add(text(this, W / 2, 600, ABOUT_WVS.short, 14, COLORS.sand, { fontStyle: 'italic', align: 'center', wordWrap: { width: 880 } }).setOrigin(0.5, 1));
    layer.add(button(this, W / 2, 630, 200, 44, 'Close', () => layer.destroy(), COLORS.teal));
    layer.setScrollFactor(0, 0, true);
  }

  private phrasebookPanel() {
    const st = session.state!;
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.75).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(0x2a201a, 1).fillRoundedRect(60, 30, W - 120, 520, 22);
    const WORDS = this.pack.lang.words;
    const title = text(this, W / 2, 46, `📖 ${this.pack.lang.name} phrasebook · ${st.phrasebook.length} of ${WORDS.length} words`, 26, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    layer.add([shade, panel, title]);
    WORDS.forEach((w, i) => {
      const known = st.phrasebook.includes(w.id);
      const x = 100 + (i % 2) * 560, y = 100 + Math.floor(i / 2) * 58;
      layer.add(text(this, x, y, known ? `${w.am}  ${w.roman}` : '· · ·', 22, known ? COLORS.cream : '#6b5a4a', { fontStyle: '700' }));
      layer.add(text(this, x, y + 28, known ? w.means : 'Ask about theirs, and listen.', 15, COLORS.sand, { wordWrap: { width: 520 } }));
    });
    layer.add(button(this, W / 2, 500, 200, 56, 'Close', () => layer.destroy(), 0x5b4b8a));
    layer.setScrollFactor(0, 0, true);
  }

  private secretPanel() {
    const st = session.state!;
    const def = SECRETS[st.secret.id];
    const layer = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(0x2a201a, 1).fillRoundedRect(W / 2 - 360, 60, 720, 450, 22);
    const title = text(this, W / 2, 90, `🤫 ${def.label}`, 30, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = st.secret.revealed
      ? `It's out in the open now. ${st.partner.name} knows.`
      : `${def.description}\n\n+$${def.weeklyIncome} a week · Hidden for ${st.secret.weeksHidden} weeks\nChance it slips out: ${Math.round(st.secret.risk / 2)}% a week${st.secret.active ? '' : ' (you\'ve gone quiet)'}\n${st.partner.name} doesn't know.`;
    const t = text(this, W / 2, 150, body, 21, COLORS.sand, { align: 'center', wordWrap: { width: 640 } }).setOrigin(0.5, 0);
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
    layer.add(button(this, W / 2 + 240, 450, 200, 64, 'Close', close, 0x5b4b8a));
    layer.setScrollFactor(0, 0, true);
  }

  private say(s: string) {
    this.toast?.destroy();
    this.toast = text(this, W / 2, H - 40, s, 21, COLORS.cream, {
      backgroundColor: '#1b1410e6', padding: { x: 18, y: 12 }, wordWrap: { width: W - 420 }, align: 'center',
    }).setOrigin(0.5, 1).setScrollFactor(0);
    this.time.delayedCall(6500, () => this.toast?.setAlpha(0.0));
  }
}
