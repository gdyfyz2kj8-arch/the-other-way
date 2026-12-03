import raw from './gallery.json';
import type { CountryId } from '../core/country';
import { TILE_H, TILE_W } from '../core/iso';

/**
 * Deanna's paintings, hung as small framed pieces. The manifest is the crop
 * list (id, file, size, diamond, hidden banana). Working titles stay in the
 * json and are never shown: no plaques, no captions.
 */
export type BananaColor = 'lemon' | 'cobalt';

export interface ArtPiece {
  id: string;
  file: string;
  w: number;
  h: number;
  diamond: boolean;
  banana: { u: number; v: number; color: BananaColor; len: number };
}

export const ART: ArtPiece[] = raw.map((a) => ({
  id: a.id,
  file: a.file,
  w: a.w,
  h: a.h,
  diamond: a.diamond,
  banana: {
    u: a.banana.u,
    v: a.banana.v,
    color: a.banana.color === 'cobalt' ? 'cobalt' : 'lemon',
    len: a.banana.len,
  },
}));

export const artById = (id: string): ArtPiece => {
  const a = ART.find((p) => p.id === id);
  if (!a) throw new Error(`unknown painting ${id}`);
  return a;
};

/** Pages serves the site under /the-other-way/; dev serves it at /. */
export const artUrl = (file: string) => `${import.meta.env.BASE_URL}gallery/${file}`;

export type Plane = 'up' | 'down' | 'flat';
export type FrameStyle = 'canvas' | 'woodthin' | 'gallery';
export type LightName = 'day' | 'night' | 'tellall' | 'confessional' | 'title';

/** Room light, applied source-atop so only the painted pixels change. */
export const LIGHT: Record<LightName, { tint: string; tintA: number; dark: number; alpha?: number }> = {
  day: { tint: '#FFE8B8', tintA: 0.3, dark: 0.93 },
  night: { tint: '#B7C4E8', tintA: 0.35, dark: 0.62 },
  tellall: { tint: '#FFD796', tintA: 0.3, dark: 0.62 },
  confessional: { tint: '#000000', tintA: 0, dark: 1, alpha: 0.45 },
  title: { tint: '#FFE8B8', tintA: 0.18, dark: 0.97 },
};

export const BORDER: Record<FrameStyle, number> = { canvas: 2.2, woodthin: 3.4, gallery: 4.6 };
export const EDGE: Record<FrameStyle, string> = { canvas: '#261E1A', woodthin: '#462E24', gallery: '#E4E0DA' };

/** A frame is a quarter to a half of a 64×46 wall face at map zoom. */
export const WALL_FACE = { w: TILE_W / 2, h: 46 };
export const MAP_FRAME = { min: WALL_FACE.w / 4, max: WALL_FACE.w / 2 };
/** Screen-space scenes: long side 50–80 px, and never more than 7% of 1280. */
export const SCREEN_FRAME = { min: 50, max: 80, screenW: 1280, maxFrac: 0.07 };

export interface ScreenPlacement {
  kind: 'screen';
  id: string;
  room: string;
  x: number;
  y: number;
  /** Outer width before a diamond is turned 45°. */
  w: number;
  plane: 'flat';
  style: FrameStyle;
  light: LightName;
  wallColor: number;
  depth: number;
}

export interface IsoPlacement {
  kind: 'iso';
  id: string;
  room: `home:${CountryId}`;
  tx: number;
  ty: number;
  plane: 'up' | 'down';
  /** Outer width at map zoom (16–32). The home draws it scaled with the room. */
  w: number;
  style: FrameStyle;
}

/**
 * Where each piece hangs. At most two in a room. Nothing on the outdoor
 * compound. A piece may hang in more than one room; its banana counts once.
 * g03 stays in the manifest for the cafe, which this pass does not build.
 */
