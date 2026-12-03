import Phaser from 'phaser';
import { INK, shadeOf } from '../core/faces';
import { bananaFoundIds, collectArtBanana } from '../core/bananas';
import { saveNow, session } from '../game';
import { load } from '../core/save';
import {
  BORDER, EDGE, LIGHT, artById, artUrl, bananaOffset, displaySpan, frameSize, planeSlope, placedBananaIds,
  type FrameStyle, type LightName, type Plane, type ScreenPlacement,
} from '../data/gallery';
import { W, text } from './kit';

const BANANA_INK = { lemon: '#ECCF32', cobalt: '#3A5893' };
const S = 4; // supersample the bake; a hung frame is a few KB

export interface Hang {
  id: string;
  x: number;
  y: number;
  /** Outer width in the scene's pixels. */
  w: number;
  plane: Plane;
  style: FrameStyle;
  light: LightName;
  wallColor: number;
  depth: number;
  room: string;
  /** 18 px at map zoom. Scale it with an interior. */
  hit?: number;
  /** Hard-shadow offset. Map zoom is (1.2, 1.6); screen scenes use a little more. */
  shadow?: { x: number; y: number };
  into?: Phaser.GameObjects.Container;
  onFound?: () => void;
}

const storage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export const hitBanana = (over?: { getData?: (k: string) => unknown }[]) =>
  !!over?.some((o) => o.getData?.('banana'));

export function bananaLine(): string {
  const ids = placedBananaIds();
  const n = bananaFoundIds(storage(), session.state ?? load(), ids).length;
  return `Bananas ${n} of ${ids.length}`;
}

/**
 * New text is near-black on a light cream plate.
 * #1d1712 on #fbf6ea is about 16:1; on #f4ecda about 15:1.
 */
export const PLATE = { ink: '#1d1712', paper: '#fbf6ea' } as const;

/** One line, then it goes. The painting itself never says anything. */
export function bananaToast(scene: Phaser.Scene, line = 'You found a banana.') {
  const t = text(scene, W / 2, 300, line, 20, PLATE.ink, {
    backgroundColor: PLATE.paper, padding: { x: 14, y: 8 },
  }).setOrigin(0.5).setDepth(500).setScrollFactor(0);
  scene.time.delayedCall(2400, () => t.destroy());
}

function noteBanana(scene: Phaser.Scene, id: string): boolean {
  const fresh = collectArtBanana(id, storage(), session.state);
  if (session.state) saveNow();
  if (fresh) bananaToast(scene);
  return fresh;
}

/** Load the crops a scene hangs. A failed file is recorded so the tribute can stand in. */
export function ensureArt(scene: Phaser.Scene, ids: string[]): Promise<Set<string>> {
  const missing = new Set<string>();
  const need = [...new Set(ids)].filter((id) => !scene.textures.exists(`art:${id}`));
  if (!need.length) return Promise.resolve(missing);
  return new Promise((resolve) => {
    const onErr = (file: { key: string }) => {
      if (String(file.key).startsWith('art:')) missing.add(String(file.key));
    };
    scene.load.on('loaderror', onErr);
    for (const id of need) scene.load.image(`art:${id}`, artUrl(artById(id).file));
    scene.load.once('complete', () => {
      scene.load.off('loaderror', onErr);
      resolve(missing);
    });
    if (!scene.load.isLoading()) scene.load.start();
  });
}

function sourceImage(scene: Phaser.Scene, id: string): CanvasImageSource | null {
  const key = `art:${id}`;
  if (!scene.textures.exists(key)) return null;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement | undefined;
  if (!src || ('naturalWidth' in src && !src.naturalWidth)) return null;
  return src;
}

/**
 * Code-drawn stand-in, used only when the photo fails to load.
 * A few shapes in the round-3 palette, inside the same frame. Not a copy.
 */
