import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, DISPLAY, plateText, paperPanel, INK } from '../ui/kit';
import { session, saveNow } from '../game';
import { ENDING_TIMING } from '../art/finaleMap';
import { computeEnding, ENDINGS } from '../core/endings';
import { curtainCall } from '../core/week';
import { ABOUT_WVS } from '../core/credits';
import { libraryTellAll, type TellAllLine } from '../core/tellall/library';
import { chooseTellAllEngine, detectEnv } from '../core/tellall/capability';
import { aiTellAll } from '../core/tellall/ai';
import { voice } from '../core/voice/player';
import { clipFor } from '../core/voice/clips';
import { parseVoiceId, variantFor } from '../core/voice/id';
import { mountVoiceToggle } from '../core/voice/toggle';
import { mountDebugPanel } from '../ui/debugPanel';
import { isScreen, placementsIn } from '../data/gallery';
import { hangRoom, hitBanana } from '../ui/wallArt';

/** An original face for the host. Not a real person; the same one every show. */
const HOST = { faceSeed: 1701, gender: 'f' as const, region: 'any' as const };

/** The reunion special: the year, replayed on the couch. Day ink, not the night HUD. */
export class TellAll extends Phaser.Scene {
  private lines: TellAllLine[] = [];
  private i = 0;
  private lineText!: Phaser.GameObjects.Text;
  private speakerText!: Phaser.GameObjects.Text;
  private host?: Phaser.GameObjects.Container;
  private hostLeft = false;
  private youRing!: Phaser.GameObjects.Arc;
  private themRing!: Phaser.GameObjects.Arc;

  constructor() { super('TellAll'); }

  async create() {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    if (!st.flags.ending) curtainCall(st);
    const ending = computeEnding(st);
    st.flags.ending = ending;
    saveNow();

    const g = this.add.graphics();
    g.fillGradientStyle(0x1f2c56, 0x1f2c56, 0x2b2d42, 0x2b2d42, 1).fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) g.fillStyle(0xe8b14a, 0.08).fillTriangle(W / 2, -40, i * 160 - 40, H, i * 160 + 40, H);
    g.fillStyle(0x1f2c56, 1).fillRect(48, 96, W - 96, 88);
    g.lineStyle(2, 0x1d1712, 1).strokeRect(48, 96, W - 96, 88);
    g.fillStyle(COLORS.rust, 1).fillRoundedRect(W / 2 - 360, 250, 720, 80, 30);
    plateText(this, W / 2, 28, 'The Tell-All', 40, { fontFamily: DISPLAY }, 0.5, 0);
    plateText(this, W / 2, 84, ENDINGS[ending].title, 22, { fontStyle: '600' }, 0.5, 0);
    const dialogue = this.add.graphics();
    paperPanel(dialogue, 70, 330, W - 140, 230, 16);

    await hangRoom(this, 'tellall', placementsIn('tellall').filter(isScreen));
    if (!this.scene.isActive()) return;

    for (const [who, x] of [[st.player, W / 2 - 180], [st.partner, W / 2 + 180]] as const) {
      const key = await loadFace(this, who);
      const img = this.add.image(x, 200, key).setDisplaySize(120, 144).setDepth(10);
      const mask = this.make.graphics({}).fillCircle(x, 200, 62);
      img.setMask(mask.createGeometryMask());
    }
    const hostKey = await loadFace(this, HOST);
    this.host = this.add.container(W / 2, 206);
    const ring = this.add.circle(0, 0, 54, 0xe8b14a);
    const hostFace = this.add.image(0, 0, hostKey).setDisplaySize(96, 116);
    const hostMask = this.make.graphics({}).fillCircle(W / 2, 206, 46);
    hostFace.setMask(hostMask.createGeometryMask());
    const hostName = plateText(this, 0, -74, 'Host', 16, { fontStyle: '700' });
    this.host.add([ring, hostFace, hostName]);

    this.speakerText = text(this, W / 2, 348, '', 22, INK, { fontStyle: '800' }).setOrigin(0.5, 0);
    this.lineText = text(this, W / 2, 384, '', 22, INK, { align: 'center', wordWrap: { width: W - 220 } }).setOrigin(0.5, 0);
    this.youRing = this.add.circle(W / 2 - 180, 200, 78, 0x000000, 0).setStrokeStyle(8, 0x1d1712, 0);
    this.themRing = this.add.circle(W / 2 + 180, 200, 78, 0x000000, 0).setStrokeStyle(8, 0x1d1712, 0);
    const unlock = () => voice.unlock();
    this.input.on('pointerdown', unlock);
    this.input.keyboard?.on('keydown', unlock);
    mountVoiceToggle(this, W - 100, 36);
    mountDebugPanel(this);
    this.events.once('shutdown', () => voice.stop());

