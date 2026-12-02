/**
 * The look of the game: "The Other Way" design system (a painted postcard,
 * warm paper and soft gouache colour) plus soft hand-painted-animation pastels
 * for skies, grass and blossoms. The game's screens sit in the system's Dusk
 * theme (night-teal paper, cream ink) so the painted scenes glow on top.
 */
export const DS = {
  // the design system's tokens (Day | Dusk values)
  paper: { day: 0xf4ecda, dusk: 0x10303a },
  paperRaised: { day: 0xfbf6ea, dusk: 0x183c47 },
  paperSunk: { day: 0xe8dbbf, dusk: 0x0a222a },
  ink: { day: '#1d211c', dusk: '#f3ead4' },
  inkMuted: { day: '#5a5546', dusk: '#bdb595' },
  vermilion: 0xb8322d, // the love colour: primary buttons
  onVermilion: '#fff8ec',
  saffron: 0xe8b14a, // meters and highlights (fill only)
  meadow: 0x8fb878,
  forest: 0x02462a,
  tealDeep: 0x01333a,
  harmony: 0x1f6f78, // secondary buttons
  sage: 0x648978,
  clay: 0xcc745e,
  sand: 0xbcab7d,
  rust: 0x6a2506, // drama: secrets, accusations
  blossom: 0xc02a48,
  plum: 0x7b5f6e, // memories, quiet weeks, closing panels
  line: 0x3a6170,
} as const;

/** Soft painted-film pastels, used for skies, fields, flowers and clothes. */
export const PASTEL = {
  // Whimsical dreamscape
  grass: 0x8eca63, petal: 0xf1a7a1, gold: 0xffd700, mist: 0xc7d2d3, dusk: 0x4a4e69,
  // Nostalgic cities
  mint: 0xa8d8b9, cream: 0xf6e6b2, rose: 0xeab8b1, seafoam: 0x69a29d, blush: 0xe8c1c1,
  // Tranquil nature
  night: 0x1f2c56, cloud: 0xa6b9de, linen: 0xfff4e1, evening: 0x4b5b92, straw: 0xf7e4b8,
  // Ethereal night sky
  sky: 0x87ceeb, pink: 0xffb6c1, sage: 0x8fbc8f, wheat: 0xffdead,
} as const;

export const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export const FONTS = {
  ui: '"Alegreya Sans", system-ui, -apple-system, sans-serif',
  display: '"Young Serif", Georgia, serif',
  hand: '"Caveat", "Bradley Hand", cursive',
};

/** Wait for the three faces so the first text Phaser draws is already in them. */
export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load('400 20px "Alegreya Sans"'),
    document.fonts.load('700 20px "Alegreya Sans"'),
    document.fonts.load('800 20px "Alegreya Sans"'),
    document.fonts.load('400 20px "Young Serif"'),
    document.fonts.load('600 20px "Caveat"'),
  ]).catch(() => {});
}
