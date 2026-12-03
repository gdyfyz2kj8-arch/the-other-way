import type { GameState } from './state';
import type { ConflictResult } from './conflict';
import { makeRng } from './rng';
import { packOf } from '../data/packs';

/**
 * A big fight carries the couple into a small pocket world, then snaps them
 * back to the tiles they left. All of this is plain data: the screen draws it.
 * Nothing here is copied from another game. The fungi, the swamp and the stair
 * are original.
 */

export const ARENAS = ['swamp-island', 'fungal-ring', 'fog-stair'] as const;
export type ArenaId = (typeof ARENAS)[number];
export type Dream = 'dementia' | 'mania';
export type PropKind = 'cap-purple' | 'cap-ochre' | 'stump' | 'reed' | 'puddle' | 'moss' | 'steam';

export interface FightOrigin {
  scene: 'Explore' | 'Social';
  tile: [number, number];
  partnerTile: [number, number];
  timeOfDay: 'day' | 'night';
  arena: ArenaId;
  map: string;
  /** Set once an exit has started, so a reload still finishes the snap-back. */
  exiting?: boolean;
}

export interface SouvenirMushroom {
  map: string;
  tile: [number, number];
  kind: ArenaId;
}

export interface ArenaProp {
  x: number;
  y: number;
  kind: PropKind;
}

export interface Arena {
  id: ArenaId;
  /** Shown once, in plain words. */
  place: string;
  grid: number[][];
  /** Extra lift, in pixels, for stair treads. Everywhere else is 0. */
  height: number[][];
  exits: [number, number][];
  props: ArenaProp[];
  start: [number, number];
  partner: [number, number];
}

/** Tile values. 1, 8 and 9 cannot be walked. The rest can. */
export const TILE = {
  mud: 0,
  wall: 1,
  sage: 3,
  grass: 4,
  stair: 6,
  water: 8,
  fog: 9,
} as const;

const row = (cells: string): number[] => {
  const m: Record<string, number> = { w: TILE.water, m: TILE.mud, s: TILE.sage, g: TILE.grass, b: TILE.wall, f: TILE.fog, t: TILE.stair };
  return [...cells].map((c) => m[c]);
};

const flat = (grid: number[][]) => grid.map((r) => r.map(() => 0));

const SWAMP_GRID = [
  row('wwwwwww'),
  row('wmsmmsw'),
  row('wsmmmsw'),
  row('wmmmmmw'),
  row('wmmsmmw'),
  row('wmsmmsw'),
  row('wwwwwww'),
];

const RING_GRID = [
  row('bbbbbbb'),
  row('bmsmmsb'),
  row('bsmmmsb'),
  row('bmmmmmb'),
  row('bmmsmmb'),
  row('bmsmmsb'),
  row('bbbbbbb'),
];

const STAIR: number[][] = [
  [9, 9, 9, 9, 9, 9],
  [9, 9, 6, 6, 9, 9],
  [9, 6, 6, 6, 9, 9],
  [4, 6, 6, 6, 1, 1],
  [0, 0, 6, 4, 1, 9],
  [0, 0, 0, 4, 1, 9],
  [0, 0, 4, 4, 9, 9],
];

function stairHeight(grid: number[][]): number[][] {
  return grid.map((r, y) => r.map((t) => (t === TILE.stair ? (5 - y) * 16 : 0)));
}

