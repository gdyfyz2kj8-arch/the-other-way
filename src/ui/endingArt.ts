import Phaser from 'phaser';
import { makeRng } from '../core/rng';
import { wobble, type Pt } from '../core/wobble';
import type { MushroomKind } from '../art/finaleMap';

/**
 * Code-drawn ending art. Mockup PNGs are reference only and are not shipped.
 * Swap one texture by replacing the bake that writes its key.
 * Comments say painterly ink. No dream skin shift: people keep their own colours.
 */

export const ENDING_KEYS = {
  skyFork: 'end-sky-fork',
  skyPark: 'end-sky-park',
  skyMaze: 'end-sky-maze',
  mote: 'end-mote',
  haloS: 'end-halo-S',
  haloM: 'end-halo-M',
  haloL: 'end-halo-L',
  mush: (kind: MushroomKind, seed: number) => `end-mush-${kind}-s${seed % 3}`,
  wall: (v: number) => `end-wall-swamp-v${v % 4}`,
  waterline: 'end-waterline',
  ripple: 'end-ripple',
  fog: (id: 'a' | 'b' | 'c') => `end-fog-${id}`,
  vignette: 'end-vignette',
  lightPool: 'end-light-pool',
  /** Same key as the gallery crop. The stand-in is only used if that file fails to load. */
  banana: 'g05-banana-pile',
  clasp: (seed: number) => `end-clasp-${seed}`,
  pair: (id: string) => `end-pair-${id.replace(/[^a-z0-9:-]/gi, '')}`,
} as const;

const INK = '#1D1712';
const PAL = {
  grass: '#B9BE55', grassShadow: '#8FA84C', grassDot: '#F2E08A',
  path: '#F0D9A8', pathDot: '#D9B77E',
  marsh: '#2E4D52', marshDeep: '#1F3A40',
  water: '#375958', waterDeep: '#2A4448', ripple: '#BFE3DC',
  hedgeTop: '#6F7B3F', hedgeLeft: '#4A5A33', hedgeRight: '#2E4A44', hedgeDot: '#8C9650',
  reed: '#6C7330', reedDark: '#4A5422', cattail: '#7A4A2A',
  cap: '#EE9DB0', capAlt: '#F3B9AE', capShadow: '#C79AC0', capSpot: '#FFF6E4', capUnder: '#E7B7A5',
  stem: '#FFF3D6', stemShadow: '#E8C9A0', wing: '#FFF3D6', wingShadow: '#FADC94',
  halo: '#FFD76A', haloCore: '#FFF2B8', mote: '#FFF2B8',
  skyManiaTop: '#FBC678', skyManiaLow: '#F3B9AE', skyGlow: '#FEF3BD',
  skyDemTop: '#594A6B', skyDemLow: '#3B3551',
  fogTeal: '#7FB5B0', fogViolet: '#8A78B0', fogMid: '#788990',
};

export const C = (hex: string) => Phaser.Display.Color.HexStringToColor(hex).color;

export function quad(a: Pt, c: Pt, b: Pt, n = 8): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    });
  }
  return out;
}

export function inked(g: Phaser.GameObjects.Graphics, pts: Pt[], fill: string, shade: Pt[] | null, shadeCol: string | null, inkW: number) {
  g.fillStyle(C(fill), 1);
  g.fillPoints(pts, true);
  if (shade && shadeCol) {
    g.fillStyle(C(shadeCol), 1);
    g.fillPoints(shade, true);
  }
  if (inkW > 0) {
    g.lineStyle(inkW, C(INK), 1);
    g.strokePoints(pts, true);
    pts.forEach((p) => g.fillCircle(p.x, p.y, inkW / 2));
  }
}

export function softBlob(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, hex: string, a: number, steps = 8) {
  g.fillStyle(C(hex), (a / steps) * 1.6);
  for (let i = 0; i < steps; i++) g.fillCircle(x, y, r * (1 - i / steps));
}

