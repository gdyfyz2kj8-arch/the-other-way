/**
 * Player-facing type: near-black ink on light cream plates.
 * Night scenes may stay dark behind the plate. The words do not.
 */
export const INK = '#1d1712';
export const INK_MUTED = '#5a5546';
export const PLATE = '#fbf6ea'; // DS.paperRaised.day
export const PLATE_DEEP = '#f4ecda'; // DS.paper.day
export const PLATE_INK = 0x1d1712;
export const PLATE_FILL = 0xfbf6ea;

/** Relative luminance, WCAG 2.x. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const ch = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Contrast ratio. 4.5 is WCAG AA for normal text. */
export function contrast(a: string, b: string): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Black ink when it passes on this fill; otherwise the light cream that does. */
export function inkFor(fill: string): string {
  if (contrast(INK, fill) >= 4.5) return INK;
  if (contrast('#fff8ec', fill) >= 4.5) return '#fff8ec';
  return contrast(INK, fill) >= contrast('#fff8ec', fill) ? INK : '#fff8ec';
}

export function hexOf(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

/** The pairs the game actually prints. The test refuses any that miss AA. */
export const TEXT_PLATES: { ink: string; plate: string; note: string }[] = [
  { ink: INK, plate: PLATE, note: 'body on the raised paper' },
  { ink: INK, plate: PLATE_DEEP, note: 'body on the day paper' },
  { ink: INK_MUTED, plate: PLATE, note: 'secondary line on the raised paper' },
  { ink: inkFor('#b8322d'), plate: '#b8322d', note: 'label on a vermilion button' },
  { ink: inkFor('#1f6f78'), plate: '#1f6f78', note: 'label on a teal button' },
  { ink: inkFor('#7b5f6e'), plate: '#7b5f6e', note: 'label on a plum button' },
  { ink: inkFor('#e8b14a'), plate: '#e8b14a', note: 'label on the gold help button' },
  { ink: inkFor('#6a2506'), plate: '#6a2506', note: 'label on a rust button' },
];
