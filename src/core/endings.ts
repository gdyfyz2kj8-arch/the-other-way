import { BALANCE } from './balance';
import { pack } from '../data/packs';
import type { GameState } from './state';

export type Ending = 'true-love' | 'good-on-paper' | 'technically-married' | 'lost-myself' | 'wise-as-sheba' | 'flight-home';

export const ENDINGS: Record<Ending, { title: string; tone: string }> = {
  'true-love': { title: 'True Love', tone: 'a warm, teary reunion' },
  'good-on-paper': { title: 'Good on Paper', tone: 'a bittersweet sitcom finale; the audience says "aww" and checks its phone' },
  'technically-married': { title: 'Technically Married', tone: 'dark comedy; the studio audience gasps' },
  'lost-myself': { title: 'Lost Myself', tone: 'a quiet Shakespearean tragedy' },
  'wise-as-sheba': { title: 'Wise as Sheba', tone: 'triumphant' },
  'flight-home': { title: 'The Flight Home', tone: 'a sad plane-window montage' },
};

/** Which ending this run earned. Called at week 52, or earlier if spirit hits zero or a schemer is exposed. */
/** An ending's title in this country (the hidden wise ending is named for a local figure). */
export function endingTitle(e: Ending, country: string): string {
  return e === 'wise-as-sheba' ? pack(country).wise.title : ENDINGS[e].title;
}

export function computeEnding(st: GameState): Ending {
  if (st.meters.spirit <= 0 || st.flags.gaveUp) return 'flight-home';
  if (st.flags.exposed && st.partner.motive !== 'sincere') return 'wise-as-sheba';
  if (st.partner.motive !== 'sincere' && Number(st.flags.drained ?? 0) >= 10000) return 'technically-married';
  const family = Object.values(st.standing);
  const familyOk = family.length === 0 || family.reduce((a, b) => a + b, 0) / family.length >= BALANCE.trueLoveFamily;
  if (st.meters.spirit < 35) return 'lost-myself';
  if (st.partner.motive === 'sincere' && st.meters.loveYou >= BALANCE.trueLoveLove && st.meters.loveThem >= BALANCE.trueLoveLove && familyOk) return 'true-love';
  if (st.partner.motive !== 'sincere') return 'technically-married';
  return 'good-on-paper'; // a sincere marriage that survived, but never quite caught fire
}
