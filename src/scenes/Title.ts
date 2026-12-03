import Phaser from 'phaser';
import { W, H, COLORS, text, button, DISPLAY, INK, paperPanel, plateText } from '../ui/kit';
import { PASTEL } from '../ui/theme';
import { showGuide, HOW_TO_PLAY } from '../ui/tutorial';
import { load, saveBlurb } from '../core/save';
import { session } from '../game';
import { packOf } from '../data/packs';
import { CREDITS_CONTINUE, CREDITS_TITLE, OPENING_CREDITS } from '../data/credits';
import { ABOUT_WVS } from '../core/credits';
import { audio } from '../core/audio/manager';
import { tagSfx } from '../core/audio/tags';
import { voice } from '../core/voice/player';
import { mountVoiceToggle } from '../core/voice/toggle';
import { debugQuery, debugSceneFor, jumpDebugRun } from '../core/debug';
import { mountDebugPanel } from '../ui/debugPanel';
import { isScreen, placementsIn } from '../data/gallery';
import { bananaLine, hangRoom, hitBanana } from '../ui/wallArt';

const CREDITS_SEEN = 'tow-credits-seen';
const seenCredits = () => { try { return localStorage.getItem(CREDITS_SEEN) === '1'; } catch { return false; } };
const markCreditsSeen = () => { try { localStorage.setItem(CREDITS_SEEN, '1'); } catch { /* private mode */ } };

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  async create() {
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
    // a short fence in the lower-left hills; the little diamond leans on it
    g.fillStyle(0x6a4a32, 1);
    g.lineStyle(3, 0x1d1712, 1);
    for (const x of [78, 118, 158]) {
      g.fillRect(x, 548, 6, 36);
      g.strokeRect(x, 548, 6, 36);
    }
    g.fillRect(70, 556, 100, 5);
    g.strokeRect(70, 556, 100, 5);

    plateText(this, W / 2, 150, 'The Other Way', 64, { fontFamily: DISPLAY });
    const count = plateText(this, 24, 470, bananaLine(), 16, {}, 0, 0).setDepth(30);
    // The first click or key is what browsers require before sound can play.
    const unlock = () => {
      const ctx = (this.sound as Phaser.Sound.WebAudioSoundManager).context;
      ctx?.resume?.();
      voice.unlock();
      audio.unlock();
      void audio.playCue({ place: 'title' }, this);
    };
    this.input.keyboard?.on('keydown', unlock);
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (hitBanana(over)) return;
      unlock();
    });

    await hangRoom(this, 'title', placementsIn('title').filter(isScreen), { onFound: () => count.setText(bananaLine()) });
    if (!this.scene.isActive()) return;

    const saved = load();
    this.loadDetail = saved
      ? saveBlurb({ week: saved.week, partner: saved.partner, countryName: packOf(saved).name })
      : 'No saved game yet';
    tagSfx(button(this, 430, 600, 340, 76, 'New game', () => { unlock(); this.newGame(!!saved); }, COLORS.teal), 'ui_confirm');
    const loadBtn = tagSfx(button(this, 850, 600, 340, 76, 'Load game', () => {
      unlock();
      if (!saved) return;
      session.debug = false;
      session.state = saved;
      this.scene.start('Explore');
    }), 'ui_confirm');
    loadBtn.setEnabled(!!saved);
    plateText(this, 850, 656, this.loadDetail, 18, { align: 'center', wordWrap: { width: 400 }, fontStyle: '600' }, 0.5, 0);
    plateText(this, W / 2, 220, 'A love story. Allegedly.', 28);
    button(this, W - 130, 40, 220, 50, '📊 About the data', () => { unlock(); this.aboutPanel(); }, COLORS.plum);
    button(this, W - 130, 108, 240, 50, 'Mushroom Park', () => { unlock(); this.scene.start('Finale', { visit: true }); }, COLORS.plum);
    button(this, 130, 40, 220, 50, '❓ How to play', () => { unlock(); showGuide(this, HOW_TO_PLAY); }, COLORS.teal);
    button(this, 130, 108, 220, 50, 'Credits', () => { unlock(); this.showCredits(false); }, COLORS.plum);
    mountVoiceToggle(this, W / 2, 40);
    mountDebugPanel(this);
    if (!seenCredits()) this.showCredits(true);
  }

  /** Shown once at the start, and again from the Credits button. Ink on a cream plate. */
  private showCredits(markSeen: boolean) {
    const layer = this.add.container(0, 0).setDepth(3000);
    const shade = this.add.rectangle(0, 0, W, H, 0x071018, 1).setOrigin(0).setInteractive();
    const panel = this.add.graphics();
    paperPanel(panel, 36, 12, W - 72, H - 24, 18);
    layer.add([shade, panel]);
    let y = 26;
    const title = text(this, W / 2, y, CREDITS_TITLE, 36, INK, { fontFamily: DISPLAY }).setOrigin(0.5, 0);
    layer.add(title);
    y += title.height + 8;
    const wrap = W - 140;
    for (const section of OPENING_CREDITS) {
      const head = text(this, W / 2, y, section.heading, 20, INK, { fontStyle: '700' }).setOrigin(0.5, 0);
      layer.add(head);
      y += head.height + 2;
      const body = text(this, W / 2, y, section.lines.join('\n'), 16, INK, {
        align: 'center', wordWrap: { width: wrap }, lineSpacing: 3,
      }).setOrigin(0.5, 0);
      layer.add(body);
      y += body.height + 10;
    }
    layer.add(button(this, W / 2, H - 48, 280, 56, CREDITS_CONTINUE, () => {
      if (markSeen) markCreditsSeen();
      layer.destroy();
    }, COLORS.teal));
  }

  /** The line under Load game. Tests read it. */
  loadDetail = '';

  private newGame(hasSave: boolean) {
    if (!hasSave) return this.scene.start('CharacterSelect');
    const layer = this.add.container(0, 0).setDepth(80);
    const shade = this.add.rectangle(0, 0, W, H, 0x071018, 0.94).setOrigin(0).setInteractive();
    const panel = this.add.graphics();
    paperPanel(panel, W / 2 - 360, 160, 720, 360, 20);
    const title = text(this, W / 2, 190, 'Start a new game?', 36, INK, { fontFamily: DISPLAY }).setOrigin(0.5, 0);
    const body = text(this, W / 2, 260, `This replaces the game you saved.\n${this.loadDetail}`, 22, INK, { align: 'center', wordWrap: { width: 620 } }).setOrigin(0.5, 0);
    layer.add([shade, panel, title, body]);
    layer.add(button(this, W / 2 - 170, 440, 300, 70, 'Keep this save', () => layer.destroy(), COLORS.teal));
    layer.add(button(this, W / 2 + 170, 440, 300, 70, 'Replace it', () => this.scene.start('CharacterSelect'), COLORS.plum));
  }

  /** Credits for the World Values Survey: what it is, what it shaped, and the citation. */
  private aboutPanel() {
    const layer = this.add.container(0, 0).setDepth(50);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.85).setOrigin(0).setInteractive();
    const panel = this.add.graphics();
    paperPanel(panel, 80, 30, W - 160, H - 60, 22);
    const title = text(this, W / 2, 48, ABOUT_WVS.title, 28, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    const body = text(this, 120, 92, ABOUT_WVS.body.join('\n\n'), 17, INK, { wordWrap: { width: W - 240 }, lineSpacing: 3 });
    const cite = text(this, 120, H - 168, ABOUT_WVS.citation, 13, INK, { wordWrap: { width: W - 240 } });
    layer.add([shade, panel, title, body, cite]);
    layer.add(tagSfx(button(this, W / 2, H - 70, 200, 56, 'Close', () => layer.destroy(), COLORS.plum), 'ui_back'));
  }
}
