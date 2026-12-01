import Phaser from 'phaser';
import { W, H, COLORS, text, button } from '../ui/kit';
import { load } from '../core/save';
import { session } from '../game';
import { ABOUT_WVS } from '../core/credits';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x3a1f14, 0x3a1f14, 0x1b1410, 0x1b1410, 1).fillRect(0, 0, W, H);
    // sun over the hills of Entoto
    g.fillStyle(COLORS.clay, 1).fillCircle(W / 2, H * 0.62, 150);
    g.fillStyle(0x2a201a, 1).fillEllipse(W * 0.25, H * 0.95, 900, 260).fillEllipse(W * 0.8, H, 1000, 280);

    text(this, W / 2, 120, 'The Other Way', 84, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5);
    text(this, W / 2, 200, 'A love story. Allegedly.', 28, COLORS.sand, { fontStyle: 'italic' }).setOrigin(0.5);

    const prompt = text(this, W / 2, H - 90, 'Click to begin', 34, COLORS.cream, { fontStyle: '700' }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });

    this.input.keyboard?.once('keydown', () => this.input.emit('pointerup'));
    this.input.once('pointerup', () => {
      // Browsers only allow sound after a click or key press, so unlock it here.
      const ctx = (this.sound as Phaser.Sound.WebAudioSoundManager).context;
      ctx?.resume?.();
      prompt.destroy();
      this.showMenu();
    });
  }

  private showMenu() {
    const saved = load();
    if (saved) {
      button(this, W / 2 - 170, H - 90, 300, 72, `Continue (week ${saved.week})`, () => {
        session.state = saved;
        this.scene.start('Explore');
      });
      button(this, W / 2 + 170, H - 90, 300, 72, 'New run', () => this.scene.start('CharacterSelect'), COLORS.teal);
    } else {
      button(this, W / 2, H - 90, 340, 72, 'Start a new life', () => this.scene.start('CharacterSelect'));
    }
    button(this, W - 130, 40, 220, 50, '📊 About the data', () => this.aboutPanel(), 0x5b4b8a);
  }

  /** Credits for the World Values Survey: what it is, what it shaped, and the citation. */
  private aboutPanel() {
    const layer = this.add.container(0, 0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.85).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(0x2a201a, 1).fillRoundedRect(80, 30, W - 160, H - 60, 22);
    const title = text(this, W / 2, 54, ABOUT_WVS.title, 30, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, 120, 110, ABOUT_WVS.body.join('\n\n'), 19, COLORS.sand, { wordWrap: { width: W - 240 }, lineSpacing: 4 });
    const cite = text(this, 120, H - 170, `Source: ${ABOUT_WVS.citation}`, 14, '#c9b79c', { wordWrap: { width: W - 240 }, fontStyle: 'italic' });
    layer.add([shade, panel, title, body, cite]);
    layer.add(button(this, W / 2, H - 70, 200, 56, 'Close', () => layer.destroy(), 0x5b4b8a));
  }
}
