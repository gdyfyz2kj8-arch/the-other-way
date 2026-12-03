/**
 * Layout for the year-end fork. Code-drawn art lives in src/ui/endingArt.ts
 * and is swapped one texture key at a time. No mockup PNGs are shipped.
 *
 * Iso: x runs down-right, y runs down-left.
 * sx = (x - y) * 64, sy = (x + y) * 32.
 */

export const ENDING_TIMING = {
  hostFade: 1400,
  beat: 600,
  rejoin: 800,
  rejoinHold: 700,
  dimSide: 1200,
  pullApart: 900,
  pullHold: 500,
  lostLook: 500,
  camera: 1200,
  wadeStep: 700,
  fadeOff: 2400,
  cardIn: 700,
  cardButtons: 1200,
  skipHold: 600,
  parkWalk: 3500,
  sit: 400,
  halo: 600,
  burst: 900,
  widen: 2000,
} as const;

/** Ryan's line, exactly, on every Game over card. */
export const GAME_OVER_LINE = 'You were both just trying to get somewhere.';

export const SIGN_MANIA = 'Mania';
export const SIGN_DEMENTIA = 'Dementia';

export const INK = '#1d1712';

export interface Tile { tx: number; ty: number }

export function iso(tx: number, ty: number) {
  return { x: (tx - ty) * 64, y: (tx + ty) * 32 };
}

/** The 12 seated slots, farthest-point order from the spec. */
export const SLOTS: Tile[] = [
  { tx: 7.0, ty: 5.0 },
  { tx: 5.0, ty: 11.5 },
  { tx: 11.0, ty: 10.0 },
  { tx: 2.0, ty: 7.0 },
  { tx: 11.5, ty: 5.5 },
  { tx: 3.5, ty: 3.5 },
  { tx: 5.5, ty: 8.0 },
  { tx: 9.0, ty: 2.5 },
  { tx: 9.0, ty: 7.5 },
  { tx: 8.5, ty: 11.5 },
  { tx: 3.0, ty: 9.5 },
  { tx: 6.0, ty: 2.5 },
];

export type MushroomKind = 'halo-S' | 'halo-M' | 'wing-M' | 'wing-L' | 'bell';

/** 18 rim mushrooms. Bells line the entrance. Winged heroes sit on the back rim. */
export const MUSHROOMS: { tx: number; ty: number; kind: MushroomKind; seed: number }[] = [
  { tx: 4.0, ty: 2.6, kind: 'wing-L', seed: 0 },
  { tx: 10.4, ty: 2.4, kind: 'wing-L', seed: 1 },
  { tx: 3.2, ty: 5.0, kind: 'wing-M', seed: 0 },
  { tx: 11.2, ty: 6.2, kind: 'wing-M', seed: 1 },
  { tx: 5.2, ty: 3.2, kind: 'halo-M', seed: 0 },
  { tx: 8.8, ty: 3.0, kind: 'halo-M', seed: 1 },
  { tx: 2.4, ty: 8.2, kind: 'halo-M', seed: 2 },
  { tx: 12.0, ty: 8.4, kind: 'halo-M', seed: 0 },
  { tx: 4.6, ty: 4.2, kind: 'halo-S', seed: 0 },
  { tx: 6.2, ty: 3.6, kind: 'halo-S', seed: 1 },
  { tx: 9.6, ty: 4.4, kind: 'halo-S', seed: 2 },
  { tx: 2.8, ty: 6.4, kind: 'halo-S', seed: 0 },
  { tx: 12.2, ty: 5.2, kind: 'halo-S', seed: 1 },
  { tx: 5.0, ty: 10.6, kind: 'halo-S', seed: 2 },
  { tx: 7.0, ty: 12.2, kind: 'bell', seed: 0 },
  { tx: 7.0, ty: 11.0, kind: 'bell', seed: 1 },
  { tx: 6.2, ty: 10.2, kind: 'bell', seed: 2 },
  { tx: 7.8, ty: 10.2, kind: 'bell', seed: 0 },
];

/** Fork teaser: four mushrooms in the Mania clearing. */
export const TEASER_MUSHROOMS: { tx: number; ty: number; kind: MushroomKind; seed: number }[] = [
  { tx: 3.2, ty: 8.2, kind: 'wing-L', seed: 0 },
  { tx: 4.6, ty: 9.6, kind: 'halo-S', seed: 1 },
  { tx: 2.6, ty: 9.4, kind: 'wing-M', seed: 0 },
  { tx: 5.2, ty: 8.6, kind: 'halo-S', seed: 2 },
];

const pair = (xs: number[]): Tile[] => {
  const out: Tile[] = [];
  for (let i = 0; i < xs.length; i += 2) out.push({ tx: xs[i], ty: xs[i + 1] });
  return out;
};

