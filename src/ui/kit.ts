import Phaser from 'phaser';
import { faceSvg, bodySvg } from '../core/faces';
import { tintSvg, type Dream } from '../core/fightSmoke';
import type { Gender, Character } from '../core/characters';
import { DS, FONTS, css } from './theme';
import { DUSK_EDGE, DUSK_FILL, DUSK_INK, INK, INK_MUTED, PLATE_FILL, PLATE_INK, hexOf, inkFor, type Tone } from './ink';

export { INK, INK_MUTED, DUSK_INK, PLATE_FILL, PLATE_INK };
export type { Tone };

/** A line of ink on a cream plate. Scenes use this wherever words would otherwise sit on the painting. */
export type InkPlate = Phaser.GameObjects.Container & {
  text: string;
  setText(next: string): InkPlate;
  setVisible(on: boolean): InkPlate;
};

export const W = 1280;
export const H = 720; // 16:9, for a computer screen
// From the design system's Dusk theme (see ./theme.ts).
export const COLORS = {
  ink: '#10303a',
  cream: DS.ink.dusk,
  sand: DS.inkMuted.dusk,
  clay: DS.vermilion,
  clayHex: css(DS.vermilion),
  teal: DS.harmony,
  gold: DS.saffron,
  dark: DS.paper.dusk,
  panel: DS.paperRaised.dusk,
  selected: 0x24505c,
  plum: DS.plum,
  rust: DS.rust,
};
export const FONT = FONTS.ui;
export const DISPLAY = FONTS.display;
export const HAND = FONTS.hand;

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size = 24, color: string = INK, extra: Phaser.Types.GameObjects.Text.TextStyle = {}) {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
}

/**
 * Words on a light plate with a 2px ink edge, so they stay readable on navy,
 * on a painted shirt, or on a cream table.
 */
export function plateText(
  scene: Phaser.Scene, x: number, y: number, s: string, size = 18,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {}, originX = 0.5, originY = 0.5, tone: Tone = 'day',
): InkPlate {
  const color = tone === 'dusk' ? DUSK_INK : ((extra.color as string) || INK);
  const fill = tone === 'dusk' ? DUSK_FILL : PLATE_FILL;
  const edge = tone === 'dusk' ? DUSK_EDGE : PLATE_INK;
  const t = text(scene, 0, 0, s, size, color, { fontStyle: '600', align: 'center', ...extra, color }).setOrigin(0.5, 0.5);
  const g = scene.add.graphics();
  const c = scene.add.container(x, y, [g, t]);
  const draw = () => {
    const w = Math.max(t.width + 18, 28);
    const h = Math.max(t.height + 12, 22);
    const ox = (0.5 - originX) * w;
    const oy = (0.5 - originY) * h;
    g.clear();
    g.fillStyle(fill, 1).fillRoundedRect(ox - w / 2, oy - h / 2, w, h, 8);
    g.lineStyle(2, edge, 1).strokeRoundedRect(ox - w / 2, oy - h / 2, w, h, 8);
    t.setPosition(ox, oy);
    c.setSize(w, h);
  };
  draw();
  const plate = c as InkPlate;
  // Object.assign would copy the getter's current value and then freeze it.
  Object.defineProperty(plate, 'text', { get: () => t.text, enumerable: true });
  plate.setText = (next: string) => { t.setText(next); draw(); return plate; };
  return plate;
}

/** A cream panel with a 2px ink edge. Night stays behind it; the words go on the paper. */
export function paperPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, radius = 18, tone: Tone = 'day') {
  const fill = tone === 'dusk' ? DUSK_FILL : PLATE_FILL;
  const edge = tone === 'dusk' ? DUSK_EDGE : PLATE_INK;
  g.fillStyle(fill, 1).fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(2, edge, 1).strokeRoundedRect(x, y, w, h, radius);
  return g;
}

/** A rounded button: hover highlights it, click (or its keyboard shortcut) presses it. */
export function button(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onTap: () => void, fill: number = COLORS.clay) {
  const c = scene.add.container(x, y);
  const bg = scene.add.graphics();
  const draw = (alpha: number) => {
    bg.clear();
    bg.fillStyle(0x000000, 0.28).fillRoundedRect(-w / 2, -h / 2 + 3, w, h, 12); // the pressed-down lip
    bg.fillStyle(fill, alpha);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
  };
  draw(1);
  let inkColor = inkFor(hexOf(fill));
  const t = text(scene, 0, 0, label, Math.min(26, Math.max(16, h * 0.42)), inkColor, { fontStyle: '700', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5);
  c.add([bg, t]);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerover', () => draw(0.85));
  c.on('pointerdown', () => draw(0.7));
  c.on('pointerout', () => { draw(1); t.setColor(inkColor); });
  c.on('pointerup', () => { draw(1); onTap(); });
  return Object.assign(c, {
    setEnabled(on: boolean) {
      c.setAlpha(on ? 1 : 0.4);
      if (on) c.setInteractive(); else c.disableInteractive();
    },
    setLabel(s: string) { t.setText(s); },
    setInk(color: string) { inkColor = color; t.setColor(color); },
  });
}

export interface PortraitMood { dream?: Dream; band?: number }

/** Turn a generated face into a Phaser texture (once per seed, and once per dream band). */
export function loadFace(scene: Phaser.Scene, who: Pick<Character, 'faceSeed' | 'gender' | 'region'>, mood?: PortraitMood): Promise<string> {
  const { faceSeed: seed, gender, region } = who;
  const suffix = mood?.dream ? `-${mood.dream}-w${mood.band ?? 0}` : '';
  const key = `face-${gender}-${region}-${seed}${suffix}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (!scene.textures.exists(key)) scene.textures.addImage(key, img);
      resolve(key);
    };
    const svg = faceSvg(seed, { gender: gender as Gender, region });
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mood?.dream ? tintSvg(svg, mood.dream) : svg);
  });
}

export function meterBar(scene: Phaser.Scene, x: number, y: number, w: number, label: string, color: number) {
  const g = scene.add.graphics();
  const t = text(scene, x, y - 22, label, 16, INK, { fontStyle: '700' });
  return {
    parts: [g, t] as Phaser.GameObjects.GameObject[],
    set(v: number) {
      g.clear();
      g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y, w, 10, 5);
      g.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(4, (w * Math.max(0, Math.min(100, v))) / 100), 10, 5);
    },
    destroy() { g.destroy(); t.destroy(); },
  };
}

/** The body that goes under a face (hands, feet, clothes), as a Phaser texture. */
export function loadBody(scene: Phaser.Scene, who: Pick<Character, 'faceSeed' | 'gender' | 'region'>, mood?: PortraitMood): Promise<string> {
  const { faceSeed: seed, gender, region } = who;
  const suffix = mood?.dream ? `-${mood.dream}-w${mood.band ?? 0}` : '';
  const key = `body-${gender}-${region}-${seed}${suffix}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (!scene.textures.exists(key)) scene.textures.addImage(key, img);
      resolve(key);
    };
    const svg = bodySvg(seed, { gender: gender as Gender, region });
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mood?.dream ? tintSvg(svg, mood.dream) : svg);
  });
}