export const PLACEMENTS: (ScreenPlacement | IsoPlacement)[] = [
  // dinner setting, every country: small, above the sideboard on the right
  { kind: 'screen', id: 'g04', room: 'dinner', x: 1165, y: 148, w: 56, plane: 'flat', style: 'woodthin', light: 'day', wallColor: 0x4a3728, depth: 5 },
  // tea setting: the tall panel in the alcove on the left wall
  { kind: 'screen', id: 'g07', room: 'tea', x: 90, y: 158, w: 40, plane: 'flat', style: 'woodthin', light: 'day', wallColor: 0xc4b496, depth: 5 },
  // confessional booth, lower left, under the shade and clear of the buttons
  { kind: 'screen', id: 'g01', room: 'confessional', x: 100, y: 545, w: 58, plane: 'flat', style: 'canvas', light: 'confessional', wallColor: 0x1a120c, depth: 41 },
  // Tell-All back wall: one to the left, one right of centre
  { kind: 'screen', id: 'g02', room: 'tellall', x: 150, y: 132, w: 60, plane: 'flat', style: 'woodthin', light: 'tellall', wallColor: 0x1f2c56, depth: 5 },
  { kind: 'screen', id: 'g04', room: 'tellall', x: 1100, y: 148, w: 70, plane: 'flat', style: 'woodthin', light: 'tellall', wallColor: 0x1f2c56, depth: 5 },
  // Title: a tiny diamond leaning on the garden fence in the lower-left hills
  { kind: 'screen', id: 'g05', room: 'title', x: 118, y: 528, w: 50, plane: 'flat', style: 'canvas', light: 'title', wallColor: 0x4f7f6a, depth: 5 },

  // Home interiors. Left back wall is plane "up" (tx 0); right back wall is "down" (ty 0).
  { kind: 'iso', id: 'g08', room: 'home:ethiopia', tx: 0, ty: 2, plane: 'up', w: 16, style: 'canvas' },
  { kind: 'iso', id: 'g06', room: 'home:ethiopia', tx: 3, ty: 0, plane: 'down', w: 20, style: 'woodthin' },
  { kind: 'iso', id: 'g09', room: 'home:mexico', tx: 3, ty: 0, plane: 'down', w: 28, style: 'woodthin' },
  { kind: 'iso', id: 'g07', room: 'home:japan', tx: 2, ty: 0, plane: 'down', w: 17, style: 'woodthin' },
  { kind: 'iso', id: 'g10', room: 'home:egypt', tx: 0, ty: 2, plane: 'up', w: 22, style: 'woodthin' },
  { kind: 'iso', id: 'g05', room: 'home:philippines', tx: 3, ty: 0, plane: 'down', w: 22, style: 'canvas' },
  { kind: 'iso', id: 'g11', room: 'home:vietnam', tx: 0, ty: 2, plane: 'up', w: 23, style: 'woodthin' },
];

export const placementsIn = (room: string) => PLACEMENTS.filter((p) => p.room === room);

/** Paintings a player can actually find. The cafe piece is not hung yet. */
export const placedBananaIds = (): string[] => [...new Set(PLACEMENTS.map((p) => p.id))];

export const isScreen = (p: ScreenPlacement | IsoPlacement): p is ScreenPlacement => p.kind === 'screen';

/** Outer width and height before the diamond turn, in the placement's own pixels. */
export function frameSize(p: { id: string; w: number }, a: ArtPiece = artById(p.id)): { w: number; h: number } {
  return { w: p.w, h: a.diamond ? p.w : p.w * (a.h / a.w) };
}

/**
 * What hang() displays: the frame itself, not the bake's padding.
 * A diamond uses the rotated square. Shear adds height and does not change width.
 */
export function displaySpan(frameW: number, frameH: number, diamond: boolean, slope = 0): { w: number; h: number } {
  const w = diamond ? frameW * Math.SQRT2 : frameW;
  const h = (diamond ? frameW * Math.SQRT2 : frameH) + Math.abs(slope) * w;
  return { w, h };
}

/** How big a flat piece reads, after a diamond is turned 45°. */
export function visualSize(p: { id: string; w: number }, a: ArtPiece = artById(p.id)): { w: number; h: number } {
  const box = frameSize(p, a);
  return displaySpan(box.w, box.h, a.diamond, 0);
}

/**
 * Where a banana sits relative to the frame's centre, after the diamond turn
 * and the wall shear. Flat and centred, this is (0, 0).
 */
export function bananaOffset(o: {
  u: number; v: number; frameW: number; frameH: number; border: number; slope: number; rot: number;
}): { x: number; y: number } {
  const iw = o.frameW - 2 * o.border;
  const ih = o.frameH - 2 * o.border;
  const bx = o.border + iw * o.u - o.frameW / 2;
  const by = o.border + ih * o.v - o.frameH / 2;
  const c = Math.cos(o.rot);
  const s = Math.sin(o.rot);
  const rx = bx * c - by * s;
  const ry = bx * s + by * c;
  return { x: rx, y: ry + o.slope * rx };
}

export const planeSlope = (plane: Plane) => (plane === 'down' ? 0.5 : plane === 'up' ? -0.5 : 0);

/**
 * Hang point on an iso wall. The centre sits about 25 px above the floor line
 * at map zoom, and the depth is the wall's depth plus 0.1.
 */
export function wallHangPoint(
  origin: { x: number; y: number },
  tx: number,
  ty: number,
  plane: 'up' | 'down',
  z = 1,
): { x: number; y: number; depth: number; wallDepth: number } {
  const tw = TILE_W * z;
  const th = TILE_H * z;
  const px = origin.x + (tx - ty) * (tw / 2);
  const py = origin.y + (tx + ty) * (th / 2);
  const wallDepth = py + th * 0.75;
  return {
    x: plane === 'down' ? px - tw / 4 : px + tw / 4,
    y: py + 23 * z,
    wallDepth,
    depth: wallDepth + 0.1,
  };
}
