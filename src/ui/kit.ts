import Phaser from 'phaser';
import { faceSvg, bodySvg } from '../core/faces';
import { tintSvg, type Dream } from '../core/fightSmoke';
import type { Gender, Character } from '../core/characters';
import { DS, FONTS, css } from './theme';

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

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size = 24, color: string = COLORS.cream, extra: Phaser.Types.GameObjects.Text.TextStyle = {}) {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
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
  const t = text(scene, 0, 0, label, Math.min(26, h * 0.4), COLORS.cream, { fontStyle: '600', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5);
  c.add([bg, t]);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerover', () => { draw(0.85); t.setColor('#ffffff'); });
  c.on('pointerdown', () => draw(0.7));
  c.on('pointerout', () => { draw(1); t.setColor(COLORS.cream); });
  c.on('pointerup', () => { draw(1); onTap(); });
  return Object.assign(c, {
    setEnabled(on: boolean) {
      c.setAlpha(on ? 1 : 0.4);
      if (on) c.setInteractive(); else c.disableInteractive();
    },
    setLabel(s: string) { t.setText(s); },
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
  const t = text(scene, x, y - 22, label, 16, COLORS.sand);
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