export function tribute(f: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, h: number) {
  const ink = INK;
  f.save();
  f.beginPath();
  f.rect(x, y, w, h);
  f.clip();
  f.fillStyle = '#2a211c';
  f.fillRect(x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (id) {
    case 'g01': { // chalk ground, a banana arc over a stick figure, a few dashes
      f.fillStyle = '#d9d3c8'; f.fillRect(x, y, w, h);
      stick(f, cx, cy + h * 0.06, h * 0.34, ink);
      arcBanana(f, cx, cy - h * 0.16, w * 0.28, '#ECCF32', ink);
      dashes(f, x + w * 0.12, y + h * 0.78, 6, ink, w * 0.08);
      dashes(f, x + w * 0.55, y + h * 0.82, 3, '#B8322D', w * 0.07);
      break;
    }
    case 'g02': {
      f.fillStyle = '#241c38'; f.fillRect(x, y, w, h);
      f.fillStyle = 'rgba(236,207,50,.25)';
      f.beginPath(); f.moveTo(cx, y + h * 0.08); f.lineTo(cx - w * 0.28, y + h * 0.92); f.lineTo(cx + w * 0.28, y + h * 0.92); f.fill();
      stick(f, cx, cy, h * 0.28, ink);
      f.fillStyle = '#ECCF32'; f.beginPath(); f.ellipse(cx, cy - h * 0.22, w * 0.08, h * 0.07, 0, 0, Math.PI * 2); f.fill();
      for (let i = 0; i < 3; i++) arcBanana(f, x + w * (0.28 + i * 0.22), y + h * 0.84, w * 0.1, '#ECCF32', ink);
      break;
    }
    case 'g03': {
      f.fillStyle = '#e4e0da'; f.fillRect(x, y, w, h);
      stick(f, cx - w * 0.08, cy, h * 0.3, ink);
      f.strokeStyle = ink; f.lineWidth = Math.max(2, w * 0.03);
      f.beginPath(); f.arc(cx - w * 0.02, cy + h * 0.16, w * 0.1, 0, Math.PI * 2); f.stroke();
      f.beginPath(); f.moveTo(cx + w * 0.12, cy + h * 0.2); f.lineTo(cx + w * 0.28, cy + h * 0.2); f.lineTo(cx + w * 0.2, cy); f.closePath(); f.stroke();
      f.fillStyle = '#1d1712'; f.fillRect(x + w * 0.72, cy - h * 0.08, w * 0.18, h * 0.2);
      break;
    }
    case 'g04': {
      f.fillStyle = '#B8322D'; f.fillRect(x, y, w, h);
      f.fillStyle = '#F4E6C4';
      f.beginPath(); f.moveTo(x + w * 0.15, y + h * 0.2); f.lineTo(x + w * 0.7, y + h * 0.15); f.lineTo(x + w * 0.62, y + h * 0.85); f.lineTo(x + w * 0.12, y + h * 0.75); f.fill();
      f.fillStyle = '#E8B14A';
      for (let i = 0; i < 6; i++) f.fillRect(x + w * (0.22 + (i % 3) * 0.12), y + h * (0.32 + Math.floor(i / 3) * 0.22), w * 0.04, h * 0.05);
      f.fillStyle = '#ECCF32'; f.beginPath(); f.arc(x + w * 0.78, cy, w * 0.12, Math.PI * 0.15, Math.PI * 1.15); f.fill();
      f.strokeStyle = ink; f.lineWidth = 2; f.beginPath(); f.moveTo(x + w * 0.8, y + h * 0.28); f.lineTo(x + w * 0.9, y + h * 0.18); f.stroke();
      break;
    }
    case 'g05': {
      f.fillStyle = '#462E24'; f.fillRect(x, y, w, h);
      const cols = ['#ECCF32', '#B8322D', '#7FA05A', '#3A5893', '#E8A882', '#E4E0DA'];
      cols.forEach((c, i) => arcBanana(f, x + w * (0.22 + (i % 3) * 0.28), y + h * (0.32 + Math.floor(i / 3) * 0.4), w * 0.16, c, ink));
      break;
    }
    case 'g06': {
      f.fillStyle = '#462E24'; f.fillRect(x, y, w, h);
      f.strokeStyle = ink; f.lineWidth = Math.max(3, w * 0.06);
      f.beginPath();
      f.moveTo(cx, y + h * 0.12); f.quadraticCurveTo(cx + w * 0.2, cy, cx, y + h * 0.55);
      f.quadraticCurveTo(cx - w * 0.2, cy, cx, y + h * 0.12);
      f.moveTo(cx - w * 0.28, cy); f.quadraticCurveTo(cx, cy - h * 0.16, cx + w * 0.28, cy);
      f.stroke();
      f.fillStyle = '#E4E0DA';
      for (let i = 0; i < 3; i++) { f.beginPath(); f.ellipse(cx + (i - 1) * w * 0.16, cy - h * 0.08, w * 0.07, h * 0.12, 0, 0, Math.PI * 2); f.fill(); }
      f.fillStyle = 'rgba(228,224,218,.35)';
      for (let i = 0; i < 12; i++) { f.beginPath(); f.arc(x + w * (0.15 + (i % 4) * 0.22), y + h * (0.2 + Math.floor(i / 4) * 0.28), w * 0.06, 0, Math.PI * 2); f.fill(); }
      break;
    }
    case 'g07': {
      f.fillStyle = '#1a1714'; f.fillRect(x, y, w, h);
      f.fillStyle = '#E8A882'; f.beginPath(); f.ellipse(cx, y + h * 0.22, w * 0.28, h * 0.1, 0, 0, Math.PI * 2); f.fill();
      f.strokeStyle = '#B8322D'; f.lineWidth = Math.max(3, w * 0.06); f.beginPath(); f.arc(cx, cy, w * 0.22, 0, Math.PI * 2); f.stroke();
      f.fillStyle = '#7FA05A'; f.beginPath(); f.moveTo(cx - w * 0.16, y + h * 0.62); f.quadraticCurveTo(cx, y + h * 0.78, cx + w * 0.16, y + h * 0.62); f.quadraticCurveTo(cx, y + h * 0.7, cx - w * 0.16, y + h * 0.62); f.fill();
      f.fillStyle = '#ECCF32'; f.beginPath(); f.moveTo(cx, y + h * 0.8); f.lineTo(cx + w * 0.16, y + h * 0.94); f.lineTo(cx - w * 0.16, y + h * 0.94); f.fill();
      f.fillStyle = '#7B5F8A'; f.beginPath(); f.moveTo(x + w * 0.2, y + h * 0.42); f.lineTo(x + w * 0.8, y + h * 0.4); f.lineTo(x + w * 0.7, y + h * 0.52); f.lineTo(x + w * 0.28, y + h * 0.54); f.fill();
      break;
    }
    case 'g08': {
      f.fillStyle = '#D9742F'; f.fillRect(x, y + h * 0.55, w, h * 0.45);
      f.fillStyle = '#c96a3a'; f.fillRect(x, y, w, h * 0.55);
      f.fillStyle = '#E4E0DA'; f.beginPath(); f.ellipse(cx, cy + h * 0.08, w * 0.28, h * 0.22, 0, 0, Math.PI * 2); f.fill();
      f.fillStyle = '#D9742F'; f.beginPath(); f.ellipse(cx - w * 0.08, cy + h * 0.02, w * 0.1, h * 0.08, 0, 0, Math.PI * 2); f.fill();
      f.fillStyle = '#462E24'; f.beginPath(); f.ellipse(cx + w * 0.1, cy + h * 0.12, w * 0.08, h * 0.07, 0, 0, Math.PI * 2); f.fill();
      f.fillStyle = '#E4E0DA';
      f.beginPath(); f.ellipse(cx - w * 0.12, cy - h * 0.16, w * 0.08, h * 0.08, -0.4, 0, Math.PI * 2); f.fill();
      f.beginPath(); f.ellipse(cx + w * 0.12, cy - h * 0.16, w * 0.08, h * 0.08, 0.4, 0, Math.PI * 2); f.fill();
      break;
    }
    case 'g09': {
      f.fillStyle = '#1d3a4a'; f.fillRect(x, y, w, h);
      f.fillStyle = '#E4E0DA';
      f.beginPath(); f.ellipse(x + w * 0.28, cy, w * 0.16, h * 0.28, 0, 0, Math.PI * 2); f.fill();
      f.beginPath(); f.ellipse(cx + w * 0.06, cy + h * 0.08, w * 0.14, h * 0.22, 0, 0, Math.PI * 2); f.fill();
      f.beginPath(); f.ellipse(x + w * 0.74, cy - h * 0.02, w * 0.14, h * 0.24, 0, 0, Math.PI * 2); f.fill();
      f.strokeStyle = ink; f.lineWidth = Math.max(2, h * 0.06); f.beginPath();
      f.moveTo(x + w * 0.74, cy - h * 0.18); f.quadraticCurveTo(x + w * 0.86, y + h * 0.12, x + w * 0.78, y + h * 0.2); f.stroke();
      break;
    }
    case 'g10': {
      f.fillStyle = '#241c18'; f.fillRect(x, y, w, h);
      const cols = ['#ECCF32', '#B8322D', '#7FA05A', '#E4E0DA', '#3A5893', '#E8A882'];
      const rand = mulberry(10);
      f.lineWidth = Math.max(2, w * 0.03); f.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        f.strokeStyle = cols[i % cols.length];
        f.beginPath();
        let px = x + rand() * w, py = y + rand() * h;
        f.moveTo(px, py);
        for (let k = 0; k < 3; k++) { px = x + rand() * w; py = y + rand() * h; f.lineTo(px, py); }
        f.stroke();
      }
      break;
    }
    case 'g11': {
      f.fillStyle = '#c8c2b8'; f.fillRect(x, y, w, h);
      f.strokeStyle = ink; f.lineWidth = Math.max(4, w * 0.07); f.lineCap = 'round';
      f.beginPath();
      f.moveTo(x + w * 0.25, y + h * 0.15);
      f.bezierCurveTo(x + w * 0.9, y + h * 0.2, x + w * 0.1, y + h * 0.55, x + w * 0.75, y + h * 0.85);
      f.stroke();
      f.fillStyle = ink;
      for (let i = 0; i < 5; i++) f.fillRect(x + w * (0.3 + i * 0.1), y + h * (0.3 + (i % 2) * 0.08), w * 0.03, h * 0.03);
      break;
    }
    default: {
      f.fillStyle = '#E4E0DA'; f.fillRect(x, y, w, h);
      arcBanana(f, cx, cy, Math.min(w, h) * 0.25, '#ECCF32', ink);
    }
  }
  f.restore();
}