function inPoly(p: Pt, poly: Pt[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

export function stipple(g: Phaser.GameObjects.Graphics, poly: Pt[], color: number, n: number, seed: number, rmin = 1.2, rmax = 2.6) {
  const r = makeRng(seed);
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const k = Math.ceil(Math.sqrt(n * 2.2));
  let count = 0;
  g.fillStyle(color, 1);
  for (let gx = 0; gx < k && count < n; gx++) {
    for (let gy = 0; gy < k && count < n; gy++) {
      const p = { x: x0 + ((gx + r.next()) / k) * (x1 - x0), y: y0 + ((gy + r.next()) / k) * (y1 - y0) };
      if (inPoly(p, poly)) {
        g.fillCircle(p.x, p.y, rmin + r.next() * (rmax - rmin));
        count++;
      }
    }
  }
}

function gfx(scene: Phaser.Scene) {
  return scene.make.graphics({ x: 0, y: 0 }, false);
}

function mix(a: string, b: string, t: number) {
  const pa = C(a);
  const pb = C(b);
  const ch = (shift: number) => {
    const av = (pa >> shift) & 255;
    const bv = (pb >> shift) & 255;
    return Math.round(av + (bv - av) * t);
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function bakeSky(scene: Phaser.Scene, key: string, leftTop: string, leftLow: string, rightTop: string, rightLow: string) {
  if (scene.textures.exists(key)) return;
  const g = gfx(scene);
  const w = 1280;
  const h = 720;
  for (let x = 0; x < w; x += 4) {
    const u = x / (w - 4);
    const band = Math.min(1, Math.max(0, (u - 0.38) / 0.24));
    const top = mix(leftTop, rightTop, band);
    const low = mix(leftLow, rightLow, band);
    for (let y = 0; y < h; y += 8) {
      g.fillStyle(mix('#' + top.toString(16).padStart(6, '0'), '#' + low.toString(16).padStart(6, '0'), y / h), 1);
      g.fillRect(x, y, 4, 8);
    }
  }
  g.generateTexture(key, w, h);
  g.destroy();
}

function bakeHalo(scene: Phaser.Scene, key: string, w: number, h: number) {
  if (scene.textures.exists(key)) return;
  const g = gfx(scene);
  const cx = w / 2;
  const cy = h / 2;
  g.lineStyle(5, C(INK), 0.55);
  g.strokeEllipse(cx, cy, w - 10, h - 6);
  g.lineStyle(3, C(PAL.halo), 1);
  g.strokeEllipse(cx, cy, w - 10, h - 6);
  g.lineStyle(1, C(PAL.haloCore), 1);
  g.strokeEllipse(cx, cy, w - 10, h - 6);
  g.generateTexture(key, w, h);
  g.destroy();
}

function ellipsePts(cx: number, cy: number, rx: number, ry: number, n: number, from = 0, to = Math.PI * 2): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

function bakeMushroom(scene: Phaser.Scene, kind: MushroomKind, seed: number) {
  const key = ENDING_KEYS.mush(kind, seed);
  if (scene.textures.exists(key)) return;
  const large = kind === 'wing-L';
  const mid = kind === 'halo-M' || kind === 'wing-M';
  const bell = kind === 'bell';
  const w = large ? 160 : kind === 'wing-M' ? 108 : mid ? 66 : bell ? 40 : 36;
  const h = large ? 140 : kind === 'wing-M' ? 96 : mid ? 74 : bell ? 70 : 40;
  const g = gfx(scene);
  const r = makeRng(seed * 17 + kind.length * 3);
  const cx = w / 2;
  const base = h - 6;
  const capW = large ? 96 : mid ? 56 : bell ? 14 : 28;
  const capH = large ? 50 : mid ? 30 : bell ? 30 : 16;
  const stemW = large ? 22 : mid ? 14 : bell ? 8 : 8;
  const stemH = large ? 54 : mid ? 30 : bell ? 22 : 14;
  const capY = base - stemH;
  if (kind === 'wing-M' || kind === 'wing-L') {
    const k = large ? 1.9 : 1;
    const angles = [20, 38, 56, 74, 92];
    const lengths = [34, 30, 26, 22, 18];
    const ink = large ? 2.5 : 1.5;
    for (const side of [-1, 1] as const) {
      for (let i = angles.length - 1; i >= 0; i--) {
        const ang = (angles[i] * Math.PI) / 180;
        const len = lengths[i] * k;
        const root = { x: cx + side * 8, y: base - stemH * 0.55 };
        const tip = { x: root.x + side * Math.cos(ang) * len, y: root.y - Math.sin(ang) * len * 0.78 };
        const mid = { x: (root.x + tip.x) / 2, y: (root.y + tip.y) / 2 };
        const px = -side * Math.sin(ang);
        const py = -Math.cos(ang);
        const bulge = 6.5 * k;
        const petal = [
          ...quad(root, { x: mid.x + px * bulge, y: mid.y + py * bulge }, tip, 4),
          ...quad(tip, { x: mid.x - px * bulge * 0.65, y: mid.y - py * bulge * 0.65 }, root, 4),
        ];
        g.fillStyle(C(i % 2 ? PAL.wingShadow : PAL.wing), 1);
        g.fillPoints(petal, true);
        g.lineStyle(ink, C(INK), 1);
        g.strokePoints(petal, true);
      }
    }
  }
  const stem = wobble([
    { x: cx - stemW / 2, y: base },
    { x: cx - stemW * 0.65, y: base - stemH * 0.45 },
    { x: cx - stemW * 0.32, y: capY },
    { x: cx + stemW * 0.32, y: capY },
    { x: cx + stemW * 0.65, y: base - stemH * 0.45 },
    { x: cx + stemW / 2, y: base },
  ], seed + 4, 1.2, 2);
  inked(g, stem, PAL.stem, stem.slice(3), PAL.stemShadow, kind === 'halo-S' ? 0 : 2);
  const capFill = r.next() < 0.5 ? PAL.cap : PAL.capAlt;
  const cap = wobble(ellipsePts(cx, capY, capW / 2, capH * 0.55, 14, Math.PI, Math.PI * 2).concat([
    { x: cx + capW / 2, y: capY },
    { x: cx - capW / 2, y: capY },
  ]), seed + 9, 1.4, 2);
  inked(g, cap, capFill, null, null, kind === 'halo-S' ? 0 : kind === 'wing-L' ? 3 : 2);
  g.fillStyle(C(PAL.capUnder), 1);
  g.fillEllipse(cx, capY + 2, capW * 0.8, capH * 0.28);
  g.fillStyle(C(PAL.capShadow), 1);
  g.fillEllipse(cx + capW * 0.16, capY + 2, capW * 0.42, capH * 0.36);
  if (kind !== 'halo-S') {
    const spots = bell ? 3 : 5 + Math.floor(r.next() * 4);
    g.fillStyle(C(PAL.capSpot), 1);
    for (let i = 0; i < spots; i++) {
      g.fillCircle(cx + (r.next() - 0.5) * capW * 0.6, capY - r.next() * capH * 0.35, 1.5 + r.next() * 2);
    }
  }
  if (bell) {
    g.fillStyle(C(PAL.mote), 0.9);
    g.fillCircle(cx, capY - 6, 3);
  }
  g.generateTexture(key, w, h);
  g.destroy();
}

function bakeWall(scene: Phaser.Scene, v: number) {
  const key = ENDING_KEYS.wall(v);
  if (scene.textures.exists(key)) return;
  const g = gfx(scene);
  const cx = 68;
  const y0 = 8;
  const hgt = 46;
  const diamond = (y: number): Pt[] => [
    { x: cx, y },
    { x: cx + 60, y: y + 30 },
    { x: cx, y: y + 60 },
    { x: cx - 60, y: y + 30 },
  ];
  const topPts = wobble(diamond(y0), 20 + v, 1.6, 2);
  const ground = diamond(y0 + hgt);
  const left: Pt[] = [topPts[3] ?? ground[3], topPts[2] ?? ground[2], ground[2], ground[3]];
  const right: Pt[] = [topPts[2] ?? ground[2], topPts[1] ?? ground[1], ground[1], ground[2]];
  g.fillStyle(C(PAL.hedgeLeft), 1);
  g.fillPoints(left, true);
  g.fillStyle(C(PAL.hedgeRight), 1);
  g.fillPoints(right, true);
  g.lineStyle(2, C(INK), 0.9);
  g.strokePoints(left, true);
  g.strokePoints(right, true);
  inked(g, topPts, PAL.hedgeTop, null, null, 3);
  g.fillStyle(C(PAL.hedgeTop), 1);
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    g.fillCircle(cx - 50 + u * 100, y0 + 18 + Math.sin(u * Math.PI) * 6, 4);
  }
  stipple(g, topPts, C(PAL.hedgeDot), 20, 30 + v);
  stipple(g, left, C(PAL.hedgeDot), 12, 40 + v);
  stipple(g, right, C(PAL.reedDark), 6, 50 + v);
  g.lineStyle(2, C(PAL.reed), 1);
  const tufts = 2 + (v % 2);
  for (let i = 0; i < tufts; i++) {
    const x = cx - 20 + i * 18 + v * 3;
    g.lineBetween(x, y0 + hgt + 50, x - 4 + i, y0 + hgt + 30);
    g.lineBetween(x + 4, y0 + hgt + 52, x + 6, y0 + hgt + 34);
    if (i === 0) {
      g.fillStyle(C(PAL.cattail), 1);
      g.fillEllipse(x - 4, y0 + hgt + 28, 4, 10);
    }
  }
  g.generateTexture(key, 136, 122);
  g.destroy();
}

function bakeFog(scene: Phaser.Scene, id: 'a' | 'b' | 'c') {
  const key = ENDING_KEYS.fog(id);
  if (scene.textures.exists(key)) return;
  const g = gfx(scene);
  const r = makeRng(id.charCodeAt(0) * 13);
  const cols = [PAL.fogTeal, PAL.fogViolet, PAL.fogMid];
  for (let i = 0; i < 7; i++) softBlob(g, 28 + r.next() * 200, 24 + r.next() * 80, 36 + r.next() * 48, cols[i % 3], 0.85, 7);
  g.generateTexture(key, 256, 128);
  g.destroy();
}

/** Bake every shared ending texture once. Safe to call again. */
export function bakeEndingArt(scene: Phaser.Scene) {
  bakeSky(scene, ENDING_KEYS.skyFork, PAL.skyManiaTop, PAL.skyManiaLow, PAL.skyDemTop, PAL.skyDemLow);
  bakeSky(scene, ENDING_KEYS.skyPark, PAL.skyManiaTop, PAL.skyGlow, PAL.skyManiaTop, PAL.skyManiaLow);
  bakeSky(scene, ENDING_KEYS.skyMaze, PAL.skyDemTop, PAL.skyDemLow, PAL.skyDemTop, PAL.skyDemLow);
  if (!scene.textures.exists(ENDING_KEYS.mote)) {
    const g = gfx(scene);
    softBlob(g, 8, 8, 8, PAL.mote, 0.9, 6);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 1.6);
    g.generateTexture(ENDING_KEYS.mote, 16, 16);
    g.destroy();
  }
  bakeHalo(scene, ENDING_KEYS.haloS, 40, 18);
  bakeHalo(scene, ENDING_KEYS.haloM, 64, 28);
  bakeHalo(scene, ENDING_KEYS.haloL, 100, 40);
  const kinds: MushroomKind[] = ['halo-S', 'halo-M', 'wing-M', 'wing-L', 'bell'];
  for (const kind of kinds) for (let s = 0; s < 3; s++) bakeMushroom(scene, kind, s);
  for (let v = 0; v < 4; v++) bakeWall(scene, v);
  if (!scene.textures.exists(ENDING_KEYS.waterline)) {
    const g = gfx(scene);
    g.fillStyle(C(PAL.water), 0.7);
    g.fillEllipse(32, 14, 58, 16);
    g.lineStyle(1, C(PAL.ripple), 1);
    g.strokeEllipse(32, 10, 50, 10);
    g.generateTexture(ENDING_KEYS.waterline, 64, 22);
    g.destroy();
  }
  if (!scene.textures.exists(ENDING_KEYS.ripple)) {
    const g = gfx(scene);
    g.lineStyle(2, C(PAL.ripple), 0.9);
    g.strokeEllipse(32, 16, 56, 24);
    g.lineStyle(1, C(PAL.ripple), 0.5);
    g.strokeEllipse(32, 16, 36, 14);
    g.generateTexture(ENDING_KEYS.ripple, 64, 32);
    g.destroy();
  }
  (['a', 'b', 'c'] as const).forEach((id) => bakeFog(scene, id));
  if (!scene.textures.exists(ENDING_KEYS.lightPool)) {
    const g = gfx(scene);
    g.fillStyle(C('#FFE9A8'), 0.25);
    g.fillEllipse(56, 28, 100, 44);
    g.generateTexture(ENDING_KEYS.lightPool, 112, 56);
    g.destroy();
  }
  if (!scene.textures.exists(ENDING_KEYS.vignette)) {
    const g = gfx(scene);
    const w = 1280;
    const h = 720;
    const edge = (cx: number, cy: number, rx: number, ry: number) => {
      for (let i = 6; i >= 1; i--) {
        g.fillStyle(C('#10202A'), 0.09);
        g.fillEllipse(cx, cy, rx * (i / 3), ry * (i / 3));
      }
    };
    edge(w / 2, -30, w * 1.3, 340);
    edge(w / 2, h + 30, w * 1.3, 340);
    edge(-30, h / 2, 380, h * 1.35);
    edge(w + 30, h / 2, 380, h * 1.35);
    edge(-10, -10, 460, 360);
    edge(w + 10, -10, 460, 360);
    edge(-10, h + 10, 460, 360);
    edge(w + 10, h + 10, 460, 360);
    g.generateTexture(ENDING_KEYS.vignette, w, h);
    g.destroy();
  }
}

/** Tiny stand-in if the gallery file cannot be loaded. Same key, 26×25. */
export function bakeBananaStandIn(scene: Phaser.Scene) {
  const g = gfx(scene);
  g.fillStyle(C('#3B2A1C'), 1);
  g.fillRoundedRect(0, 0, 26, 25, 2);
  g.fillStyle(C('#EFE6D2'), 1);
  g.fillRect(2, 2, 22, 21);
  g.lineStyle(2, C('#E8B14A'), 1);
  g.beginPath();
  g.arc(8, 16, 6, Math.PI * 0.9, Math.PI * 1.7, false);
  g.strokePath();
  g.beginPath();
  g.arc(14, 15, 6, Math.PI * 1.0, Math.PI * 1.8, false);
  g.strokePath();
  g.beginPath();
  g.arc(18, 16, 5, Math.PI * 0.8, Math.PI * 1.6, false);
  g.strokePath();
  g.generateTexture(ENDING_KEYS.banana, 26, 25);
  g.destroy();
}

export function bakeClasp(scene: Phaser.Scene, seed: number, skinA: string, skinB: string) {
  const key = ENDING_KEYS.clasp(seed);
  if (scene.textures.exists(key)) return key;
  const g = gfx(scene);
  g.fillStyle(C(skinA), 1);
  g.fillCircle(7, 7, 4);
  g.fillStyle(C(skinB), 1);
  g.fillCircle(13, 7, 4);
  g.lineStyle(2, C(INK), 1);
  g.strokeCircle(7, 7, 4);
  g.strokeCircle(13, 7, 4);
  g.generateTexture(key, 20, 14);
  g.destroy();
  return key;
}

export function bakeSeatedPair(scene: Phaser.Scene, id: string, a: { skin: string; hair: string; outfit: string }, b: { skin: string; hair: string; outfit: string }) {
  const key = ENDING_KEYS.pair(id);
  if (scene.textures.exists(key)) return key;
  const g = gfx(scene);
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(48, 54, 70, 18);
  const torso = (x: number, outfit: string, lean: number) => {
    inked(g, [
      { x: x - 12 + lean, y: 28 },
      { x: x + 12 + lean, y: 28 },
      { x: x + 10, y: 52 },
      { x: x - 10, y: 52 },
    ], outfit, null, null, 2);
    g.fillStyle(0x1d1712, 0.18);
    g.fillTriangle(x + 2, 32, x + 12 + lean, 28, x + 10, 52);
  };
  torso(34, a.outfit, -2);
  torso(62, b.outfit, 2);
  const head = (x: number, skin: string, hair: string, seed: number) => {
    g.fillStyle(C(hair), 1);
    g.fillCircle(x, 20, 13);
    g.fillStyle(C(skin), 1);
    g.fillCircle(x, 24, 11);
    g.lineStyle(2, C(INK), 1);
    g.strokeCircle(x, 24, 11);
    g.fillStyle(C(INK), 1);
    g.fillCircle(x - 3, 24, 1.2);
    g.fillCircle(x + 3, 24, 1.2);
    g.lineStyle(1.5, C(INK), 1);
    g.beginPath();
    g.arc(x, 28, 3, 0.2, Math.PI - 0.2, false);
    g.strokePath();
    void seed;
  };
  head(34, a.skin, a.hair, 1);
  head(62, b.skin, b.hair, 2);
  g.fillStyle(C(a.skin), 1);
  g.fillCircle(46, 40, 3);
  g.fillStyle(C(b.skin), 1);
  g.fillCircle(52, 40, 3);
  g.lineStyle(2, C(INK), 1);
  g.strokeCircle(46, 40, 3);
  g.strokeCircle(52, 40, 3);
  g.generateTexture(key, 96, 64);
  g.destroy();
  return key;
}

/** One ground diamond in the shared Graphics. `sx, sy` is the top corner. */
export function paintDiamond(g: Phaser.GameObjects.Graphics, sx: number, sy: number, fill: string, seed: number, inkAlpha: number, dots: string) {
  const raw: Pt[] = [
    { x: sx, y: sy },
    { x: sx + 64, y: sy + 32 },
    { x: sx, y: sy + 64 },
    { x: sx - 64, y: sy + 32 },
  ];
  const pts = wobble(raw, seed, inkAlpha > 0.4 ? 2 : 1.5, 3);
  g.fillStyle(C(fill), 1);
  g.fillPoints(pts, true);
  if (dots) stipple(g, pts, C(dots), 16, seed + 9, 1, 2.4);
  if (inkAlpha > 0) {
    g.lineStyle(2, C(INK), inkAlpha);
    g.strokePoints(pts, true);
  }
}

export const GROUND = {
  grass: PAL.grass,
  grassDot: PAL.grassDot,
  path: PAL.path,
  pathDot: PAL.pathDot,
  marsh: PAL.marsh,
  marshDeep: PAL.marshDeep,
  water: PAL.water,
  waterDeep: PAL.waterDeep,
  ripple: PAL.ripple,
};
