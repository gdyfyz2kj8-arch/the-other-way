import { makeRng, type Rng } from './rng';

/**
 * Procedural illustrated portraits. Every face comes from a seed, so the
 * same seed always draws the same person, and no real person is ever used.
 */
export interface FaceOpts {
  gender: 'f' | 'm';
  /** Keeps skin, hair and eyes in ranges typical for the region. Same face shapes everywhere: no caricature. */
  region?: Region;
}

export type Region = 'any' | 'east-africa' | 'central-africa' | 'mesoamerica' | 'east-asia' | 'north-africa' | 'southeast-asia' | 'mekong';

/** Index ranges into SKIN and HAIR, and whether irises stay dark. */
const REGIONS: Record<Exclude<Region, 'any'>, { skin: [number, number]; hair: [number, number]; darkIris: boolean }> = {
  'east-africa': { skin: [4, 8], hair: [0, 2], darkIris: true },
  'central-africa': { skin: [5, 8], hair: [0, 1], darkIris: true },
  mesoamerica: { skin: [2, 6], hair: [0, 3], darkIris: true },
  'east-asia': { skin: [0, 3], hair: [0, 2], darkIris: true },
  'north-africa': { skin: [2, 5], hair: [0, 3], darkIris: false },
  'southeast-asia': { skin: [2, 5], hair: [0, 2], darkIris: true },
  mekong: { skin: [1, 4], hair: [0, 1], darkIris: true },
};

const SKIN = ['#f6d7c3', '#eec1a1', '#e0a982', '#c98e66', '#b07650', '#8d5a3b', '#6f4429', '#55321d', '#3f2414'];
const HAIR = ['#1a1110', '#2b1a12', '#3e2618', '#5a3a22', '#8a5a2b', '#b07b3d', '#d8b26a', '#9a9a9a', '#6b2a1a'];
const IRIS = ['#3b2414', '#5a3a1e', '#2f4f3a', '#3a5a7a', '#6b4a2a', '#1f1f1f'];
// clothes from the design system and soft painted pastels; portrait grounds are pale washes
const SHIRT = ['#b8322d', '#1f6f78', '#e8b14a', '#7b5f6e', '#739660', '#cc745e', '#4b5b92', '#69a29d'];
const BG = ['#f4ecda', '#c7d2d3', '#a8d8b9', '#f6e6b2', '#e8c1c1'];
const LIP = ['#b5605a', '#9c4a45', '#c97b6e', '#7e3b36', '#a8564d'];

type HairStyle = 'short' | 'curly' | 'afro' | 'long' | 'braids' | 'bun' | 'bald' | 'wrap' | 'fade';

function hairStyle(r: Rng, g: FaceOpts['gender']): HairStyle {
  return g === 'f'
    ? r.weighted<HairStyle>([['long', 3], ['curly', 2], ['afro', 2], ['braids', 2], ['bun', 2], ['wrap', 1], ['short', 1]])
    : r.weighted<HairStyle>([['short', 4], ['fade', 3], ['curly', 2], ['afro', 1], ['bald', 1], ['long', 1]]);
}

function hairBack(style: HairStyle, c: string): string {
  switch (style) {
    case 'long':
      return `<path d="M52 104 Q50 60 100 46 Q150 60 148 104 L154 196 Q100 210 46 196 Z" fill="${c}"/>`;
    case 'braids':
      return `<path d="M54 100 Q52 56 100 46 Q148 56 146 100 L150 200 L134 204 L132 120 L68 120 L66 204 L50 200 Z" fill="${c}"/>` +
        [62, 138].map((x) => Array.from({ length: 5 }, (_, i) => `<circle cx="${x}" cy="${130 + i * 15}" r="7" fill="${c}"/>`).join('')).join('');
    case 'afro':
      return `<circle cx="100" cy="88" r="66" fill="${c}"/>`;
    case 'curly':
      return Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI * (0.95 + (i / 10) * 1.1);
        return `<circle cx="${100 + Math.cos(a) * 50}" cy="${92 + Math.sin(a) * 50}" r="17" fill="${c}"/>`;
      }).join('');
    case 'bun':
      return `<circle cx="100" cy="34" r="20" fill="${c}"/>`;
    default:
      return '';
  }
}