function stick(f: CanvasRenderingContext2D, x: number, y: number, h: number, ink: string) {
  f.strokeStyle = ink; f.lineWidth = Math.max(2, h * 0.08); f.lineCap = 'round';
  f.beginPath();
  f.moveTo(x, y - h * 0.35); f.lineTo(x, y + h * 0.35);
  f.moveTo(x - h * 0.22, y); f.lineTo(x + h * 0.22, y);
  f.moveTo(x, y + h * 0.35); f.lineTo(x - h * 0.16, y + h * 0.62); f.moveTo(x, y + h * 0.35); f.lineTo(x + h * 0.16, y + h * 0.62);
  f.stroke();
  f.beginPath(); f.arc(x, y - h * 0.48, h * 0.12, 0, Math.PI * 2); f.stroke();
}

function arcBanana(f: CanvasRenderingContext2D, x: number, y: number, len: number, fill: string, ink: string) {
  f.lineCap = 'round';
  f.strokeStyle = ink; f.lineWidth = len * 0.45;
  f.beginPath(); f.arc(x, y, len, Math.PI * 0.15, Math.PI * 0.9); f.stroke();
  f.strokeStyle = fill; f.lineWidth = len * 0.22;
  f.beginPath(); f.arc(x, y, len, Math.PI * 0.15, Math.PI * 0.9); f.stroke();
}

