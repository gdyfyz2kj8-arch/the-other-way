import Phaser from 'phaser';
import { W, H, COLORS, text, button, DISPLAY } from './kit';
import type { Move } from '../core/social';

/**
 * How to play, for someone who has never played a video game: a short picture
 * book from the title screen, then a few one-time tips the first time you see
 * the map and the first time you're in a scene. Everything is mouse-only.
 */
export interface GuidePage {
  title: string;
  body: string;
  /** A part of the screen to light up while this page shows. */
  spot?: { x: number; y: number; w: number; h: number };
  /** A little picture drawn above the words (only in the full guide). */
  draw?: (scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, cx: number, cy: number) => Phaser.GameObjects.GameObject[];
}

const SEEN = 'tow-tips-';
export const seenTips = (id: string) => { try { return localStorage.getItem(SEEN + id) === '1'; } catch { return false; } };
const markSeen = (id: string) => { try { localStorage.setItem(SEEN + id, '1'); } catch { /* private mode: show again next time */ } };

/** True while a guide is open, so a scene's keyboard shortcuts can wait. */
export const guideOpen = (scene: Phaser.Scene) => !!scene.data.get('guideOpen');

/**
 * Show pages one at a time with Back / Next. With `spot`, the rest of the screen dims
 * and that part stays lit, and the card moves out of its way.
 */
export function showGuide(scene: Phaser.Scene, pages: GuidePage[], onDone?: () => void, tipsId?: string) {
  scene.data.set('guideOpen', true);
  const layer = scene.add.container(0, 0).setDepth(1000).setScrollFactor(0);
  let i = 0;
  const close = () => {
    if (tipsId) markSeen(tipsId);
    scene.data.set('guideOpen', false);
    scene.input.keyboard?.off('keydown', onKey);
    layer.destroy();
    onDone?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') next();
    else if (e.key === 'ArrowLeft') back();
  };
  const next = () => (i < pages.length - 1 ? (i++, render()) : close());
  const back = () => { if (i > 0) { i--; render(); } };
  scene.input.keyboard?.on('keydown', onKey);

  const render = () => {
    layer.removeAll(true);
    const p = pages[i];
    const full = !!p.draw; // the picture-book guide uses a big card
    const shade = scene.add.graphics();
    shade.fillStyle(0x0a1a20, 0.72);
    if (p.spot) {
      const { x, y, w, h } = p.spot;
      shade.fillRect(0, 0, W, y).fillRect(0, y + h, W, H - y - h).fillRect(0, y, x, h).fillRect(x + w, y, W - x - w, h);
      shade.lineStyle(4, COLORS.gold, 1).strokeRoundedRect(x - 4, y - 4, w + 8, h + 8, 12);
    } else shade.fillRect(0, 0, W, H);
    const block = scene.add.zone(0, 0, W, H).setOrigin(0).setInteractive(); // clicks stop here
    layer.add([shade, block]);

    const cw = full ? 820 : 560, ch = full ? 560 : 260;
    let cx = W / 2, cy = H / 2;
    if (p.spot) { // put the card on the other side of the screen from the lit part
      const sx = p.spot.x + p.spot.w / 2, sy = p.spot.y + p.spot.h / 2;
      cx = sx < W / 2 ? W - cw / 2 - 40 : cw / 2 + 40;
      cy = Math.min(Math.max(sy, ch / 2 + 30), H - ch / 2 - 30);
      if (p.spot.w > W * 0.6) { cx = W / 2; cy = sy < H / 2 ? H - ch / 2 - 90 : ch / 2 + 30; }
    }
    cy = Math.max(ch / 2 + 12, Math.min(cy, H - 96 - ch / 2)); // stay above Back / Next, which do not move
    const card = scene.add.graphics();
    card.fillStyle(0x000000, 0.3).fillRoundedRect(cx - cw / 2, cy - ch / 2 + 6, cw, ch, 20);
    card.fillStyle(0xfbf6ea, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 20); // paper
    layer.add(card);
    const top = cy - ch / 2;
    let y = top + 24;
    layer.add(text(scene, cx, y, p.title, full ? 34 : 26, '#1d211c', { fontFamily: DISPLAY, align: 'center' }).setOrigin(0.5, 0));
    y += full ? 58 : 44;
    if (p.draw) {
      const pic = scene.add.graphics();
      layer.add(pic);
      layer.add(p.draw(scene, pic, cx, y + 90));
      y += 196;
    }
    layer.add(text(scene, cx, y, p.body, full ? 21 : 19, '#1d211c', { align: 'center', wordWrap: { width: cw - 70 }, lineSpacing: 6 }).setOrigin(0.5, 0));

    // Page dots travel with the card. Back and Next stay put, so a second click
    // in the same place cannot land on the other button when the card moves.
    const by = H - 40;
    pages.forEach((_, k) => layer.add(scene.add.circle(W / 2 - (pages.length - 1) * 9 + k * 18, by - 48, 5, k === i ? 0xb8322d : 0xc9b994)));
    if (i > 0) layer.add(button(scene, 180, by, 160, 50, '◀ Back', back, COLORS.plum));
    layer.add(button(scene, W - 190, by, 180, 50, i === pages.length - 1 ? 'Let’s go' : 'Next ▶', next));
    layer.add(button(scene, W / 2, by, 140, 46, 'Skip', close, 0x7d6c4c));
    layer.setScrollFactor(0, 0, true);
  };
  render();
}

