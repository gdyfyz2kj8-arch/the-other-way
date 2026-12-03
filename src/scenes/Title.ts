import Phaser from 'phaser';
import { W, H, COLORS, text, button, DISPLAY } from '../ui/kit';
import { PASTEL } from '../ui/theme';
import { showGuide, HOW_TO_PLAY } from '../ui/tutorial';
import { load } from '../core/save';
import { session } from '../game';
import { ABOUT_WVS } from '../core/credits';
import { audio } from '../core/audio/manager';
import { tagSfx } from '../core/audio/tags';
import { voice } from '../core/voice/player';
import { mountVoiceToggle } from '../core/voice/toggle';
import { debugQuery, debugSceneFor, jumpDebugRun } from '../core/debug';
import { mountDebugPanel } from '../ui/debugPanel';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const q = debugQuery();
    if (!session.jumpUsed && q.week != null) {
      session.jumpUsed = true;
      const st = jumpDebugRun(q.week, null);
      this.scene.start(debugSceneFor(st));
      return;
    }
    if (audio.isUnlocked()) void audio.playCue({ place: 'title' }, this);
    const g = this.add.graphics();
    // a painted evening: night-blue sky easing into rose, a soft sun, layered green hills
    g.fillGradientStyle(PASTEL.night, PASTEL.night, PASTEL.rose, PASTEL.rose, 1).fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) g.fillStyle(PASTEL.wheat, 0.25 + (i % 4) * 0.15).fillCircle((i * 197) % W, (i * 71) % 300, 1.5 + (i % 3));
    g.fillStyle(PASTEL.gold, 0.18).fillCircle(W / 2, H * 0.64, 210);
    g.fillStyle(0xffd27a, 1).fillCircle(W / 2, H * 0.64, 150);
    g.fillStyle(PASTEL.cloud, 0.55).fillEllipse(W * 0.2, H * 0.42, 360, 40).fillEllipse(W * 0.78, H * 0.36, 300, 34);
    g.fillStyle(PASTEL.seafoam, 1).fillEllipse(W * 0.75, H * 0.92, 1100, 300);
    g.fillStyle(PASTEL.sage, 1).fillEllipse(W * 0.2, H * 0.98, 1000, 280);
    g.fillStyle(0x4f7f6a, 1).fillEllipse(W * 0.6, H * 1.06, 1300, 220);

    text(this, W / 2, 120, 'The Other Way', 84, COLORS.cream, { fontFamily: DISPLAY, shadow: { offsetY: 3, color: '#1f2c56', blur: 8, fill: true } }).setOrigin(0.5);
    text(this, W / 2, 200, 'A love story. Allegedly.', 28, COLORS.sand, { fontStyle: 'italic' }).setOrigin(0.5);

    const prompt = text(this, W / 2, H - 90, 'Click to begin', 34, COLORS.cream, { fontStyle: '700' }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });

    this.input.keyboard?.once('keydown', () => this.input.emit('pointerup'));
    this.input.once('pointerup', () => {
      // Browsers only allow sound after a click or key press, so unlock it here.
      const ctx = (this.sound as Phaser.Sound.WebAudioSoundManager).context;
      ctx?.resume?.();
      voice.unlock();
      audio.unlock();
      void audio.playCue({ place: 'title' }, this);
      prompt.destroy();
      this.showMenu();
    });
  }

  private showMenu() {
    const saved = load();
    if (saved) {
      tagSfx(button(this, W / 2 - 170, H - 90, 300, 72, `Continue (week ${saved.week})`, () => {
        session.debug = false;
        session.state = saved;
        this.scene.start('Explore');
      }), 'ui_confirm');
      tagSfx(button(this, W / 2 + 170, H - 90, 300, 72, 'New run', () => this.scene.start('CharacterSelect'), COLORS.teal), 'ui_confirm');
    } else {
      tagSfx(button(this, W / 2, H - 90, 340, 72, 'Start a new life', () => this.scene.start('CharacterSelect')), 'ui_confirm');
    }
    button(this, W - 130, 40, 220, 50, '📊 About the data', () => this.aboutPanel(), COLORS.plum);
    button(this, 130, 40, 220, 50, '❓ How to play', () => showGuide(this, HOW_TO_PLAY), COLORS.teal);
    mountVoiceToggle(this, W / 2, 40);
    mountDebugPanel(this);
  }

  /** Credits for the World Values Survey: what it is, what it shaped, and the citation. */
  private aboutPanel() {
    const layer = this.add.container(0, 0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.85).setOrigin(0).setInteractive();
    const panel = this.add.graphics().fillStyle(COLORS.panel, 1).fillRoundedRect(80, 30, W - 160, H - 60, 22);
    const title = text(this, W / 2, 54, ABOUT_WVS.title, 30, COLORS.cream, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, 120, 110, ABOUT_WVS.body.join('\n\n'), 19, COLORS.sand, { wordWrap: { width: W - 240 }, lineSpacing: 4 });
    const cite = text(this, 120, H - 170, `Source: ${ABOUT_WVS.citation}`, 14, '#c9b79c', { wordWrap: { width: W - 240 }, fontStyle: 'italic' });
    layer.add([shade, panel, title, body, cite]);
    layer.add(tagSfx(button(this, W / 2, H - 70, 200, 56, 'Close', () => layer.destroy(), COLORS.plum), 'ui_back'));
  }
}