function dashes(f: CanvasRenderingContext2D, x: number, y: number, n: number, color: string, len: number) {
  f.strokeStyle = color; f.lineWidth = Math.max(1.5, len * 0.15);
  for (let i = 0; i < n; i++) {
    f.beginPath(); f.moveTo(x + i * len * 1.3, y); f.lineTo(x + i * len * 1.3 + len, y - len * 0.4); f.stroke();
  }
}

function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintBanana(
  f: CanvasRenderingContext2D,
  bn: { u: number; v: number; color: keyof typeof BANANA_INK; len: number },
  b: number, iw: number, ih: number, outerW: number,
) {
  const L = Math.min(bn.len, outerW * 0.22) * S;
  const x = b + iw * bn.u;
  const y = b + ih * bn.v;
  const pts: [number, number][] = [[-0.5, -0.05], [-0.2, 0.22], [0.2, 0.22], [0.5, -0.18]].map(([u, v]) => [x + u * L, y + v * L]);
  const line = (width: number, color: string) => {
    f.lineWidth = width; f.strokeStyle = color; f.lineJoin = 'round'; f.lineCap = 'round';
    f.beginPath();
    pts.forEach(([px, py], i) => (i ? f.lineTo(px, py) : f.moveTo(px, py)));
    f.stroke();
  };
  line(L * 0.36, INK);
  line(L * 0.18, BANANA_INK[bn.color]);
}

export interface HungPiece {
  sh: Phaser.GameObjects.Image;
  art: Phaser.GameObjects.Image;
  zone: Phaser.GameObjects.Zone;
}