/** One sentence per move, for the hover hint on its button. */
export const MOVE_HINTS: Record<Move, string> = {
  'ask-theirs': 'Ask about their life and their ways. The safest move there is.',
  defer: 'Let them lead, especially elders. Respectful; a little costly to your spirit if overused.',
  compliment: 'Say something kind and true. Works best when it’s specific.',
  'share-true': 'Tell the honest truth. Builds trust, even when it’s awkward.',
  joke: 'Make them laugh. Big win, or a big mistake if it touches a touchy topic.',
  flirt: 'Romance your partner. Lovely in private; risky in front of a strict family.',
  'hold-hands': 'Reach for your partner’s hand. Public affection can embarrass them here.',
  'show-off': 'Talk yourself up. Feeds your pride; rarely impresses anyone else.',
  'share-yours': 'Talk about home. Charming once; tiring if it becomes comparison.',
  check: 'Ask what they meant. Catches misunderstandings before they grow.',
  'inside-joke': 'Your private joke together. Only works once you’re close.',
  excuse: 'Step out politely. Ends a bad moment; leaving early can offend.',
  speak: 'Try a word from your phrasebook. Delights people when it fits.',
};

// ---------- the picture-book guide on the title screen ----------

const person = (scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, x: number, y: number, shirt: number) => {
  g.fillStyle(0x2d3e50, 1).fillRect(x - 9, y + 26, 7, 26).fillRect(x + 2, y + 26, 7, 26); // legs
  g.fillStyle(0x2b1d14, 1).fillEllipse(x - 7, y + 54, 14, 7).fillEllipse(x + 7, y + 54, 14, 7); // feet
  g.fillStyle(shirt, 1).fillRoundedRect(x - 14, y - 2, 28, 32, 8); // body
  g.fillStyle(0xc98e66, 1).fillCircle(x - 18, y + 26, 5).fillCircle(x + 18, y + 26, 5); // hands
  g.fillStyle(0xc98e66, 1).fillCircle(x, y - 16, 15); // head
  void scene;
};