    const engine = chooseTellAllEngine(detectEnv());
    const start = (lines: TellAllLine[]) => {
      this.lines = lines;
      this.i = 0;
      this.children.list.filter((o) => o.getData?.('choice')).forEach((o) => o.destroy());
      this.show();
      this.input.on('pointerup', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        if (hitBanana(over)) return; // the hidden banana is the only thing a painting answers
        this.advance();
      });
      this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { if ([' ', 'Enter', 'ArrowRight'].includes(e.key)) this.advance(); });
    };
    if (engine === 'webllm') {
      this.lineText.setText('Who should write tonight\'s Tell-All?');
      const ai = button(this, W / 2 - 220, H - 70, 400, 70, '✨ The AI (on this computer)', async () => {
        ai.destroy(); lib.destroy();
        try {
          start(await aiTellAll(st, ending, (p) => this.lineText.setText(`Getting the AI ready (first time only, use Wi-Fi)…\n${p}`)));
        } catch {
          start(libraryTellAll(st, ending, Date.now() % 100000));
        }
      });
      const lib = button(this, W / 2 + 220, H - 70, 400, 70, '📜 The show\'s writers (instant)', () => { ai.destroy(); lib.destroy(); start(libraryTellAll(st, ending, Date.now() % 100000)); }, COLORS.teal);
      ai.setData('choice', true); lib.setData('choice', true);
    } else {
      const lines = libraryTellAll(st, ending, st.seed);
      lines.unshift({ speaker: 'HOST', text: "The AI can't run on this computer, so the show's writers take over." });
      start(lines);
    }
  }

  private show() {
    const l = this.lines[this.i];
    if (!l) return;
    this.children.list.filter((o) => o.getData?.('hint')).forEach((o) => o.destroy());
    this.speakerText.setText(l.speaker === 'VERDICT' ? '— THE VERDICT —' : l.speaker === 'YOU' ? session.state!.player.name.toUpperCase() : l.speaker === 'PARTNER' ? session.state!.partner.name.toUpperCase() : l.speaker);
    this.speakerText.setColor(INK);
    this.lineText.setText(l.text).setColor(INK).setFontSize(l.speaker === 'VERDICT' ? 26 : 22);
    const you = l.speaker === 'YOU';
    const them = l.speaker === 'PARTNER';
    this.youRing.setStrokeStyle(you ? 8 : 0, 0x1d1712, 1).setVisible(you);
    this.themRing.setStrokeStyle(them ? 8 : 0, 0x1d1712, 1).setVisible(them);
    this.playVoice(l);
    if (this.i === this.lines.length - 1) {
      this.dismissHost();
      plateText(this, W / 2, H - 120, ABOUT_WVS.short, 15, { align: 'center', wordWrap: { width: W - 240 } }, 0.5, 1);
      button(this, W / 2, H - 60, 320, 64, 'Walk on', () => {
        voice.stop();
        this.scene.start('Finale', { play: true });
      });
    } else {
      plateText(this, W - 30, H - 30, 'click or space', 18, {}, 1, 1).setData('hint', true);
    }
  }

  /** The host fades, and the couple is left to walk on. */
  private dismissHost() {
    if (this.hostLeft || !this.host) return;
    this.hostLeft = true;
    this.tweens.add({ targets: this.host, alpha: 0, duration: ENDING_TIMING.hostFade, ease: 'Sine.In' });
  }

  private playVoice(l: { voiceId?: string; text: string }) {
    if (!l.voiceId) { voice.stop(); return; }
    const parsed = parseVoiceId(l.voiceId);
    const st = session.state;
    if (!parsed || !st) { voice.stop(); return; }
    const variant = variantFor(parsed.speaker, { partner: st.partner.gender, player: st.player.gender });
    if (!variant) { voice.stop(); return; }
    const clip = clipFor(l.voiceId);
    if (clip) this.lineText.setText(`${l.text}\n${clip.spokenText}`);
    void voice.play({ country: parsed.country, id: l.voiceId, variant });
  }

  private advance() {
    if (!this.lines.length || this.i >= this.lines.length - 1) return;
    this.i += 1;
    this.show();
  }
}
