import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace } from '../ui/kit';
import { generateCharacter, type Character } from '../core/characters';
import { randomSeed } from '../core/rng';
import { newGame } from '../core/state';
import { session, saveNow } from '../game';
import { SECRETS, drawSecret } from '../core/secrets';

const CARD_W = 196;
const CARD_H = 448;

export class CharacterSelect extends Phaser.Scene {
  private chosen: Character | null = null;
  private cards: Phaser.GameObjects.Container[] = [];
  private go!: ReturnType<typeof button>;

  constructor() { super('CharacterSelect'); }

  create() {
    this.add.rectangle(0, 0, W, H, 0x1b1410).setOrigin(0);
    text(this, W / 2, 34, 'Who falls in love this time?', 34, COLORS.cream, { fontStyle: '700' }).setOrigin(0.5);
    button(this, 110, 34, 160, 56, '↻ Reroll', () => this.roll(), COLORS.teal);
    this.go = button(this, W - 150, 34, 260, 56, 'Fly to Addis ✈', () => this.start());
    this.go.setEnabled(false);
    this.roll();
  }

  private async roll() {
    this.cards.forEach((c) => c.destroy());
    this.cards = [];
    this.chosen = null;
    this.go.setEnabled(false);
    const seed = randomSeed();
    const people = [0, 1, 2].map((i) => generateCharacter(seed + i, 'f', 'us'))
      .concat([3, 4, 5].map((i) => generateCharacter(seed + i, 'm', 'us')));
    const gap = (W - 6 * CARD_W) / 7;
    for (const [i, p] of people.entries()) {
      const key = await loadFace(this, p);
      if (!this.scene.isActive()) return;
      this.cards.push(this.card(gap + CARD_W / 2 + i * (CARD_W + gap), 84 + CARD_H / 2, p, key));
    }
  }

  private card(x: number, y: number, p: Character, faceKey: string) {
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (on: boolean) => {
      bg.clear();
      bg.fillStyle(on ? 0x4a3226 : COLORS.panel, 1).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
      if (on) bg.lineStyle(4, COLORS.gold, 1).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    };
    draw(false);
    const face = this.add.image(0, -CARD_H / 2 + 98, faceKey).setDisplaySize(150, 180);
    const name = text(this, 0, -2, `${p.name}, ${p.age}`, 24, COLORS.cream, { fontStyle: '700' }).setOrigin(0.5, 0);
    const town = text(this, 0, 30, p.hometown, 16, COLORS.sand).setOrigin(0.5, 0);
    const vals = text(this, 0, 58, `Values\n${p.values.join(' · ')}`, 16, COLORS.cream, { align: 'center', wordWrap: { width: CARD_W - 20 } }).setOrigin(0.5, 0);
    const traits = text(this, 0, vals.y + vals.height + 8, p.traits.join(', '), 16, '#f2a541', { fontStyle: 'italic' }).setOrigin(0.5, 0);
    const money = text(this, 0, traits.y + traits.height + 8, `$${p.money.toLocaleString()} saved`, 16, COLORS.sand).setOrigin(0.5, 0);
    const secret = text(this, 0, money.y + money.height + 6, `🤫 ${SECRETS[drawSecret(p.seed)].label}`, 15, '#e8a0a0', { fontStyle: 'italic' }).setOrigin(0.5, 0);
    c.add([bg, face, name, town, vals, traits, money, secret]);
    c.setSize(CARD_W, CARD_H).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      this.chosen = p;
      this.cards.forEach((k) => (k.getData('draw') as (b: boolean) => void)(k === c));
      this.go.setEnabled(true);
    });
    c.setData('draw', draw);
    return c;
  }

  private start() {
    if (!this.chosen) return;
    session.state = newGame(randomSeed(), this.chosen);
    saveNow();
    this.scene.start('Explore', { arriving: true });
  }
}
