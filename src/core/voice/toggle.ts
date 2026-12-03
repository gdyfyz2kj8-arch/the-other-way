import type Phaser from 'phaser';
import { button, COLORS } from '../../ui/kit';
import { voice, type VoicePrefs } from './player';

export function voiceLabel(p: VoicePrefs): string {
  if (p.muted) return 'Voice off';
  if (p.volume < 0.8) return 'Voice quiet';
  return 'Voice on';
}

/** The mute / volume control. Cycles full, quiet, mute, and remembers it. */
export function mountVoiceToggle(scene: Phaser.Scene, x: number, y: number) {
  const b = button(scene, x, y, 150, 46, voiceLabel(voice.prefs), () => {
    b.setLabel(voiceLabel(voice.cycle()));
  }, COLORS.plum);
  b.setDepth(2000);
  return b;
}
