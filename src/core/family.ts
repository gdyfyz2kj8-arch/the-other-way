import { makeRng, type Rng } from './rng';
import type { Challenge } from './counter';
import type { GameState } from './state';

/**
 * The family web pulls against itself. Each run, two relatives are rivals:
 * every warm moment with one is noticed, and resented, by the other.
 * Like Lear's daughters, they keep score.
 */
const PAIRS: [string, string][] = [['mother', 'brother'], ['brother', 'elder'], ['mother', 'elder']];
export const RIVAL_SHARE = 0.4;

export function rivalsFor(seed: number): [string, string] {
  return PAIRS[Math.floor(makeRng(seed * 17 + 3).next() * PAIRS.length)];
}

export function rivalOf(st: Pick<GameState, 'rivals'>, id: string): string | null {
  const [a, b] = st.rivals;
  return id === a ? b : id === b ? a : null;
}

/** When you warm up to `id` by `gain`, how much their rival cools (negative), or 0. */
export function jealousy(gain: number): number {
  return gain >= 3 ? -Math.max(1, Math.round(gain * RIVAL_SHARE)) : 0;
}

const WHY: Record<string, string> = {
  'mother:brother': 'The mother has never forgiven the brother for selling the family car. Every kindness you show him, she files away.',
  'brother:elder': 'The brother wants to run the family business; the grandfather won\'t let go of it. You are a vote either way.',
  'mother:elder': 'The mother and the grandfather have disagreed about everything since 1998. You have just become the latest thing.',
};
export const rivalryReason = (st: Pick<GameState, 'rivals'>) => WHY[st.rivals.join(':')] ?? WHY[[...st.rivals].reverse().join(':')] ?? '';

export function jealousLine(rival: string, name: string, of: string): string {
  return rival === 'mother'
    ? `(${name} noticed how warm you were with ${of}. She passes the {staple} to someone else first.)`
    : rival === 'elder'
      ? `(${name} watches you laughing with ${of} and says nothing, which is worse.)`
      : `(${name} rolls his eyes so hard at you and ${of} that the table notices.)`;
}

/**
 * A brother you've lost (standing under 35) turns saboteur: he sets you up
 * with an embarrassing custom in front of everyone.
 */
export const SABOTAGE_BELOW = 35;
export const SABOTAGE: Challenge[] = [
  {
    id: 'sabotage-eskista',
    text: 'The brother announces that you will now dance eskista, the shoulder dance, for everyone. People start clapping. There is no way out.',
    expects: ['joke', 'defer', 'ask-theirs'], bonus: { standing: { brother: 8, mother: 3 }, loveThem: 3, playerPride: -4 }, penalty: { standing: { elder: -3 }, playerPride: 4 },
    goodText: 'You commit completely. Your shoulders do something no shoulders should do. The room loses it, and the brother laughs WITH you.',
    badText: 'You refuse. The clapping peters out. The brother looks very satisfied.',
  },
  {
    id: 'sabotage-kitfo',
    text: 'The brother orders you kitfo, raw, with a lot of mitmita. "Real family eats it raw," he says, watching closely.',
    expects: ['defer', 'compliment', 'ask-theirs'], bonus: { standing: { brother: 7 }, spirit: -2 }, penalty: { standing: { brother: -2 }, playerPride: 3 },
    goodText: 'You eat it. Your eyes water. You ask for more. He respects you, against his will.',
    badText: 'You ask for it cooked. He tells the whole table, twice.',
  },
  {
    id: 'sabotage-greeting',
    text: 'The brother "helpfully" teaches you a special way to greet the grandfather. He is smiling a little too much.',
    expects: ['check'], bonus: { language: 4, standing: { elder: 3 } }, penalty: { standing: { elder: -8 }, playerPride: 4 },
    goodText: 'You ask your partner what it means first. It means "old goat." You greet the grandfather properly instead, and he saw the whole thing.',
    badText: 'You say it, beaming. The grandfather goes very still. The brother has to leave the room.',
  },
];

export function saboteurChallenge(st: Pick<GameState, 'standing'>, rng: Rng): Challenge | null {
  if ((st.standing.brother ?? 40) >= SABOTAGE_BELOW) return null;
  return rng.pick(SABOTAGE);
}