export const ARENAS_BY_ID: Record<ArenaId, Arena> = {
  'swamp-island': {
    id: 'swamp-island',
    place: 'a small island in still water',
    grid: SWAMP_GRID,
    height: flat(SWAMP_GRID),
    exits: [[5, 4]],
    start: [3, 3],
    partner: [2, 3],
    props: [
      { x: 1, y: 1, kind: 'cap-purple' },
      { x: 5, y: 1, kind: 'cap-ochre' },
      { x: 4, y: 2, kind: 'stump' },
      { x: 2, y: 4, kind: 'puddle' },
      { x: 1, y: 2, kind: 'reed' },
      { x: 5, y: 5, kind: 'reed' },
      { x: 4, y: 2, kind: 'steam' },
    ],
  },
  'fungal-ring': {
    id: 'fungal-ring',
    place: 'a courtyard walled in by giant mushrooms',
    grid: RING_GRID,
    height: flat(RING_GRID),
    exits: [[1, 1]],
    start: [3, 3],
    partner: [2, 3],
    props: [
      { x: 0, y: 2, kind: 'cap-purple' },
      { x: 0, y: 4, kind: 'cap-ochre' },
      { x: 2, y: 0, kind: 'cap-purple' },
      { x: 4, y: 0, kind: 'cap-ochre' },
      { x: 6, y: 2, kind: 'cap-purple' },
      { x: 6, y: 4, kind: 'cap-ochre' },
      { x: 3, y: 6, kind: 'cap-purple' },
      { x: 5, y: 6, kind: 'moss' },
      { x: 3, y: 4, kind: 'puddle' },
      { x: 1, y: 5, kind: 'steam' },
    ],
  },
  'fog-stair': {
    id: 'fog-stair',
    place: 'a staircase that disappears into fog',
    grid: STAIR,
    height: stairHeight(STAIR),
    exits: [[2, 1]],
    start: [1, 5],
    partner: [0, 5],
    props: [
      { x: 0, y: 6, kind: 'puddle' },
      { x: 4, y: 3, kind: 'moss' },
      { x: 5, y: 3, kind: 'cap-purple' },
      { x: 4, y: 4, kind: 'cap-ochre' },
      { x: 3, y: 5, kind: 'reed' },
      { x: 2, y: 2, kind: 'steam' },
    ],
  },
};

export function arenaById(id: ArenaId): Arena {
  return ARENAS_BY_ID[id];
}

/** 1 = blocked, for the pathfinder. Water, fog and walls all block. Stairs do not. */
export function pathGrid(grid: number[][]): number[][] {
  return grid.map((r) => r.map((t) => (t === TILE.wall || t === TILE.water || t === TILE.fog ? 1 : 0)));
}

