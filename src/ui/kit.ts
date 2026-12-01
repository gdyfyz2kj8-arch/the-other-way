import Phaser from 'phaser';
import { faceSvg } from '../core/faces';
import type { Gender, Character } from '../core/characters';

export const W = 1280;
export const H = 720; // 16:9, for a computer screen
export const COLORS = {
  ink: '#1b1410',
  cream: '#f3e6cf',
  sand: '#e8d5b5',
  clay: 0xc8553d,
  clayHex: '#c8553d',
  teal: 0x2e6f74,
  gold: 0xf2a541,
  dark: 0x1b1410,
  panel: 0x2a201a,
};
export const FONT = '-apple-system, "SF Pro Rounded", system-ui, sans-serif';

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size = 24, color = COLORS.cream, extra: Phaser.Types.GameObjects.Text.TextStyle = {}) {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
}

/** A rounded button: hover highlights it, click (or its keyboard shortcut) presses it. */
export function button(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onTap: () => void, fill = COLORS.clay) {
  const c = scene.add.container(x, y);
  const bg = scene.add.graphics();
  const draw = (alpha: number) => {
    bg.clear();
    bg.fillStyle(fill, alpha);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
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

/** Turn a generated face into a Phaser texture (once per seed). */
export function loadFace(scene: Phaser.Scene, who: Pick<Character, 'faceSeed' | 'gender' | 'region'>): Promise<string> {
  const { faceSeed: seed, gender, region } = who;
  const key = `face-${gender}-${region}-${seed}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (!scene.textures.exists(key)) scene.textures.addImage(key, img);
      resolve(key);
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(faceSvg(seed, { gender: gender as Gender, region }));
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