/** Bake the frame once per piece, plane, style and room, then hang it. The art is not clickable. */
export function hang(scene: Phaser.Scene, h: Hang): HungPiece | null {
  const a = artById(h.id);
  const box = frameSize(h, a);
  const Wf = box.w;
  const Hf = box.h;
  const slope = planeSlope(h.plane);
  const rot = a.diamond ? Math.PI / 4 : 0;
  const light = LIGHT[h.light];
  const key = `artframe:${h.id}:${h.plane}:${h.style}:${h.room}:${h.light}`;
  if (!scene.textures.exists(key)) {
    const b = BORDER[h.style] * S;
    const flat = document.createElement('canvas');
    flat.width = Math.max(1, Math.ceil(Wf * S));
    flat.height = Math.max(1, Math.ceil(Hf * S));
    const f = flat.getContext('2d')!;
    f.imageSmoothingEnabled = true;
    f.fillStyle = EDGE[h.style];
    f.fillRect(0, 0, flat.width, flat.height);
    const iw = flat.width - 2 * b;
    const ih = flat.height - 2 * b;
    const img = sourceImage(scene, h.id);
    if (img && iw > 1 && ih > 1) f.drawImage(img, b, b, iw, ih);
    else tribute(f, h.id, b, b, Math.max(1, iw), Math.max(1, ih));
    f.fillStyle = 'rgba(0,0,0,.28)';
    f.fillRect(b, b, Math.max(0, iw), S);
    f.fillRect(b, b, S, Math.max(0, ih));
    paintBanana(f, a.banana, b, Math.max(1, iw), Math.max(1, ih), Wf);
    f.lineWidth = 1.5 * S;
    f.strokeStyle = INK;
    f.strokeRect(0.5 * S, 0.5 * S, flat.width - S, flat.height - S);
    f.globalCompositeOperation = 'source-atop';
    f.fillStyle = light.tint;
    f.globalAlpha = light.tintA;
    f.fillRect(0, 0, flat.width, flat.height);
    f.fillStyle = '#000';
    f.globalAlpha = Math.max(0, 1 - light.dark);
    f.fillRect(0, 0, flat.width, flat.height);
    f.globalAlpha = 1;
    f.globalCompositeOperation = 'source-over';

    const d = a.diamond ? Wf * Math.SQRT2 : Wf;
    const outW = Math.max(1, Math.ceil(d + 8));
    const outH = Math.max(1, Math.ceil((a.diamond ? d : Hf) + Math.abs(slope) * d + 8));
    const tex = scene.textures.createCanvas(key, outW, outH);
    if (!tex) return null;
    const c = tex.getContext();
    c.setTransform(1, slope, 0, 1, 0, 0);
    c.translate(outW / 2, (outH - slope * outW) / 2);
    c.rotate(rot);
    c.scale(1 / S, 1 / S);
    c.drawImage(flat, -flat.width / 2, -flat.height / 2);
    tex.refresh();
  }

  const wallHex = `#${h.wallColor.toString(16).padStart(6, '0')}`;
  const shadowTint = parseInt(shadeOf(wallHex, 0.4).slice(1), 16);
  const shOff = h.shadow ?? (h.plane === 'flat' ? { x: 2, y: 3 } : { x: 1.2, y: 1.6 });
  const artAlpha = light.alpha ?? 1;
  const span = displaySpan(Wf, Hf, a.diamond, slope);
  const src = scene.textures.get(key).getSourceImage() as { width: number; height: number };
  const fitX = src.width ? span.w / src.width : 1;
  const fitY = src.height ? span.h / src.height : 1;
  const sh = scene.add.image(h.x + shOff.x, h.y + shOff.y, key).setDisplaySize(span.w, span.h).setTintFill(shadowTint).setAlpha(0.42 * artAlpha).setDepth(h.depth - 0.01);
  const art = scene.add.image(h.x, h.y, key).setDisplaySize(span.w, span.h).setDepth(h.depth).setAlpha(artAlpha);
  const off = bananaOffset({
    u: a.banana.u, v: a.banana.v, frameW: Wf, frameH: Hf,
    border: BORDER[h.style], slope, rot,
  });
  const hit = h.hit ?? 18;
  const zone = scene.add.zone(h.x + off.x * fitX, h.y + off.y * fitY, hit, hit)
    .setInteractive({ useHandCursor: true })
    .setDepth(h.depth + 0.2);
  zone.setData('banana', h.id);
  zone.on('pointerup', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
    event.stopPropagation();
    if (noteBanana(scene, h.id)) h.onFound?.();
  });
  if (h.into) h.into.add([sh, art, zone]);
  return { sh, art, zone };
}

/** Hang every screen-space piece for a room (dinner, tea, Tell-All, Title, the booth). */
export async function hangRoom(scene: Phaser.Scene, room: string, placements: ScreenPlacement[], extra: Partial<Hang> = {}) {
  await ensureArt(scene, placements.map((p) => p.id));
  if (!scene.scene.isActive()) return [];
  return placements.map((p) => hang(scene, {
    id: p.id, x: p.x, y: p.y, w: p.w, plane: p.plane, style: p.style, light: p.light,
    wallColor: p.wallColor, depth: p.depth, room: p.room, ...extra,
  }));
}
