import type { GameState } from './state';

export type Ending = 'true-love' | 'technically-married' | 'lost-myself' | 'wise-as-sheba' | 'flight-home';

export const ENDINGS: Record<Ending, { title: string; tone: string }> = {
  'true-love': { title: 'True Love', tone: 'a warm, teary reunion' },
  'technically-married': { title: 'Technically Married', tone: 'dark comedy; the studio audience gasps' },
  'lost-myself': { title: 'Lost Myself', tone: 'a quiet Shakespearean tragedy' },
  'wise-as-sheba': { title: 'Wise as Sheba', tone: 'triumphant' },
  'flight-home': { title: 'The Flight Home', tone: 'a sad plane-window montage' },
};

/** Which ending this run earned. Called at week 52, or earlier if spirit hits zero or a schemer is exposed. */
export function computeEnding(st: GameState): Ending {
  if (st.meters.spirit <= 0 || st.flags.gaveUp) return 'flight-home';
  if (st.flags.exposed && st.partner.motive !== 'sincere') return 'wise-as-sheba';
  if (st.partner.motive !== 'sincere' && Number(st.flags.drained ?? 0) >= 10000) return 'technically-married';
  const family = Object.values(st.standing);
  const familyOk = family.length === 0 || family.reduce((a, b) => a + b, 0) / family.length >= 45;
  if (st.meters.spirit < 35) return 'lost-myself';
  if (st.partner.motive === 'sincere' && st.meters.loveYou >= 60 && st.meters.loveThem >= 60 && familyOk) return 'true-love';
  if (st.partner.motive !== 'sincere') return 'technically-married';
  return 'lost-myself';
}