/** Left 3×3-cell maze, local tiles x 0–6. Entry (6,6), exit on x = 0. */
export const LEFT_OPEN: Tile[] = pair([
  6, 6, 5, 6, 4, 6, 4, 5, 4, 4, 3, 4, 2, 4, 2, 3, 1, 3, 0, 3,
  4, 3, 4, 2, 3, 2,
  2, 5, 1, 5, 1, 6,
]);

/** World shift for the right maze. Two columns (7 and 8) stay water, so the mazes stay two. */
export const RIGHT_SHIFT = 9;

/** Right 3×3-cell maze, local tiles x 0–6. Exit on local x = 6. */
export const RIGHT_OPEN: Tile[] = pair([
  0, 6, 1, 6, 2, 6, 2, 5, 2, 4, 3, 4, 4, 4, 4, 3, 4, 2, 5, 2, 6, 2,
  1, 4, 1, 3, 1, 2,
  5, 4, 5, 5, 5, 6,
]);

export const SPINE_ENTRY: Tile = { tx: 7.5, ty: 6 };

/** Walk from the shared gate to each map-edge exit. */
export const PATH_YOU: Tile[] = pair([6, 6, 5, 6, 4, 6, 4, 5, 4, 4, 3, 4, 2, 4, 2, 3, 1, 3, 0, 3]);
export const PATH_THEM: Tile[] = pair([0, 6, 1, 6, 2, 6, 2, 5, 2, 4, 3, 4, 4, 4, 4, 3, 4, 2, 5, 2, 6, 2]);

export function rightWorld(t: Tile): Tile {
  return { tx: t.tx + RIGHT_SHIFT, ty: t.ty };
}

/** Hedge tiles for both halves. Columns 7 and 8 are open water, so the mazes stay two. */
export function mazeWalls(): Tile[] {
  const open = new Set<string>();
  for (const t of LEFT_OPEN) open.add(`${t.tx},${t.ty}`);
  for (const t of RIGHT_OPEN) open.add(`${t.tx + RIGHT_SHIFT},${t.ty}`);
  const walls: Tile[] = [];
  for (let x = 0; x <= 6 + RIGHT_SHIFT; x++) {
    if (x === 7 || x === 8) continue;
    for (let y = 0; y <= 6; y++) {
      if (!open.has(`${x},${y}`)) walls.push({ tx: x, ty: y });
    }
  }
  return walls;
}

export function mazeWater(): Tile[] {
  const spine = [0, 1, 2, 3, 4, 5, 6].flatMap((ty) => [{ tx: 7, ty }, { tx: 8, ty }]);
  return [...LEFT_OPEN, ...RIGHT_OPEN.map(rightWorld), ...spine];
}

/** 5×5 hedge façade for the fork's maze teaser, with a gate toward the path. */
export function teaserWalls(): Tile[] {
  const out: Tile[] = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      const edge = Math.abs(dx) === 2 || Math.abs(dy) === 2;
      const gate = dx === 0 && dy === 2;
      if (edge && !gate) out.push({ tx: 9 + dx, ty: 4 + dy });
    }
  }
  return out;
}

export function forkGround(): { tx: number; ty: number; kind: 'path' | 'grass' | 'marsh' }[] {
  const out: { tx: number; ty: number; kind: 'path' | 'grass' | 'marsh' }[] = [];
  const seen = new Set<string>();
  const add = (tx: number, ty: number, kind: 'path' | 'grass' | 'marsh') => {
    const k = `${tx},${ty}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ tx, ty, kind });
  };
  for (let i = 9; i <= 14; i++) add(i, i, 'path');
  for (let i = 6; i <= 9; i++) add(i, 9, 'path');
  for (let i = 6; i <= 9; i++) add(9, i, 'path');
  for (let dx = -3; dx <= 3; dx++) {
    for (let dy = -3; dy <= 3; dy++) {
      if (dx * dx + dy * dy > 10) continue;
      add(4 + dx, 9 + dy, 'grass');
      add(9 + dx, 4 + dy, 'marsh');
    }
  }
  return out;
}

/** Park clearing: a disc around (7,7) plus the entrance corridor. */
export function parkGround(): { tx: number; ty: number; kind: 'grass' | 'path' }[] {
  const out: { tx: number; ty: number; kind: 'grass' | 'path' }[] = [];
  for (let x = 1; x <= 13; x++) {
    for (let y = 1; y <= 13; y++) {
      const dx = x - 7;
      const dy = y - 7;
      if (dx * dx + dy * dy <= 36) out.push({ tx: x, ty: y, kind: 'grass' });
    }
  }
  for (let y = 8; y <= 13; y++) {
    const i = out.find((t) => t.tx === 7 && t.ty === y);
    if (i) i.kind = 'path';
    else out.push({ tx: 7, ty: y, kind: 'path' });
  }
  return out;
}

/** Banana stake on the back rim, off the wing-L cap at (10.4, 2.4). */
export const BANANA_AT: Tile = { tx: 9, ty: 2.5 };

export const SEATED_CAP = 12;
export const LANTERN_CAP = 24;
export const DRAWN_CAP = SEATED_CAP + LANTERN_CAP;
