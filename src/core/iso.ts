/** Isometric diamond tiles: tile (tx, ty) -> top corner of its diamond on screen. */
export const TILE_W = 128;
export const TILE_H = 64;

export function isoToScreen(tx: number, ty: number, tileW = TILE_W, tileH = TILE_H) {
  return { x: (tx - ty) * (tileW / 2), y: (tx + ty) * (tileH / 2) };
}

export function screenToIso(x: number, y: number, tileW = TILE_W, tileH = TILE_H) {
  const a = x / (tileW / 2);
  const b = y / (tileH / 2);
  return { tx: Math.floor((a + b) / 2), ty: Math.floor((b - a) / 2) };
}
