import type Phaser from 'phaser';
import { COLORS, H, text, button, paperPanel, INK } from './kit';
import { session } from '../game';
import { LATE_WEEKS, debugSceneFor, jumpDebugRun, showDebugPanel } from '../core/debug';

/**
 * A small readout on the left, under the scene title and the map's week card.
 * The people start around x=215, the log is at y≈392, and the wheel hub is at
 * y≈612, so this block stays clear of all three.
 */
const PW = 220;

export function mountDebugPanel(scene: Phaser.Scene) {
  if (!showDebugPanel()) return;
  // A chip in the bottom-left, so it does not cover the people or the map art.
  // It starts folded. Open it to read the numbers. It keeps up with the scene.
  const layer = scene.add.container(0, 0).setScrollFactor(0).setDepth(200000);
  const chip = button(scene, 70, H - 28, 120, 36, 'Debug', () => { open = !open; draw(); }, COLORS.teal);
  layer.add(chip);
  const bg = scene.add.graphics();
  const body = text(scene, 16, H - 150, '', 13, INK, { wordWrap: { width: PW - 16 } });
  const jumps: Phaser.GameObjects.Container[] = [];
  LATE_WEEKS.forEach((jump, i) => {
    const b = button(scene, 28 + i * 48, H - 48, 42, 26, jump.label, () => {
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
    body.setVisible(open);
    jumps.forEach((b) => b.setVisible(open));
    if (!open) return;
    body.setText(read());
    const h = Math.max(88, body.height + 16);
    paperPanel(bg, 8, H - 36 - h - 8, PW, h, 10);
    body.setPosition(16, H - 36 - h);
  };
  draw();
  scene.time.addEvent({ delay: 400, loop: true, callback: () => { if (open) body.setText(read()); } });
}