function hairFront(style: HairStyle, c: string, accent: string): string {
  switch (style) {
    case 'short':
      return `<path d="M58 92 Q60 50 100 48 Q140 50 142 92 Q128 70 100 68 Q72 70 58 92 Z" fill="${c}"/>`;
    case 'fade':
      return `<path d="M60 88 Q62 52 100 50 Q138 52 140 88 Q120 74 100 74 Q80 74 60 88 Z" fill="${c}" opacity="0.92"/>`;
    case 'long':
    case 'braids':
    case 'bun':
      return `<path d="M56 98 Q58 50 100 48 Q142 50 144 98 Q126 66 98 66 Q74 70 56 98 Z" fill="${c}"/>`;
    case 'afro':
    case 'curly':
      return `<path d="M58 90 Q62 54 100 52 Q138 54 142 90 Q122 72 100 72 Q78 72 58 90 Z" fill="${c}"/>`;
    case 'wrap':
      return `<path d="M50 96 Q48 34 100 30 Q152 34 150 96 Q126 74 100 74 Q74 74 50 96 Z" fill="${accent}"/>` +
        `<path d="M70 44 Q100 26 132 46" stroke="#00000022" stroke-width="5" fill="none"/>` +
        `<circle cx="138" cy="40" r="14" fill="${accent}"/>`;
    case 'bald':
      return `<ellipse cx="88" cy="70" rx="16" ry="7" fill="#ffffff22"/>`;
  }
}

/** The first draws from a face's seed: its colors. Shared by the portrait and the body, so they match. */
function palette(seed: number, opts: FaceOpts) {
  const r = makeRng(seed * 7919 + (opts.gender === 'f' ? 1 : 2));
  const reg = opts.region && opts.region !== 'any' ? REGIONS[opts.region] : null;
  const skin = r.pick(reg ? SKIN.slice(reg.skin[0], reg.skin[1] + 1) : SKIN);
  const hair = r.pick(reg ? HAIR.slice(reg.hair[0], reg.hair[1] + 1) : HAIR);
  const darkSkin = SKIN.indexOf(skin) >= 5;
  const iris = r.pick(reg?.darkIris || (darkSkin && r.next() < 0.9) ? IRIS.slice(0, 2).concat(IRIS[5]) : IRIS);
  const shirt = r.pick(SHIRT);
  const accent = r.pick(SHIRT);
  const bg = r.pick(BG);
  return { r, skin, hair, darkSkin, iris, shirt, accent, bg };
}

/** Skin, hair and clothes for a seated pair. The same colours as the portrait, not a dream recolour. */
export function portraitColors(seed: number, opts: FaceOpts) {
  const { skin, hair, shirt } = palette(seed, opts);
  return { skin, hair, outfit: shirt };
}

/**
 * Cel shading: flat colour, one hard-edged shadow tone, heavy ink outlines and a few
 * hatch strokes in the shadow. The ink look of comic-book shooters meets the soft
 * colour of painted animation; it costs nothing because it's all SVG.
 */
export const INK = '#1d1712';
export const shadeOf = (hex: string, k = 0.22) => {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (v: number) => Math.round(v * (1 - k) + 0x2a * k); // toward a warm dark, not grey
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
};
const hatch = (x: number, y: number, n: number, len: number, w = 1.6) =>
  Array.from({ length: n }, (_, i) => `<path d="M${x + i * 4} ${y + i * 2} l${len * 0.55} ${-len}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" opacity="0.7"/>`).join('');

const PANTS = ['#2d3e50', '#3b3b3b', '#5a4632', '#24364a', '#6b5a45', '#40324a'];
const SHOES = ['#2b1d14', '#1f1f1f', '#5a3a22', '#7a2f2a', '#e8e2d6'];

/**
 * A body to stand under the round portrait: shirt and arms in the portrait's
 * shirt color, hands in its skin, then trousers or a skirt, and shoes.
 * Drawn on a 120 × 150 canvas with the neck at the top middle; the head is the
 * portrait, laid over the top. Cartoonish on purpose: mitten hands, bean feet.
 */
