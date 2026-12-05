import Phaser from 'phaser';
import { DUSK_INK, INK, PLATE_FILL, PLATE_INK, text, button, type Tone } from './kit';
import { hexOf, inkFor } from './ink';
import type { Move } from '../core/social';

/**
 * The move wheel: six themes around a hub. Click a theme and the wheel turns into
 * that theme's moves; the hub takes you back. Two clicks to any move, never more
 * than six choices on screen.
 *
 * Built on Danny Allen's "Three Ds of Narrative Design" (Dialog, Decision, iDentity):
 * - Dialog: one consistent template. The themes are tones, always in the same place
 *   on the wheel, so a player learns them once and starts to play a person.
 * - Decision: every move shows its cost before you commit; locked moves stay on the
 *   wheel, greyed, with the reason, so the player sees what they could grow into.
 * - Identity: the hub remembers which tone you reach for and names your style.
 * - There is always a way out ("Step out"), and clarity beats artistry in every label.
 */
export interface Theme { id: string; label: string; blurb: string; color: number; moves: Move[]; style: string }

export const THEMES: Theme[] = [
  { id: 'listen', label: 'Listen', blurb: 'Find out about them. Almost always welcome.', color: 0x1f6f78, moves: ['ask-theirs', 'check'], style: 'the Listener' },
  { id: 'respect', label: 'Show respect', blurb: 'Let them lead, in their own language if you can.', color: 0x4b5b92, moves: ['defer', 'speak'], style: 'the Diplomat' },
  { id: 'open', label: 'Open up', blurb: 'Say what you think and feel.', color: 0x7b5f6e, moves: ['share-true', 'compliment', 'share-yours'], style: 'the Open Book' },
  { id: 'romance', label: 'Romance', blurb: 'For your partner. Sweet in private, risky in public.', color: 0xb8322d, moves: ['flirt', 'hold-hands', 'inside-joke'], style: 'the Romantic' },
  { id: 'fun', label: 'Lighten up', blurb: 'Make them laugh, or make yourself look good. Risky.', color: 0xa2530c, moves: ['joke', 'show-off'], style: 'the Charmer' },
  { id: 'out', label: 'Step out', blurb: 'Leave the room politely. Always there if you need it.', color: 0x5a5546, moves: ['excuse'], style: 'the Escape Artist' },
];

/** What a move can cost you, said plainly before you choose it. */
export const COST: Record<Move, string> = {
  'ask-theirs': 'Safe', check: 'Safe', compliment: 'Safe', defer: 'Safe, but wears on your spirit',
  speak: 'A little risky', 'share-true': 'A little risky', 'share-yours': 'A little risky', 'inside-joke': 'A little risky',
  flirt: 'Risky in public', 'hold-hands': 'Risky in public', joke: 'Risky', 'show-off': 'Risky', excuse: 'Ends the scene',
};

/** The tone you reach for most, once you've made a few choices. */
export function styleName(counts: Record<string, number>): string | null {
  const best = THEMES.map((t) => [t, counts[t.id] ?? 0] as const).sort((a, b) => b[1] - a[1])[0];
  return best[1] >= 3 ? best[0].style : null;
}

const RX = 200, RY = 76, PW = 172, PH = 44, TAG_H = 56; // room for a cost line, still clear of the screen edge

export interface WheelOpts {
  x: number; y: number;
  available: Move[];
  /** Why a move can't be used yet, or null if it can. */
  locked: (m: Move) => string | null;
  style: () => string | null;
  label: (m: Move) => string;
  hint: (m: Move) => string;
  onPick: (m: Move) => void;
  onHint: (s: string) => void;
  /** Shown whenever the wheel is up, not only while the pointer is over a move. */
  audience?: () => string;
  /** After-dark scenes keep cream on teal. Every other scene uses ink on cream. */
  tone?: Tone;
}

