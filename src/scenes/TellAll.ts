import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, DISPLAY } from '../ui/kit';
import { clearSavedRun, session, saveNow } from '../game';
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
import { audio } from '../core/audio/manager';
import { endingKey } from '../core/audio/catalog';
import { tagSfx } from '../core/audio/tags';

const COLOR: Record<TellAllLine['speaker'], string> = {
  HOST: '#e8b14a', YOU: '#f3ead4', PARTNER: '#e8a0a0', FAMILY: '#a8d0c8', AUDIENCE: '#9a9a9a', VERDICT: '#ffffff',
};

/** The reunion special: the year, replayed on the couch. */
export class TellAll extends Phaser.Scene {
  private lines: TellAllLine[] = [];
  private i = 0;
  private lineText!: Phaser.GameObjects.Text;
  private speakerText!: Phaser.GameObjects.Text;

  constructor() { super('TellAll'); }

  async create() {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    const secretWasOut = st.secret.revealed;
    if (!st.flags.ending) curtainCall(st); // an unconfessed secret comes out on the couch
    const ending = computeEnding(st);
    st.flags.ending = ending;
    saveNow();
    if (!secretWasOut && st.secret.revealed) void audio.sfx('drama_sting', this);
    void audio.playCue({ place: 'tellall' }, this);
    const sting = endingKey(ending);
    if (sting) void audio.playStinger(sting, this);

    const g = this.add.graphics();
    g.fillGradientStyle(0x1f2c56, 0x1f2c56, 0x2b2d42, 0x2b2d42, 1).fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) g.fillStyle(0xe8b14a, 0.08).fillTriangle(W / 2, -40, i * 160 - 40, H, i * 160 + 40, H); // stage lights
    g.fillStyle(COLORS.rust, 1).fillRoundedRect(W / 2 - 360, 250, 720, 80, 30); // the couch
    text(this, W / 2, 30, 'The Tell-All', 48, '#e8b14a', { fontFamily: DISPLAY }).setOrigin(0.5, 0);
    text(this, W / 2, 84, ENDINGS[ending].title, 22, COLORS.sand, { fontStyle: 'italic' }).setOrigin(0.5, 0);

    for (const [who, x] of [[st.player, W / 2 - 180], [st.partner, W / 2 + 180]] as const) {
      const key = await loadFace(this, who);
      const img = this.add.image(x, 200, key).setDisplaySize(120, 144);
      const mask = this.make.graphics({}).fillCircle(x, 200, 62);
      img.setMask(mask.createGeometryMask());
    }

    this.speakerText = text(this, W / 2, 352, '', 22, '#e8b14a', { fontStyle: '800' }).setOrigin(0.5, 0);
    this.lineText = text(this, W / 2, 388, '', 24, COLORS.cream, { align: 'center', wordWrap: { width: W - 200 } }).setOrigin(0.5, 0);
    mountVoiceToggle(this, W - 100, 36);
    mountDebugPanel(this);
    this.events.once('shutdown', () => voice.stop());

    const engine = chooseTellAllEngine(detectEnv());
    const start = (lines: TellAllLine[]) => {
      this.lines = lines;
      this.i = 0;
      this.children.list.filter((o) => o.getData?.('choice')).forEach((o) => o.destroy());
      this.show();
      this.input.on('pointerup', () => this.advance());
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
      start(libraryTellAll(st, ending, Date.now() % 100000));
    }
  }

  private show() {
    const l = this.lines[this.i];
    if (!l) return;
    this.children.list.filter((o) => o.getData?.('hint')).forEach((o) => o.destroy());
    this.speakerText.setText(l.speaker === 'VERDICT' ? '— THE VERDICT —' : l.speaker === 'YOU' ? session.state!.player.name.toUpperCase() : l.speaker === 'PARTNER' ? session.state!.partner.name.toUpperCase() : l.speaker);
    this.speakerText.setColor(COLOR[l.speaker]);
    this.lineText.setText(l.text).setFontSize(l.speaker === 'VERDICT' ? 30 : 24);
    this.playVoice(l);
    if (this.i === this.lines.length - 1) {
      text(this, W / 2, H - 112, ABOUT_WVS.short, 13, '#c9b79c', { fontStyle: 'italic', align: 'center', wordWrap: { width: W - 200 } }).setOrigin(0.5);
      tagSfx(button(this, W / 2, H - 60, 320, 64, 'Start a new life', () => {
        clearSavedRun();
        session.debug = false;
        session.state = null;
        this.scene.start('CharacterSelect');
      }), 'ui_confirm');
    } else {
      text(this, W - 30, H - 30, 'click or space ▸', 18, COLORS.sand).setOrigin(1, 1).setData('hint', true);
    }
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
