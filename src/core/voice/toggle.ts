import type Phaser from 'phaser';
import { button, COLORS, H, W } from '../../ui/kit';
import { audio } from '../audio/manager';
import type { AudioSettings, ChannelPrefs } from '../audio/prefs';
import { voice, type VoicePrefs } from './player';

export function channelLabel(name: string, p: ChannelPrefs): string {
  if (p.muted || p.volume <= 0) return `${name} off`;
  if (p.volume < 0.8) return `${name} quiet`;
  return `${name} on`;
}

export function voiceLabel(p: VoicePrefs): string {
  return channelLabel('Voice', p);
}

export function soundLabel(s: AudioSettings): string {
  const all = [s.voice, s.music, s.sfx];
  if (all.every((c) => c.muted || c.volume <= 0)) return 'Sound off';
  if (all.every((c) => !c.muted && c.volume >= 0.8)) return 'Sound on';
  return 'Sound quiet';
}

function liveSettings(): AudioSettings {
  const s = audio.snapshot();
  s.voice = { muted: voice.prefs.muted, volume: voice.prefs.volume };
  return s;
}

/**
 * The mute / volume control. Opens Voice, Music, and Effects.
 * Each one cycles full, quiet, mute, and remembers it.
 */
export function mountVoiceToggle(scene: Phaser.Scene, x: number, y: number) {
  let panel: Phaser.GameObjects.Container | null = null;
  let onOutside: ((p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => void) | null = null;

  const summary = () => soundLabel(liveSettings());
  const close = () => {
    if (onOutside) {
      scene.input.off('pointerup', onOutside);
      onOutside = null;
    }
    panel?.destroy();
    panel = null;
    b.setLabel(summary());
  };

  const b = button(scene, x, y, 168, 46, summary(), () => {
    if (panel) { close(); return; }
    open();
  }, COLORS.plum);
  b.setDepth(2000).setScrollFactor(0);
  scene.events.once('shutdown', () => close());

  const belongs = (obj: Phaser.GameObjects.GameObject) => {
    let cur: Phaser.GameObjects.GameObject | null = obj;
    while (cur) {
      if (cur === panel) return true;
      cur = (cur as { parentContainer?: Phaser.GameObjects.Container | null }).parentContainer ?? null;
    }
    return false;
  };

  const open = () => {
    const pw = 230;
    const ph = 188;
    let px = x;
    let py = y + 28 + ph / 2;
    if (px > W - pw / 2 - 8) px = W - pw / 2 - 8;
    if (px < pw / 2 + 8) px = pw / 2 + 8;
    if (py + ph / 2 > H - 8) py = y - 28 - ph / 2;
    // The title screen's logo sits under the centered button. Drop the panel below it.
    if (py - ph / 2 < 200 && px > 400 && px < W - 400) py = 248 + ph / 2;

    panel = scene.add.container(px, py).setDepth(2100).setScrollFactor(0);
    const bg = scene.add.graphics().setScrollFactor(0);
    bg.fillStyle(0x000000, 0.35).fillRoundedRect(-pw / 2, -ph / 2 + 4, pw, ph, 16);
    bg.fillStyle(COLORS.panel, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 16);
    const blocker = scene.add.rectangle(0, 0, pw, ph, 0x000000, 0.01).setInteractive().setScrollFactor(0);
    panel.add([bg, blocker]);

    const rows: ['voice' | 'music' | 'sfx', string][] = [['voice', 'Voice'], ['music', 'Music'], ['sfx', 'Effects']];
    const settings = liveSettings();
    rows.forEach(([id, name], i) => {
      const yy = -ph / 2 + 42 + i * 52;
      const current = () => (id === 'voice' ? voice.prefs : audio.snapshot()[id]);
      const row = button(scene, 0, yy, pw - 28, 44, channelLabel(name, id === 'voice' ? settings.voice : settings[id]), () => {
        if (id === 'voice') voice.cycle();
        else audio.cycle(id);
        row.setLabel(channelLabel(name, current()));
        b.setLabel('Close');
      }, COLORS.teal);
      row.setScrollFactor(0);
      panel?.add(row);
    });
    b.setLabel('Close');

    scene.time.delayedCall(0, () => {
      if (!panel) return;
      onOutside = (_p, over = []) => {
        if (!panel || over.some(belongs)) return;
        close();
      };
      scene.input.on('pointerup', onOutside);
    });
  };

  return b;
}