export function makeWheel(scene: Phaser.Scene, o: WheelOpts) {
  const root = scene.add.container(o.x, o.y);
  // every theme keeps its place on the wheel, even when it has nothing for this scene
  const themes = THEMES.map((t) => ({ ...t, moves: t.moves.filter((m) => o.available.includes(m)) }));
  let open: (typeof themes)[number] | null = null;
  let choices: ReturnType<typeof button>[] = [];
  let enabled = true;
  const spots = new Map<Move, { x: number; y: number }>();

  // the hub in the middle: what to do now, or the way back
  const hub = scene.add.container(0, 0);
  const hubBg = scene.add.graphics();
  const night = o.tone === 'dusk';
  const hubInk = night ? DUSK_INK : INK;
  const hubText = text(scene, 0, 0, '', 16, hubInk, { fontStyle: '700', align: 'center', wordWrap: { width: 120 } }).setOrigin(0.5);
  hub.add([hubBg, hubText]).setSize(140, 64).setInteractive({ useHandCursor: true });
  hub.on('pointerup', () => { if (open) show(null); });
  const drawHub = (back: boolean) => {
    hubBg.clear().fillStyle(0x000000, 0.25).fillEllipse(0, 3, 150, 72);
    hubBg.fillStyle(night ? 0x10303a : PLATE_FILL, 1).fillEllipse(0, 0, 150, 72);
    hubBg.lineStyle(2, night ? 0xf3ead4 : PLATE_INK, 1).strokeEllipse(0, 0, 150, 72);
    const you = o.style();
    hubText.setText(back ? `◀ ${open!.label}` : you ? `Your move\n${you}` : 'Your move').setColor(hubInk);
  };
  root.add(hub);

  /** Lay n choices evenly round the ring, the first at the top. */
  const ring = (n: number, k: number) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / n;
    return { x: Math.cos(a) * RX, y: Math.sin(a) * RY };
  };

  const show = (t: (typeof themes)[number] | null) => {
    choices.forEach((c) => c.destroy());
    choices = [];
    spots.clear();
    open = t;
    drawHub(!!t);
    const rest = (blurb = '') => [blurb, o.audience?.() ?? ''].filter(Boolean).join('\n');
    o.onHint(t ? rest(t.blurb) : rest());
    type Item = { label: string; color: number; act: () => void; hint: string; move?: Move; tag?: string; off?: string | null };
    const items: Item[] = t
      ? t.moves.map((m) => {
          const off = o.locked(m);
          return { label: o.label(m), color: t.color, act: () => { o.onPick(m); }, hint: off ? `Locked: ${off}` : o.hint(m), move: m, tag: off ? 'Locked' : COST[m], off };
        })
      : themes.map((th) => ({
          label: th.label, color: th.color, hint: th.moves.length ? th.blurb : 'Nothing for this here.',
          off: th.moves.length ? null : 'none here',
          // a theme with one move doesn't need a second step
          act: () => (th.moves.length === 1 ? o.onPick(th.moves[0]) : show(th)),
        }));
    // two choices sit left and right of the hub; otherwise round the ring
    const n = items.length;
    items.forEach((it, k) => {
      const p = n === 2 ? { x: (k ? 1 : -1) * RX, y: 0 } : ring(n, k);
      const b = button(scene, 0, 0, PW, it.tag ? TAG_H : PH, `${k + 1}  ${it.label}`, it.act, it.color);
      if (it.tag) {
        const label = b.list[1] as Phaser.GameObjects.Text;
        label.setY(-14).setFontSize(16).setWordWrapWidth(PW - 18);
        b.add(text(scene, 0, 14, it.tag, 16, inkFor(hexOf(it.color)), { fontStyle: '700' }).setOrigin(0.5));
      }
      b.on('pointerover', () => o.onHint(it.hint));
      b.on('pointerout', () => o.onHint(open ? rest(open.blurb) : rest()));
      root.add(b);
      choices.push(b);
      if (it.move) spots.set(it.move, p);
      // bloom out from the hub: gentle, short, no bounce
      const alpha = 1;
      b.setPosition(p.x, p.y).setAlpha(0);
      if (it.off) { b.setInteractive(); b.off('pointerup'); } // still hoverable, so it can say why
      scene.tweens.add({ targets: b, alpha, duration: 160, delay: k * 20 });
    });
    applyEnabled();
  };
  const touch = (obj: Phaser.GameObjects.GameObject, on: boolean) => {
    const go = obj as Phaser.GameObjects.Container;
    if (on) go.setInteractive({ useHandCursor: true });
    else go.disableInteractive();
  };
  const applyEnabled = () => {
    root.setAlpha(enabled ? 1 : 0.4);
    touch(hub, enabled);
    choices.forEach((c) => touch(c, enabled));
  };
  show(null);

  return {
    root,
    /** Keys: a number picks the nth choice on the ring; Escape or Backspace steps back out. */
    key(e: KeyboardEvent): boolean {
      if ((e.key === 'Escape' || e.key === 'Backspace') && open) { show(null); return true; }
      const n = Number(e.key);
      if (n >= 1 && n <= choices.length && choices[n - 1].alpha > 0.5) { choices[n - 1].emit('pointerup'); return true; }
      return false;
    },
    isOpen: () => !!open,
    close: () => show(null),
    refresh: () => { if (!open) drawHub(false); },
    setEnabled(on: boolean) { enabled = on; applyEnabled(); },
    setVisible(v: boolean) { root.setVisible(v); if (!v) show(null); },
    /** Open the theme holding this move and say where its button lands (for tests and tips). */
    reveal(m: Move) {
      const th = themes.find((t) => t.moves.includes(m));
      if (!th) return null;
      if (th.moves.length === 1) { if (open) show(null); const p = ring(themes.length, themes.indexOf(th)); return { x: o.x + p.x, y: o.y + p.y }; }
      if (open !== th) show(th);
      const p = spots.get(m)!;
      return { x: o.x + p.x, y: o.y + p.y };
    },
  };
}
