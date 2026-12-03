import type Phaser from 'phaser';
import { COLORS, W, H, text, button, paperPanel, INK } from './kit';
import { session } from '../game';
import { LATE_WEEKS, debugSceneFor, jumpDebugRun, showDebugPanel } from '../core/debug';

/**
 * A folded chip in the bottom-right. Open it for the week's numbers.
 * It stays off the portraits, the confessional title, and the move wheel.
 */
const PW = 220;

export function mountDebugPanel(scene: Phaser.Scene) {
  if (!showDebugPanel()) return;
  // A chip in the bottom-right, so it does not cover the people or the map art.
  // It starts folded. Open it to read the numbers. It keeps up with the scene.
  const layer = scene.add.container(0, 0).setScrollFactor(0).setDepth(200000);
  const chipW = 210;
  const weekLabel = () => `Debug · week ${session.state?.week ?? '?'}`;
  const chip = button(scene, W - chipW / 2 - 12, H - 28, chipW, 36, weekLabel(), () => { open = !open; draw(); }, COLORS.teal);
  layer.add(chip);
  const bg = scene.add.graphics();
  const left = W - PW - 12;
  const body = text(scene, left + 8, H - 150, '', 13, INK, { wordWrap: { width: PW - 16 } });
  const jumps: Phaser.GameObjects.Container[] = [];
  LATE_WEEKS.forEach((jump, i) => {
    const b = button(scene, left + 28 + i * 48, H - 88, 42, 26, jump.label, () => {
      const next = jumpDebugRun(jump.week, session.state);
      scene.scene.start(debugSceneFor(next));
    }, COLORS.teal);
    jumps.push(b);
    layer.add(b);
  });
  layer.add([bg, body]);
  let open = false;
  const read = () => {
    const st = session.state;
    if (!st) return 'No run yet.';
    const people = [
      `${st.partner.name} ❤ ${Math.round(st.meters.loveThem)}`,
      ...st.relatives.map((r) => `${r.name} ${Math.round(st.standing[r.id] ?? 0)}`),
    ].join('\n');
    return `Week ${st.week} · ${st.country}\nspirit ${Math.round(st.meters.spirit)} · suspicion ${Math.round(st.meters.suspicion)}\n${people}`;
  };
  const draw = () => {
    bg.clear();
    chip.setLabel(weekLabel());
    body.setVisible(open);
    jumps.forEach((b) => b.setVisible(open));
    if (!open) return;
    body.setText(read());
    const h = Math.max(88, body.height + 16);
    paperPanel(bg, left, H - 36 - h - 8, PW, h, 10);
    body.setPosition(left + 8, H - 36 - h);
  };
  draw();
  scene.time.addEvent({ delay: 400, loop: true, callback: () => { if (open) body.setText(read()); } });
}
