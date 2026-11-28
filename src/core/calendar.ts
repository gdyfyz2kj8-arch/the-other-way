import { makeRng } from './rng';
import type { GameState } from './state';
import type { Value } from './characters';
import type { SceneId } from '../data/ethiopia/scenes';
import { HOLIDAYS, holidayThisWeek } from '../data/ethiopia/seasons';

/** What a big fight is about. Each topic touches values, so giving in can cost you. */
export const FIGHT_TOPICS = {
  money: {
    title: 'The money for the shop',
    setup: (partner: string) => `${partner}'s brother needs money to open a shop. ${partner} already said yes. With your money.`,
    value: ['Independence', 'Generosity', 'Family'] as Value[],
  },
  home: {
    title: 'Where we will live',
    setup: (partner: string) => `${partner} wants to live with the family after the wedding, "for a few years." You assumed you would get your own place.`,
    value: ['Independence', 'Freedom', 'Family'] as Value[],
  },
  church: {
    title: 'The baptism',
    setup: (partner: string) => `${partner} expects you to be baptized Orthodox before the wedding. You were not expecting that.`,
    value: ['Faith', 'Tradition', 'Honesty'] as Value[],
  },
} as const;
export type FightTopic = keyof typeof FIGHT_TOPICS;

export function pickFightTopic(st: GameState): FightTopic {
  const done = Number(st.flags.fights ?? 0);
  const order = makeRng(st.seed * 3 + 1).shuffle(Object.keys(FIGHT_TOPICS) as FightTopic[]);
  return order[done % order.length];
}

/** Which scenes can be visited this week, and why not if closed. */
export function availability(st: GameState, id: SceneId): { open: boolean; why?: string } {
  switch (id) {
    case 'dinner':
    case 'coffee':
    case 'market':
      return { open: true };
    case 'shimagle':
      if (st.flags.approved) return { open: false, why: 'The elders have already agreed the match.' };
      if (st.week < 4) return { open: false, why: `The elders meet in week 4. Get to know the family first.` };
      return { open: true };
    case 'fight': {
      if (!st.flags.approved) return { open: false, why: 'Things are still polite. Give it time.' };
      const next = 6 + 4 * Number(st.flags.fights ?? 0);
      if (st.week < next) return { open: false, why: `Nothing to fight about yet. (Week ${next}.)` };
      return { open: true };
    }
    case 'wedding':
      if (st.flags.married) return { open: false, why: 'You are already married. Congratulations, again.' };
      if (!st.flags.approved) return { open: false, why: 'No wedding without the elders\' approval.' };
      if (!st.flags.fights) return { open: false, why: 'You haven\'t had your first real fight yet. Every couple needs one before the wedding.' };
      if (st.week < 12) return { open: false, why: 'The wedding is planned for week 12. Everyone needs time to make the dresses.' };
      return { open: true };
    case 'confrontation':
      if (!st.flags.married) return { open: false, why: 'Nothing to confront yet.' };
      if (st.flags.confronted) return { open: false, why: 'You already had it out. What\'s done is done.' };
      if (st.meters.suspicion < 40) return { open: false, why: 'You have a feeling, but no proof. (Suspicion 40+.)' };
      return { open: true };
    default: {
      const h = HOLIDAYS.find((x) => x.id === id)!;
      if (st.flags[`holiday:${id}`]) return { open: false, why: `You already celebrated ${h.name} this year.` };
      if (holidayThisWeek(st.week)?.id !== id) return { open: false, why: `${h.name} is around week ${h.week}.` };
      return { open: true };
    }
  }
}