export function isExit(arena: Arena, tile: [number, number]): boolean {
  return arena.exits.some((e) => e[0] === tile[0] && e[1] === tile[1]);
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Same week and topic always return to the same pocket. A different fight can differ. */
export function pickArena(seed: number, week: number, topic: string): ArenaId {
  const r = makeRng((Math.imul(seed >>> 0, 374761393) ^ Math.imul(week, 668265263) ^ hash(topic || 'fight')) >>> 0);
  return ARENAS[r.int(0, ARENAS.length - 1)];
}

/** Dev-only: a test can force one arena with `window.__fightArena`. */
export function arenaOverride(): ArenaId | null {
  const id = (globalThis as { __fightArena?: string }).__fightArena;
  return id && (ARENAS as readonly string[]).includes(id) ? (id as ArenaId) : null;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const clamp100 = (n: number) => Math.max(0, Math.min(100, n));

/**
 * 0–1 tension. Spent actions and failed challenges tighten it.
 * Honest moments (vulnerability) ease it. The screen only uses the band.
 */
export function fightTension(o: {
  apRemaining: number;
  apMax: number;
  failedChallenges: number;
  challengesSeen: number;
  vulnerability: number;
}): number {
  const spent = 1 - o.apRemaining / Math.max(1, o.apMax);
  const fails = o.failedChallenges / Math.max(1, o.challengesSeen);
  return clamp01(0.25 + 0.45 * spent + 0.35 * fails - 0.25 * clamp01(o.vulnerability / 3));
}

/** Three bands, so the ink is rebuilt only when the fight actually tightens. */
export function tensionBand(t: number): 0 | 1 | 2 {
  if (t < 1 / 3) return 0;
  if (t < 2 / 3) return 1;
  return 2;
}

/** Pixel wobble at map scale. Band 0 is the everyday line; band 2 is uneasy. */
export function wobbleAmp(band: 0 | 1 | 2): number {
  return 1.5 + 3.5 * (band / 2);
}

export function wobblePoints<T extends { x: number; y: number }>(pts: T[], seed: number, amp = 1.5): T[] {
  const r = makeRng((seed >>> 0) || 1);
  return pts.map((p) => ({ ...p, x: p.x + (r.next() * 2 - 1) * amp, y: p.y + (r.next() * 2 - 1) * amp }));
}

function rgbOf(n: number): [number, number, number] {
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hexOf(r: number, g: number, b: number): number {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (c(r) << 16) | (c(g) << 8) | c(b);
}
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0, gp = 0, bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return [(rp + m) * 255, (gp + m) * 255, (bp + m) * 255];
}
function mix(a: number, b: number, t: number): number {
  const A = rgbOf(a), B = rgbOf(b);
  return hexOf(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

export const DEMENTIA_SKY = 0x4e3859;
export const MANIA_WASH = 0xf8c155;
export const INK = 0x1d1712;
/** Day paper for the meters, so a gloomy pocket at noon stays readable. */
export const DAY_PAPER = 0xf4ecda;
export const DUSK_PAPER = 0x10303a;

/**
 * Dementia: less saturated, a little darker, pulled toward purple or swamp teal.
 * Mania: a short gold-peach lift. Ink (`#1d1712`) is left alone by the caller.
 */
export function dreamShade(color: number, dream: Dream | undefined): number {
  if (!dream) return color;
  const [r, g, b] = rgbOf(color);
  const [h, s, v] = rgbToHsv(r, g, b);
  if (dream === 'mania') {
    const [rr, gg, bb] = hsvToRgb(h, Math.min(1, s * 1.45 + 0.08), Math.min(1, v * 1.06));
    return mix(hexOf(rr, gg, bb), MANIA_WASH, 0.28);
  }
  const [rr, gg, bb] = hsvToRgb(h, s * 0.58, v * 0.8);
  const toward = h > 70 && h < 170 ? 0x3d6b5c : 0x6b4a7a;
  return mix(hexOf(rr, gg, bb), toward, 0.35);
}

/** Recolor an SVG for the pocket. The ink outlines stay `#1d1712`. */
export function tintSvg(svg: string, dream: Dream): string {
  return svg.replace(/#([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, (full, hex: string) => {
    if (hex.toLowerCase() === '1d1712') return full;
    return '#' + dreamShade(parseInt(hex, 16), dream).toString(16).padStart(6, '0');
  });
}

export function isArenaId(id: unknown): id is ArenaId {
  return typeof id === 'string' && (ARENAS as readonly string[]).includes(id);
}

export function isFightOrigin(o: unknown): o is FightOrigin {
  if (!o || typeof o !== 'object') return false;
  const x = o as FightOrigin;
  return (x.scene === 'Explore' || x.scene === 'Social')
    && Array.isArray(x.tile) && x.tile.length === 2
    && Array.isArray(x.partnerTile) && x.partnerTile.length === 2
    && (x.timeOfDay === 'day' || x.timeOfDay === 'night')
    && isArenaId(x.arena)
    && typeof x.map === 'string';
}

export function isSouvenir(o: unknown): o is SouvenirMushroom {
  if (!o || typeof o !== 'object') return false;
  const x = o as SouvenirMushroom;
  return typeof x.map === 'string' && Array.isArray(x.tile) && x.tile.length === 2 && isArenaId(x.kind);
}

/** Where a normal scene sends you home. Fights use the saved origin instead. */
export const COMPOUND_RETURN: [number, number] = [5, 8];

/** A fresh roll. The result is what gets saved, not the formula that made it. */
export function rollArena(next: () => number = Math.random): ArenaId {
  const i = Math.min(ARENAS.length - 1, Math.floor(Math.abs(next()) * ARENAS.length));
  return ARENAS[i];
}

/**
 * A free tile next to where the fight started, so the mushroom is not under
 * the player, the glow, or the place name.
 */
export function souvenirSpot(st: GameState, origin: [number, number]): [number, number] {
  const map = packOf(st).map;
  const taken = new Set(map.hotspots.map((h) => `${h.tile[0]},${h.tile[1]}`));
  taken.add(`${origin[0]},${origin[1]}`);
  const order: [number, number][] = [[1, 1], [1, 0], [0, 1], [-1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1]];
  for (const [dx, dy] of order) {
    const x = origin[0] + dx;
    const y = origin[1] + dy;
    const row = map.grid[y];
    if (!row || x < 0 || x >= row.length || row[x] === 1) continue;
    if (taken.has(`${x},${y}`)) continue;
    return [x, y];
  }
  return [origin[0], origin[1]];
}

/**
 * Remember the tiles, roll one arena, and mark the world as the dementia pocket.
 * A second call before the exit keeps the saved arena, so a reload matches.
 */
export function enterPocket(
  st: GameState,
  partnerTile: [number, number],
  timeOfDay: 'day' | 'night',
  next: () => number = Math.random,
): FightOrigin {
  if (st.fightOrigin && isFightOrigin(st.fightOrigin) && !st.fightOrigin.exiting) return st.fightOrigin;
  const forced = import.meta.env?.DEV ? arenaOverride() : null;
  const origin: FightOrigin = {
    scene: 'Explore',
    tile: [st.pos.tile[0], st.pos.tile[1]],
    partnerTile: [partnerTile[0], partnerTile[1]],
    timeOfDay,
    arena: forced ?? rollArena(next),
    map: st.pos.map,
  };
  st.fightOrigin = origin;
  st.flags.dream = 'dementia';
  return origin;
}

/** One mushroom beside the origin. A later fight on the same spot updates the kind. */
export function plantSouvenir(st: GameState, origin: FightOrigin): SouvenirMushroom {
  const list = (st.souvenirs ??= []);
  const spot = souvenirSpot(st, origin.tile);
  const hit = list.find((s) => s.map === origin.map && (
    (s.tile[0] === spot[0] && s.tile[1] === spot[1])
    || (s.tile[0] === origin.tile[0] && s.tile[1] === origin.tile[1])
  ));
  if (hit) {
    hit.kind = origin.arena;
    hit.tile = spot;
    return hit;
  }
  const made: SouvenirMushroom = { map: origin.map, tile: spot, kind: origin.arena };
  list.push(made);
  return made;
}

export function beginExit(st: GameState) {
  if (!st.fightOrigin || !isFightOrigin(st.fightOrigin)) return;
  st.fightOrigin = { ...st.fightOrigin, exiting: true };
  plantSouvenir(st, st.fightOrigin);
}

/**
 * The tile "Back to the compound" should use. A fight returns to the saved
 * tiles and clears the dream. Anything else keeps today's [5, 8].
 */
export function returnTile(st: GameState): [number, number] {
  const origin = st.fightOrigin;
  if (!origin || !isFightOrigin(origin)) return [COMPOUND_RETURN[0], COMPOUND_RETURN[1]];
  plantSouvenir(st, origin);
  const tile: [number, number] = [origin.tile[0], origin.tile[1]];
  delete st.fightOrigin;
  if (st.flags.dream) delete st.flags.dream;
  return tile;
}

/**
 * A reload in the middle of a fight lands on the map, not in the pocket.
 * If the exit had already started, finish it (souvenir included). Otherwise
 * just put them back on the origin tile and clear the dream, with no mushroom.
 */
export function settleInterrupted(st: GameState) {
  if (st.fightOrigin && isFightOrigin(st.fightOrigin)) {
    // Still inside the fight: keep the saved arena so the pocket can reopen.
    // An exit that already started finishes the snap, mushroom included.
    if (st.fightOrigin.exiting) st.pos.tile = returnTile(st);
    return;
  }
  if (st.flags.dream) delete st.flags.dream;
}

/** Love −4, love −2, a short spirit drain. The fight counts. No gold flash. */
export function walkAway(st: GameState, title: string): string {
  st.meters.loveThem = clamp100(st.meters.loveThem - 4);
  st.meters.loveYou = clamp100(st.meters.loveYou - 2);
  st.lingering.push({ spirit: -2, weeksLeft: 3, why: 'walked away from a fight' });
  st.flags.fights = Number(st.flags.fights ?? 0) + 1;
  st.log.push({
    week: st.week,
    kind: 'big-fight',
    text: `${title}: Walked away`,
    weight: 7,
  });
  return 'Walked away: the argument is unfinished. You both feel it.';
}

/** A real agreement (not the compromise a failed consensus falls back to). */
export function consensusSucceeded(res: ConflictResult | null | undefined): boolean {
  return !!res && res.style === 'consensus' && (res.deltas.loveThem ?? 0) > 0 && (res.deltas.loveYou ?? 0) > 0;
}