export const HOW_TO_PLAY: GuidePage[] = [
  {
    title: 'Welcome to The Other Way',
    body: 'You fall in love abroad, and for one year you live where they live. Their family is before you, the wedding is before you, and the truth of their love is yet to show itself. You need only the mouse: point where you would go, and click.',
    draw: (s, g, cx, cy) => {
      person(s, g, cx - 50, cy - 10, 0xb8322d);
      person(s, g, cx + 50, cy - 10, 0x1f6f78);
      return [text(s, cx, cy - 72, '♥', 40, '#b8322d').setOrigin(0.5)];
    },
  },
  {
    title: '1. Your week on the map',
    body: 'Each week opens on a small map of your new streets. Click the open ground, and you walk. The dark labels name what waits there, and how many turns it asks. If you need rest, click Quiet week, and let the week pass.',
    draw: (s, g, cx, cy) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const x = cx - 120 + i * 80 - j * 40, y = cy - 40 + j * 40 + i * 0;
        g.fillStyle((i + j) % 2 ? 0xf6e6b2 : 0xa8d8b9, 1).fillPoints([{ x, y: y - 20 }, { x: x + 40, y }, { x, y: y + 20 }, { x: x - 40, y }], true);
      }
      person(s, g, cx - 80, cy - 50, 0xb8322d);
      return [text(s, cx + 90, cy - 60, 'Family dinner · 6 actions', 16, '#1d1712', { backgroundColor: '#fbf6ea', padding: { x: 8, y: 4 } }).setOrigin(0.5)];
    },
  },
  {
    title: '2. Talking to people',
    body: 'You arrive, and the people are already gathered for you. The line at the top left counts the turns you still have. On the wheel, choose how you will speak, then what you will say, then whom you mean. Nothing is sprung on you: each choice tells its cost before you commit. Sometimes your partner cuts in, to save you or to make it worse. You answer with the same wheel.',
    draw: (s, g, cx, cy) => {
      person(s, g, cx - 130, cy - 40, 0x7b5f6e);
      person(s, g, cx, cy - 40, 0x739660);
      person(s, g, cx + 130, cy - 40, 0xe8b14a);
      g.fillStyle(0xfbf6ea, 1).fillEllipse(cx, cy + 62, 110, 44);
      g.lineStyle(2, 0x1d1712, 1).strokeEllipse(cx, cy + 62, 110, 44);
      g.fillStyle(0x1f6f78, 1).fillRoundedRect(cx - 230, cy + 44, 110, 36, 10);
      g.fillStyle(0x7b5f6e, 1).fillRoundedRect(cx + 120, cy + 44, 110, 36, 10);
      return [
        text(s, cx, cy + 62, 'Your move', 15, '#1d1712').setOrigin(0.5),
        text(s, cx - 175, cy + 62, 'Listen', 16, '#fff8ec').setOrigin(0.5),
        text(s, cx + 175, cy + 62, 'Open up', 16, '#fff8ec').setOrigin(0.5),
      ];
    },
  },
  {
    title: '3. Reading the room',
    body: 'The box in the middle tells you how the moment landed. The words under each person say how they feel toward you now. On the map, Their love is your partner’s heart for you, and Your spirit is your own strength. Keep them both, for if your spirit fails, you fly home.',
    draw: (s, g, cx, cy) => {
      const bar = (y: number, label: string, v: number, color: number) => {
        g.fillStyle(0x0a222a, 1).fillRoundedRect(cx - 150, y, 300, 14, 7);
        g.fillStyle(color, 1).fillRoundedRect(cx - 150, y, 300 * v, 14, 7);
        return text(s, cx - 150, y - 26, label, 18, '#1d211c');
      };
      return [bar(cy - 50, '♥ Their love', 0.62, 0xb8322d), bar(cy + 10, '✦ Your spirit', 0.78, 0xe8b14a), bar(cy + 70, 'The grandmother likes you', 0.35, 0x1f6f78)];
    },
  },
  {
    title: '4. Ways of speaking, and what they cost',
    body: 'The wheel sorts your choices by the way you speak: Listen, Show respect, Open up, Romance, Lighten up, and Step out. Each one names its cost before you take it. To listen is almost always welcome; a joke, or a touch of romance, may delight or may wound. Lean on one way long enough, and the wheel will name you for it.',
    draw: (s, _g, cx, cy) => [
      text(s, cx, cy - 50, 'Safe:  Listen · Show respect · a Compliment', 19, '#1f6f78', { fontStyle: '700' }).setOrigin(0.5),
      text(s, cx, cy + 10, 'Risky:  Lighten up · Romance in public', 19, '#b8322d', { fontStyle: '700' }).setOrigin(0.5),
      text(s, cx, cy + 70, 'Every country is different: what’s rude in one place is lovely in another.', 16, '#5a5546', { fontStyle: 'italic' }).setOrigin(0.5),
    ],
  },
  {
    title: '5. The year ahead',
    body: 'Fifty-two weeks carry you on: you meet the family, you ask the elders, you weather one great fight, you keep the holidays, and you marry. Your last turn in the fight decides how it ends. Somewhere in the year, you may wonder what your partner keeps from you.',
    draw: (s, g, cx, cy) => {
      const steps = ['Arrive', 'Family', 'Elders', 'Fight', 'Wedding', 'Married', 'Tell-All'];
      g.lineStyle(4, 0xc9b994, 1).lineBetween(cx - 330, cy, cx + 330, cy);
      return steps.flatMap((st, k) => {
        const x = cx - 330 + k * 110;
        g.fillStyle(k === 6 ? 0xb8322d : 0x1f6f78, 1).fillCircle(x, cy, 12);
        return [text(s, x, cy + 22, st, 16, '#1d211c').setOrigin(0.5, 0)];
      });
    },
  },
  {
    title: '6. The Tell-All',
    body: 'At the year’s end you sit on a couch, and the Tell-All lays the whole story out. It may be true love, or a narrow escape, or a thing that lies between. There is no single right road, and your stumbles make the finer tale. The game keeps your place: Load game brings you back to it.',
    draw: (s, g, cx, cy) => {
      g.fillStyle(0x6a2506, 1).fillRoundedRect(cx - 170, cy + 10, 340, 50, 20);
      person(s, g, cx - 60, cy - 40, 0xb8322d);
      person(s, g, cx + 60, cy - 40, 0x1f6f78);
      return [];
    },
  },
];

