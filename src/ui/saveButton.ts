import type Phaser from 'phaser';
import { COLORS, button } from './kit';
import type { SaveResult } from '../core/save';

/** A plain Save button. The label changes to Saved for a moment so the click is obvious. */
export function mountSaveButton(scene: Phaser.Scene, x: number, y: number, save: () => SaveResult) {
  let timer: Phaser.Time.TimerEvent | undefined;
  const b = button(scene, x, y, 150, 50, 'Save', () => {
    const result = save();
    b.setLabel(result.ok ? 'Saved' : 'Not saved');
    timer?.remove();
    timer = scene.time.delayedCall(1400, () => {
      if (b.active) b.setLabel('Save');
    });
  }, COLORS.teal);
  b.setDepth(60);
  return b;
}
