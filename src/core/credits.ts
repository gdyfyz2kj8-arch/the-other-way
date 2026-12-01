import { WVS_SOURCE } from './wvs';

/**
 * What the game owes the World Values Survey, in words a player will read.
 * Kept accurate: WVS shapes the values, family pressures and tensions; the
 * holidays, customs and words come from separate cultural research.
 */
export const ABOUT_WVS = {
  title: 'About the data',
  body: [
    'The values, family pressures and cultural tensions in these stories are informed by data from the World Values Survey.',
    'The World Values Survey is an international research program, run since 1981 by the World Values Survey Association, that studies what people around the world believe about family, religion, gender, work, trust and politics. It is the largest non-commercial cross-national survey of human beliefs and values.',
    'Its seventh wave (2017–2022) surveyed 66 countries and territories. Each national survey uses a random probability sample, representative of the whole country, of 1,000 to 3,200 people, all answering the same standardized questionnaire, so countries can be fairly compared.',
    'In this game, WVS results decide how much a family\'s approval matters, which topics are risky to joke about, how warmly a family first greets a foreigner, which big fights come up first, and what each character values. Every character draws from their own country\'s range of answers, never a national stereotype: averages describe countries, not people.',
    'The holidays, ceremonies, food and words come from separate cultural research. The people are invented.',
  ],
  citation: WVS_SOURCE,
  short: 'Values and family pressures informed by the World Values Survey, Wave 7 (2017–2022). doi:10.14281/18241.24',
};