/** The first time on the map: where things are. */
export const MAP_TIPS: GuidePage[] = [
  { title: 'Your map', body: 'This is your new neighborhood, and it will hold you. Click the open ground, and you walk. Each dark label is a thing you may do; step onto it when you are ready.', spot: { x: 300, y: 150, w: 980, h: 470 } },
  { title: 'How you’re doing', body: 'Their love is your partner’s heart for you. Your spirit is the strength you carry. Tend them both, and the year will tend you.', spot: { x: 12, y: 12, w: 410, h: 118 } },
  { title: 'Moving time along', body: 'Quiet week lets you rest, and the week goes by. Step inside visits the house. Phrasebook keeps the words you have learned. By the numbers tells what the surveys say of this country, so you need not guess.', spot: { x: 12, y: H - 220, w: 1260, h: 210 } },
];

/** Settings where the people are gathered around a table. Ryan's line names the table, so it stays there. */
const AT_A_TABLE = new Set(['dinner', 'coffee', 'feast', 'tea']);

/** Ryan's wording, unchanged, including the grammar. */
export const TABLE_PEOPLE_TIP = 'The ones who matter right now, is everyone at this table. The status bar under each character represents how they are currently feeling about you.';

/** The first time in a scene: how a turn works. Table scenes use Ryan's line. Other settings do not pretend there is a table. */
export const SCENE_TIPS: GuidePage[] = sceneTips('dinner');
export function sceneTips(setting: string): GuidePage[] {
  const people = AT_A_TABLE.has(setting)
    ? TABLE_PEOPLE_TIP
    : 'The ones who matter right now are the people gathered here with you. The status bar under each character represents how they are currently feeling about you.';
  return [
    // The gold frame sits above the hair, not across a face.
    { title: 'The people here', body: people, spot: { x: 70, y: 150, w: 1140, h: 300 } },
    { title: 'Your turns', body: 'This line counts the turns still left to you. When it says the scene is over, you have done what this hour asked.', spot: { x: 12, y: 36, w: 420, h: 36 } },
    { title: 'Taking a turn', body: 'Your choices rest on the wheel, sorted by the way you mean to speak. Click a way of speaking, then a choice, then the person you mean. Each choice tells its cost before you spend it, and the heart of the wheel brings you back. If your partner cuts in, that line is theirs, and your next choice answers them.', spot: { x: 300, y: 500, w: 680, h: 210 } },
  ];
}