export function bodySvg(seed: number, opts: FaceOpts): string {
  const { skin, shirt, accent } = palette(seed, opts);
  const r = makeRng(seed * 104729 + 17); // its own draws, so faces stay exactly as they were
  const pants = r.pick(PANTS);
  const shoes = r.pick(SHOES);
  const skirt = opts.gender === 'f' && r.next() < 0.5;
  const sleeve = r.next() < 0.4 ? skin : shirt; // short sleeves now and then
  const wave = r.next() < 0.3; // one hand up, waving
  const p: string[] = [`<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">`];
  const shade = shadeOf(pants, 0.3);
  // legs
  if (skirt) {
    p.push(`<rect x="45" y="96" width="11" height="34" rx="5" fill="${skin}"/><rect x="64" y="96" width="11" height="34" rx="5" fill="${skin}"/>`);
  } else {
    p.push(`<rect x="42" y="74" width="16" height="58" rx="7" fill="${pants}"/><rect x="62" y="74" width="16" height="58" rx="7" fill="${pants}"/>`);
    p.push(`<rect x="66" y="78" width="10" height="52" rx="4" fill="${shade}" stroke="none"/>`); // shadow down the far leg
  }
  // feet: two beans pointing a little outward
  p.push(`<ellipse cx="45" cy="134" rx="12" ry="6.5" fill="${shoes}" transform="rotate(-8 45 134)"/>`);
  p.push(`<ellipse cx="75" cy="134" rx="12" ry="6.5" fill="${shoes}" transform="rotate(8 75 134)"/>`);
  // torso (and the skirt or dress below it)
  p.push(`<path d="M30 20 Q60 8 90 20 L84 80 Q60 86 36 80 Z" fill="${shirt}"/>`);
  p.push(`<path d="M70 16 Q82 14 89 21 L83 79 Q76 82 68 82 Q74 50 70 16 Z" fill="${shadeOf(shirt)}" stroke="none"/>`); // torso shadow side
  p.push(`<g stroke="none">${hatch(72, 66, 3, 10, 2)}</g>`);
  if (skirt) p.push(`<path d="M37 72 L83 72 L94 104 Q60 112 26 104 Z" fill="${accent}"/>`);
  else p.push(`<rect x="37" y="72" width="46" height="6" rx="3" fill="${INK}" stroke="none" opacity="0.5"/>`);
  // neck
  p.push(`<rect x="52" y="0" width="16" height="16" rx="5" fill="${skin}"/>`);
  // arms: a shirt sleeve, then the forearm, then a mitten hand with a thumb
  const arm = (side: -1 | 1, up: boolean) => {
    const sx = 60 + side * 28, sy = 22;
    const ex = 60 + side * (up ? 44 : 36), ey = up ? 2 : 52;
    const hx = 60 + side * (up ? 46 : 38), hy = up ? -8 : 66;
    return `<path d="M${sx} ${sy} L${ex} ${ey}" stroke="${INK}" stroke-width="20" stroke-linecap="round"/>` + // ink under the sleeve
      `<path d="M${sx} ${sy} L${ex} ${ey}" stroke="${shirt}" stroke-width="14" stroke-linecap="round"/>` +
      `<path d="M${(sx + ex) / 2} ${(sy + ey) / 2} L${ex} ${ey}" stroke="${sleeve}" stroke-width="12" stroke-linecap="round"/>` +
      `<circle cx="${hx}" cy="${hy}" r="8" fill="${skin}"/>` +
      `<circle cx="${hx - side * 6}" cy="${hy - (up ? -3 : 3)}" r="3.5" fill="${skin}"/>`;
  };
  p.push(arm(-1, false), arm(1, wave));
  p.push('</g>');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -14 120 164" width="120" height="164">${p.join('')}</svg>`;
}

