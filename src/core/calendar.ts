import { makeRng } from './rng';
import type { GameState } from './state';
import type { SceneId } from '../data/scenes';
import { packOf } from '../data/packs';
import { holidayThisWeek } from '../data/pack';
import { gap } from './wvs';

export type FightTopic = string;

/** What this run's next big fight is about, from the country's own topics. */
export function pickFightTopic(st: GameState): FightTopic {
  const done = Number(st.flags.fights ?? 0);
  // The widest WVS gaps between the partner's country and the US come up first (a weighted shuffle).
  const r = makeRng(st.seed * 3 + 1);
  const fights = packOf(st).fights;
  const left = Object.keys(fights);
  const order: string[] = [];
  while (left.length) {
    const pick = r.weighted(left.map((k) => [k, 0.05 + gap(st.country, fights[k].basis)] as [string, number]));
    order.push(pick);
    left.splice(left.indexOf(pick), 1);
  }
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
      const h = packOf(st).holidays.find((x) => x.id === id);
      if (!h) return { open: false, why: 'Nothing happening there.' };
      if (st.flags[`holiday:${id}`]) return { open: false, why: `You already celebrated ${h.name} this year.` };
      if (holidayThisWeek(packOf(st), st.week, st.flags)?.id !== id) return { open: false, why: `${h.name} is around week ${h.week}.` };
      return { open: true };
    }
  }
}
