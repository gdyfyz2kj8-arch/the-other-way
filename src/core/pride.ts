import type { Rng } from './rng';
import type { Challenge } from './counter';
import type { Deltas, Move } from './social';
import type { GameState } from './state';

/**
 * Ego vs. vulnerability, as a mechanic. A proud person stings you; you either
 * swallow your pride or double down. When two proud people double down, they
 * stop speaking: a cold war that costs you an action in every scene they're in
 * until someone breaks first.
 */
export const SWALLOW: Move[] = ['defer', 'share-true', 'ask-theirs', 'speak'];
export const DOUBLE_DOWN: Move[] = ['show-off', 'joke', 'share-yours', 'flirt'];
export const BREAK_ICE: Move[] = ['share-true', 'defer', 'compliment'];
export const COLD_WAR_WEEKS = 3;
export const PROUD = 55;

export const STINGS: Record<string, string[]> = {
  partner: ['"You always make it about you. Always."', '"My cousin\'s husband learned {lang} in three months. Just saying."', '"You embarrassed me tonight, and you don\'t even know how."'],
  mother: ['"In my day, a guest brought something when they came to dinner."', '"You eat like a bird. Are you sick, or just American?"', '"My son could have married a doctor."'],
  brother: ['"Your {lang} sounds like a goat that went to college."', '"In America, do they teach you to sit like that?"', '"Nice shoes. Very… expensive."'],
  elder: ['"Americans. Always in a hurry to get nowhere."', '"You speak a great deal for someone who has been here a month."'],
  vendor: ['"For you, {foreigner} price. Double."'],
  stranger: ['"You are the one who married into that family? Brave."'],
  advocate: ['"I can speak for you. Can you, for once, not speak?"'],
};

/** How likely someone stings you this action: proud people, and proud you, sting more. */
export function stingChance(theirPride: number, yourPride: number): number {
  return Math.min(0.3, 0.06 + Math.max(0, theirPride + yourPride - 90) / 400);
}

/** Shared sting lines first, then this country's own, so an added local line does not renumber the shared ones. */
export function stingPool(actorId: string, local: Record<string, string[]> = {}): string[] {
  return [...(STINGS[actorId] ?? STINGS.stranger), ...(local[actorId] ?? [])];
}

export function stingChallenge(actor: { id: string; name: string }, rng: Rng, local: Record<string, string[]> = {}): Challenge {
  const lines = stingPool(actor.id, local);
  const index = Math.floor(rng.next() * lines.length);
  const line = lines[index] ?? lines[0];
  const warm: Deltas = actor.id === 'partner' ? { loveThem: 5 } : { standing: { [actor.id]: 5 } };
  return {
    id: `sting:${actor.id}`,
    voiceKey: String(index + 1).padStart(2, '0'),
    text: `${actor.name}: ${line}  Swallow your pride, or double down?`,
    expects: SWALLOW,
    bonus: { ...warm, playerPride: -4 },
    penalty: {},
    goodText: `You let it go, and answer kindly. ${actor.name} looks almost disappointed, then softens.`,
    badText: '',
  };
}

export interface StingAnswer { kind: 'swallow' | 'double-down' | 'shrug'; text: string; deltas: Deltas; coldWar: boolean }

export function answerSting(ch: Challenge, actor: { id: string; name: string; pride: number }, yourPride: number, reply: Move): StingAnswer {
  if (SWALLOW.includes(reply)) return { kind: 'swallow', text: ch.goodText, deltas: ch.bonus, coldWar: false };
  const cool: Deltas = actor.id === 'partner' ? { loveThem: -4 } : { standing: { [actor.id]: -4 } };
  if (DOUBLE_DOWN.includes(reply)) {
    const coldWar = actor.pride >= PROUD && yourPride >= PROUD;
    return {
      kind: 'double-down', coldWar,
      deltas: { ...cool, playerPride: 4 },
      text: coldWar
        ? `You fire right back. ${actor.name} fires back at that. Neither of you will be the one to stop. A cold war has begun.`
        : `You fire right back. ${actor.name} snorts, but lets it go. This time.`,
    };
  }
  return { kind: 'shrug', text: `You pretend not to have heard. ${actor.name} knows you heard.`, deltas: { playerPride: 1 }, coldWar: false };
}

export function startColdWar(st: GameState, id: string) {
  const cw = st.coldWars.find((c) => c.with === id);
  if (cw) cw.weeksLeft = COLD_WAR_WEEKS;
  else st.coldWars.push({ with: id, weeksLeft: COLD_WAR_WEEKS, since: st.week });
}

export const inColdWar = (st: Pick<GameState, 'coldWars'>, id: string) => st.coldWars.some((c) => c.with === id);

/** Breaking the silence first, with a move that costs your pride. True if it ended. */
export function tryBreakIce(st: GameState, id: string, move: Move, landed: boolean): boolean {
  if (!landed || !BREAK_ICE.includes(move) || !inColdWar(st, id)) return false;
  st.coldWars = st.coldWars.filter((c) => c.with !== id);
  return true;
}

/** A week passes: cold wars wear down on their own, slowly. Returns names that thawed. */
export function coldWarTick(st: GameState): string[] {
  const thawed: string[] = [];
  for (const c of st.coldWars) {
    c.weeksLeft -= 1;
    if (c.weeksLeft <= 0) thawed.push(c.with);
  }
  st.coldWars = st.coldWars.filter((c) => c.weeksLeft > 0);
  return thawed;
}
