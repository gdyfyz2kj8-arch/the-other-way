import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, loadBody, DISPLAY } from '../ui/kit';
import { session } from '../game';
import { packOf } from '../data/packs';
import { HOME_LOOK, wallSides } from '../data/homes';
import { placementsIn, wallHangPoint, type IsoPlacement } from '../data/gallery';
import { TILE_H, TILE_W } from '../core/iso';
import { ensureArt, hang, PLATE } from '../ui/wallArt';
import { mountDebugPanel } from '../ui/debugPanel';

/** The interior is drawn a little larger than the outdoor tiles, so a 6×5 room fills the screen. */
const Z = 1.7;
const COLS = 6;
const ROWS = 5;

/**
 * A small home interior: two back walls, a rug, a door, and at most two paintings.
 * The outdoor compound never hangs any. Stepping outside returns to the map.
 */
export class Home extends Phaser.Scene {
  constructor() { super('Home'); }

  async create() {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    const pack = packOf(st);
    const look = HOME_LOOK[st.country];
    const sides = wallSides(look.wall);
    const origin = { x: W / 2 - 32 * Z, y: 28 + 46 * Z };

    this.add.rectangle(0, 0, W, H, 0xe8d7b0).setOrigin(0).setDepth(-200000);
    this.drawRoom(origin, look, sides);

    const pieces = placementsIn(`home:${st.country}`).filter((p): p is IsoPlacement => p.kind === 'iso');
    await ensureArt(this, pieces.map((p) => p.id));
    if (!this.scene.isActive()) return;
    for (const p of pieces) {
      const at = wallHangPoint(origin, p.tx, p.ty, p.plane, Z);
      hang(this, {
        id: p.id, x: at.x, y: at.y, w: p.w * Z, plane: p.plane, style: p.style, light: 'day',
        wallColor: look.wall, depth: at.depth, room: p.room, hit: 18 * Z,
        shadow: { x: 1.2 * Z, y: 1.6 * Z },
      });
    }

    const face = await loadFace(this, st.partner);
    const body = await loadBody(this, st.partner);
    if (!this.scene.isActive()) return;
    this.token(origin, 4, 3, face, body, st.partner.name);

    text(this, 24, 16, `Inside · ${pack.city}`, 22, PLATE.ink, {
      fontFamily: DISPLAY, backgroundColor: PLATE.paper, padding: { x: 10, y: 6 },
    }).setDepth(10000).setScrollFactor(0);
    button(this, W / 2, H - 36, 260, 52, 'Step outside', () => this.scene.start('Explore'), COLORS.teal).setDepth(10000);
    mountDebugPanel(this);
  }

