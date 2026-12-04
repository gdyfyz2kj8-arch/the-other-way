/**
 * Player-facing words never say "wave": players read it as a game term. The survey's
 * round is named by its years (2017–2022); only the formal citation keeps its own title.
 *
 * What the game owes the World Values Survey, in words a player will read.
 * The full citation below is the one source for every player-facing
 * credit. The data file keeps its own version line for the numbers themselves.
 */
const WVS_LINES = [
  'Cultural values are drawn from the World Values Survey (2017–2022).',
  'Haerpfer, C., Inglehart, R., Moreno, A., Welzel, C., Kizilova, K., Diez-Medrano, J., Lagos, M., Norris, P., Ponarin, E. & Puranen, B. (eds.). 2022. World Values Survey: Round Seven – Country-Pooled Datafile Version 5.0. Madrid, Spain & Vienna, Austria: JD Systems Institute & WVSA Secretariat. doi:10.14281/18241.20',
  'The characters are fictional. The survey describes averages, not people.',
] as const;

export const ABOUT_WVS = {
  title: 'About the data',
  body: [
    'The values, family pressures and cultural tensions in these stories are informed by data from the World Values Survey.',
    'The World Values Survey is an international research program, run since 1981 by the World Values Survey Association, that studies what people around the world believe about family, religion, gender, work, trust and politics. It is the largest non-commercial cross-national survey of human beliefs and values.',
    'Its most recent round (2017–2022) surveyed 66 countries and territories. Each national survey uses a random probability sample, representative of the whole country, of 1,000 to 3,200 people, all answering the same standardized questionnaire, so countries can be fairly compared.',
    'In this game, WVS results decide how much a family\'s approval matters, which topics are risky to joke about, how warmly a family first greets a foreigner, which big fights come up first, and what each character values. Every character draws from their own country\'s range of answers, never a national stereotype: averages describe countries, not people.',
    'The holidays, ceremonies, food and words come from separate cultural research. The people are invented.',
  ],
  /** The three lines on the credits page, in order. */
  lines: WVS_LINES,
  citation: WVS_LINES[1],
  short: `Values and family pressures informed by the World Values Survey (2017–2022). ${WVS_LINES[1].slice(WVS_LINES[1].lastIndexOf('doi:'))}`,
};