export function faceSvg(seed: number, opts: FaceOpts): string {
  const { r, skin, hair, darkSkin, iris, shirt, accent, bg } = palette(seed, opts);
  void darkSkin;
  const style = hairStyle(r, opts.gender);
  const faceW = r.int(40, 48);
  const faceH = r.int(52, 60);
  const eyeY = r.int(108, 114);
  const eyeGap = r.int(18, 23);
  const browTilt = r.int(-4, 4);
  const smile = r.int(-2, 10);
  const mouthW = r.int(12, 20);
  const noseW = r.int(5, 10);
  const lip = r.pick(LIP);
  const beard = opts.gender === 'm' && r.next() < 0.4;
  const glasses = r.next() < 0.2;
  const earrings = opts.gender === 'f' ? r.next() < 0.55 : r.next() < 0.08;
  const freckles = r.next() < 0.15;

  const parts: string[] = [];
  parts.push(`<rect width="200" height="240" rx="18" fill="${bg}"/>`);
  parts.push(`<g stroke="${INK}" stroke-width="3.2" stroke-linejoin="round">`); // everything filled gets an ink line
  parts.push(hairBack(style, hair));
  // neck + shoulders
  parts.push(`<path d="M86 150 L86 182 Q100 190 114 182 L114 150 Z" fill="${skin}"/>`);
  parts.push(`<path d="M30 240 Q34 192 86 180 Q100 192 114 180 Q166 192 170 240 Z" fill="${shirt}"/>`);
  parts.push(`<path d="M128 186 Q160 196 166 240 L132 240 Q134 212 128 186 Z" fill="${shadeOf(shirt)}" stroke="none"/>`); // the shirt's shadow side
  parts.push(`<path d="M92 162 Q100 176 108 162 L114 172 Q100 184 86 172 Z" fill="${shadeOf(skin, 0.3)}" stroke="none"/>`); // the chin's shadow on the neck
  // ears
  parts.push(`<ellipse cx="${100 - faceW}" cy="114" rx="8" ry="12" fill="${skin}"/>`);
  parts.push(`<ellipse cx="${100 + faceW}" cy="114" rx="8" ry="12" fill="${skin}"/>`);
  if (earrings) {
    const ec = r.pick(['#f2c14e', '#d9d9d9', '#e07a5f']);
    parts.push(`<circle cx="${100 - faceW}" cy="130" r="4" fill="${ec}"/><circle cx="${100 + faceW}" cy="130" r="4" fill="${ec}"/>`);
  }
  // head
  parts.push(`<ellipse cx="100" cy="108" rx="${faceW}" ry="${faceH}" fill="${skin}"/>`);
  // one hard shadow down the far side of the face, then a few hatch strokes in it
  parts.push(`<clipPath id="head${seed}"><ellipse cx="100" cy="108" rx="${faceW}" ry="${faceH}"/></clipPath>`);
  parts.push(`<path d="M${100 + faceW * 0.42} ${108 - faceH} Q${100 + faceW * 0.2} 108 ${100 + faceW * 0.5} ${108 + faceH} L${100 + faceW + 2} ${108 + faceH} L${100 + faceW + 2} ${108 - faceH} Z" fill="${shadeOf(skin)}" stroke="none" clip-path="url(#head${seed})"/>`);
  parts.push(`<g stroke="none">${hatch(100 + faceW * 0.55, 128, 3, 9)}</g>`);
  if (beard) {
    parts.push(`<path d="M${100 - faceW + 4} 118 Q100 ${108 + faceH + 14} ${100 + faceW - 4} 118 Q${100 + faceW - 8} 150 100 ${108 + faceH + 2} Q${100 - faceW + 8} 150 ${100 - faceW + 4} 118 Z" fill="${hair}" opacity="0.9"/>`);
  }
  // eyes
  for (const s of [-1, 1]) {
    const x = 100 + s * eyeGap;
    parts.push(`<ellipse cx="${x}" cy="${eyeY}" rx="8" ry="5.5" fill="#fff" stroke-width="2.2"/>`);
    parts.push(`<circle cx="${x}" cy="${eyeY}" r="4" fill="${iris}" stroke="none"/>`);
    parts.push(`<circle cx="${x + 1.5}" cy="${eyeY - 1.5}" r="1.3" fill="#fff" stroke="none"/>`);
    parts.push(`<path d="M${x - 10} ${eyeY - 12 - s * browTilt * 0.5} Q${x} ${eyeY - 16} ${x + 10} ${eyeY - 12 + s * browTilt * 0.5}" stroke="${hair}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`);
  }
  if (glasses) {
    parts.push(`<g stroke="#2b2b2b" stroke-width="2.5" fill="#ffffff18"><circle cx="${100 - eyeGap}" cy="${eyeY}" r="11"/><circle cx="${100 + eyeGap}" cy="${eyeY}" r="11"/><path d="M${100 - eyeGap + 11} ${eyeY} L${100 + eyeGap - 11} ${eyeY}"/></g>`);
  }
  // nose, mouth, cheeks
  parts.push(`<path d="M100 ${eyeY + 6} Q${100 + noseW * 0.4} ${eyeY + 20} ${100 + noseW} ${eyeY + 24} Q100 ${eyeY + 27} ${100 - noseW} ${eyeY + 24}" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.75"/>`);
  const my = eyeY + 38;
  parts.push(`<path d="M${100 - mouthW} ${my} Q100 ${my + smile} ${100 + mouthW} ${my}" stroke="${lip}" stroke-width="4" fill="none" stroke-linecap="round"/>`);
  parts.push(`<g stroke="none"><circle cx="${100 - eyeGap - 6}" cy="${eyeY + 22}" r="7" fill="#e0707040"/><circle cx="${100 + eyeGap + 6}" cy="${eyeY + 22}" r="7" fill="#e0707040"/></g>`);
  if (freckles) {
    for (let i = 0; i < 8; i++) parts.push(`<circle cx="${84 + r.int(0, 32)}" cy="${eyeY + 12 + r.int(0, 8)}" r="1.1" fill="#7a4a2a66" stroke="none"/>`);
  }
  parts.push(hairFront(style, hair, accent));
  parts.push('</g>');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240">${parts.join('')}</svg>`;
}