  private drawRoom(
    origin: { x: number; y: number },
    look: { wall: number; floor: number; rug: number; trim: number; pot: number },
    sides: { l: number; r: number },
  ) {
    const floor = this.add.graphics().setDepth(-100000);
    const tw = TILE_W * Z;
    const th = TILE_H * Z;
    const hgt = 46 * Z;
    const rug = new Set(['2,2', '3,2', '2,3', '3,3']);
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const px = origin.x + (tx - ty) * (tw / 2);
        const py = origin.y + (tx + ty) * (th / 2);
        const diamond = [
          { x: px, y: py },
          { x: px + tw / 2, y: py + th / 2 },
          { x: px, y: py + th },
          { x: px - tw / 2, y: py + th / 2 },
        ];
        if (tx === 0 || ty === 0) {
          const g = this.add.graphics().setDepth(py + th * 0.75);
          g.fillStyle(sides.l).fillPoints([
            { x: px - tw / 2, y: py + th / 2 - hgt },
            { x: px, y: py + th - hgt },
            { x: px, y: py + th },
            { x: px - tw / 2, y: py + th / 2 },
          ], true);
          g.fillStyle(sides.r).fillPoints([
            { x: px, y: py + th - hgt },
            { x: px + tw / 2, y: py + th / 2 - hgt },
            { x: px + tw / 2, y: py + th / 2 },
            { x: px, y: py + th },
          ], true);
          g.fillStyle(look.wall).fillPoints(diamond.map((p) => ({ x: p.x, y: p.y - hgt })), true);
        } else {
          floor.fillStyle(rug.has(`${tx},${ty}`) ? look.rug : look.floor).fillPoints(diamond, true);
          floor.lineStyle(1, 0x000000, 0.08).strokePoints(diamond, true);
        }
      }
    }
    this.prop(origin, 5, 0, 'down', (at) => {
      const g = this.add.graphics().setDepth(at.wallDepth + 0.05);
      const dw = 16 * Z;
      const dh = 30 * Z;
      g.fillStyle(look.trim).fillRect(at.x - dw / 2, at.y - dh / 2, dw, dh);
      g.lineStyle(2, 0x1d1712, 1).strokeRect(at.x - dw / 2, at.y - dh / 2, dw, dh);
      g.fillStyle(0xe8b14a).fillCircle(at.x + dw / 2 - 4 * Z, at.y, 2 * Z);
    });
    this.prop(origin, 3, 2, 'down', (at) => {
      const g = this.add.graphics().setDepth(at.y);
      g.fillStyle(0x6a3a24).fillEllipse(at.x, at.y, 54 * Z, 28 * Z);
      g.lineStyle(2, 0x1d1712, 1).strokeEllipse(at.x, at.y, 54 * Z, 28 * Z);
      g.fillStyle(look.pot).fillCircle(at.x - 8 * Z, at.y - 2 * Z, 7 * Z);
      g.fillStyle(0xf3e6cf).fillCircle(at.x + 10 * Z, at.y + 2 * Z, 4 * Z).fillCircle(at.x + 18 * Z, at.y, 4 * Z);
    });
    this.prop(origin, 1, 1, 'up', (at) => {
      const g = this.add.graphics().setDepth(at.y);
      g.fillStyle(0x8c4a32).fillRect(at.x - 8 * Z, at.y - 4 * Z, 16 * Z, 12 * Z);
      g.fillStyle(0x3d6b35).fillCircle(at.x, at.y - 16 * Z, 14 * Z);
      g.lineStyle(2, 0x1d1712, 1).strokeCircle(at.x, at.y - 16 * Z, 14 * Z);
    });
  }

  /** A prop sits on a floor tile, or on a wall face when the tile is a wall. */
  private prop(
    origin: { x: number; y: number },
    tx: number,
    ty: number,
    plane: 'up' | 'down',
    draw: (at: ReturnType<typeof wallHangPoint>) => void,
  ) {
    const onWall = tx === 0 || ty === 0;
    if (onWall) {
      draw(wallHangPoint(origin, tx, ty, plane, Z));
      return;
    }
    const tw = TILE_W * Z;
    const th = TILE_H * Z;
    const px = origin.x + (tx - ty) * (tw / 2);
    const py = origin.y + (tx + ty) * (th / 2);
    draw({ x: px, y: py + th / 2, depth: py + th / 2, wallDepth: py });
  }

  private token(origin: { x: number; y: number }, tx: number, ty: number, faceKey: string, bodyKey: string, name: string) {
    const tw = TILE_W * Z;
    const th = TILE_H * Z;
    const x = origin.x + (tx - ty) * (tw / 2);
    const y = origin.y + (tx + ty) * (th / 2) + th / 2;
    const c = this.add.container(x, y).setDepth(y);
    const head = -84 * Z;
    const shadow = this.add.ellipse(0, 2, 50 * Z, 16 * Z, 0x000000, 0.3);
    const body = this.add.image(0, -72 * Z, bodyKey).setOrigin(0.5, 0).setDisplaySize(56 * Z, 76.5 * Z);
    const ring = this.add.circle(0, head, 28 * Z, COLORS.gold);
    const face = this.add.image(0, head, faceKey).setDisplaySize(50 * Z, 60 * Z);
    const mask = this.make.graphics({}).fillCircle(0, 0, 25.5 * Z);
    face.setMask(mask.createGeometryMask());
    const label = text(this, 0, head - 44 * Z, name, 16, PLATE.ink, {
      fontStyle: '700', backgroundColor: PLATE.paper, padding: { x: 6, y: 2 },
    }).setOrigin(0.5);
    c.add([shadow, body, ring, face, label]);
    c.setData('mask', mask);
    c.on('destroy', () => mask.destroy());
    const sync = () => mask.setPosition(c.x, c.y + head);
    sync();
    this.events.on('update', sync);
    this.events.once('shutdown', () => this.events.off('update', sync));
  }
}
