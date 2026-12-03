import type Phaser from 'phaser';
import { COLORS, text, button } from './kit';
import { session } from '../game';
import { LATE_WEEKS, debugSceneFor, jumpDebugRun, showDebugPanel } from '../core/debug';

/**
 * A small readout on the left, under the scene title and the map's week card.
 * The people start around x=215, the log is at y≈392, and the wheel hub is at
 * y≈612, so this block stays clear of all three.
 */
const X = 8;
const Y = 172;
const PW = 188;
const PH = 100;

export function mountDebugPanel(scene: Phaser.Scene) {
  if (!showDebugPanel()) return;
  const st = session.state;
  // Above map labels (depth 100000) so a scrolling place-name can't cover the buttons.
  const layer = scene.add.container(0, 0).setScrollFactor(0).setDepth(200000);

  const bg = scene.add.graphics();
  bg.fillStyle(0x10303a, 0.92).fillRoundedRect(X, Y, PW, PH, 10);
  bg.lineStyle(1, COLORS.gold, 0.85).strokeRoundedRect(X, Y, PW, PH, 10);
  // The readout swallows map clicks. The week buttons sit below it and take their own.
  const hit = scene.add.rectangle(X + PW / 2, Y + 29, PW, 58, 0x000000, 0.01).setInteractive();

  const head = st ? `Debug · week ${st.week}` : 'Debug';
  const where = st ? st.country : 'no run yet';
  const meters = st
    ? `❤ ${Math.round(st.meters.loveThem)}   ✦ ${Math.round(st.meters.spirit)}   sus ${Math.round(st.meters.suspicion)}`
    : 'jump to a week';
  const fam = st && Object.keys(st.standing).length
    ? Math.round(Object.values(st.standing).reduce((a, b) => a + b, 0) / Object.keys(st.standing).length)
    : null;
  const line3 = fam == null ? where : `${where} · family ${fam}`;

  const t1 = text(scene, X + 10, Y + 8, head, 13, COLORS.cream, { fontStyle: '700' });
  const t2 = text(scene, X + 10, Y + 26, line3, 12, COLORS.sand);
  const t3 = text(scene, X + 10, Y + 42, meters, 12, COLORS.sand);
  layer.add([bg, hit, t1, t2, t3]);

  LATE_WEEKS.forEach((jump, i) => {
    const b = button(scene, X + 31 + i * 42, Y + 76, 36, 28, jump.label, () => {
      const next = jumpDebugRun(jump.week, session.state);
      scene.scene.start(debugSceneFor(next));
    }, COLORS.teal);
    layer.add(b);
  });
}
