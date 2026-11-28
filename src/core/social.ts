import type { Trait, Value } from './characters';

/**
 * The turn-based social scene. Pure rules, no Phaser: a move plus a dice roll
 * (0..1) in, an outcome and meter changes out. Each round gives 2 action points.
 */
export type Move = 'flirt' | 'joke' | 'compliment' | 'defer' | 'share-true' | 'show-off' | 'hold-hands' | 'excuse' | 'inside-joke';
export type Role = 'partner' | 'mother' | 'brother' | 'elder';
export type Outcome = 'land' | 'flat' | 'offend' | 'no-ap';

export interface Actor {
  id: string;
  name: string;
  role: Role;
  pride: number; // 0–100
  traits: Trait[];
}

export interface SceneCtx {
  pdaTolerance: number; // 1..5 from the culture database
  isPublic: boolean;
  actors: Actor[];
  playerValues: Value[];
  playerTraits: Trait[];
  /** How close the couple is (0–100). Deep honesty needs closeness first. */
  closeness: number;
  /** The couple's private mixed-language phrases, collected over the year. */
  insidePhrases: string[];
  apPerRound: number;
  ap: number;
  round: number;
}

export interface Deltas {
  loveThem?: number;
  loveYou?: number;
  standing?: Record<string, number>;
  playerPride?: number;
  spirit?: number;
  suspicion?: number;
}

export interface MoveResult {
  ok: boolean;
  outcome: Outcome;
  text: string;
  deltas: Deltas;
  valueBroken?: Value;
  valueHonored?: Value;
  /** Adapting your behavior to their customs: not a betrayal of who you are. */
  adaptation?: boolean;
}

export const MOVE_LABELS: Record<Move, string> = {
  flirt: 'Flirt',
  joke: 'Joke',
  compliment: 'Compliment',
  defer: 'Defer',
  'share-true': 'Be Honest',
  'show-off': 'Show Off',
  'hold-hands': 'Hold Hands',
  excuse: 'Excuse Yourself',
  'inside-joke': 'Our Thing',
};

type CtxInput = Omit<SceneCtx, 'apPerRound' | 'ap' | 'round' | 'closeness' | 'insidePhrases'> &
  Partial<Pick<SceneCtx, 'closeness' | 'insidePhrases'>>;

export function newSceneCtx(o: CtxInput): SceneCtx {
  return { closeness: 50, insidePhrases: [], ...o, apPerRound: 2, ap: 2, round: 1 };
}

export function endRound(ctx: SceneCtx) {
  ctx.round += 1;
  ctx.ap = ctx.apPerRound;
}

const elders = (ctx: SceneCtx) => ctx.actors.filter((a) => a.role !== 'partner');
const forEach = (ids: Actor[], n: number) => Object.fromEntries(ids.map((a) => [a.id, n]));
const has = (ctx: SceneCtx, t: Trait) => ctx.playerTraits.includes(t);

export function resolveMove(ctx: SceneCtx, move: Move, targetId: string, roll: number): MoveResult {
  if (ctx.ap <= 0) return { ok: false, outcome: 'no-ap', text: 'You are out of moves this round.', deltas: {} };
  if (move === 'inside-joke' && !ctx.insidePhrases.length) {
    return { ok: false, outcome: 'no-ap', text: 'You two don\'t have a thing yet. Give it time.', deltas: {} };
  }
  const target = ctx.actors.find((a) => a.id === targetId);
  if (!target) return { ok: false, outcome: 'no-ap', text: 'Nobody is there.', deltas: {} };
  ctx.ap -= 1;

  const isPartner = target.role === 'partner';
  const warm = (n: number): Deltas => (isPartner ? { loveThem: n } : { standing: { [target.id]: n } });
  const res = (outcome: Outcome, text: string, deltas: Deltas, extra: Partial<MoveResult> = {}): MoveResult => ({
    ok: true, outcome, text, deltas, ...extra,
  });

  switch (move) {
    case 'flirt': {
      const watched = ctx.pdaTolerance <= 2 && elders(ctx).length > 0;
      const bonus = has(ctx, 'Charming') || has(ctx, 'Romantic') ? 0.15 : 0;
      if (!isPartner) return res('offend', `${target.name} stares. Flirting with the family is… a choice.`, { standing: { [target.id]: -12 }, loveThem: -6 });
      if (roll + bonus > 0.45) {
        return res('land', watched ? `${target.name} hides a smile behind a coffee cup. The elders pretend not to notice.` : `${target.name} laughs and leans in.`,
          { loveThem: 6, ...(watched ? { standing: forEach(elders(ctx), -3) } : {}) });
      }
      return res('flat', `${target.name} glances at the elders and changes the subject.`, { playerPride: 3 });
    }
    case 'joke': {
      const bonus = has(ctx, 'Witty') ? 0.15 : 0;
      if (roll < 0.12) return res('offend', `The joke lands on a sore spot. ${target.name} goes very quiet.`, warm(-6));
      if (roll + bonus > 0.35 + target.pride / 250) return res('land', `${target.name} laughs out loud. Even the elder's mouth twitches.`, warm(5));
      return res('flat', `Silence. Someone pours more coffee to fill it.`, { playerPride: 2 });
    }
    case 'compliment': {
      if (roll > 0.3) return res('land', `${target.name} waves it off, but clearly enjoyed it.`, warm(target.pride > 60 ? 6 : 4));
      return res('flat', `${target.name} nods politely. It sounded rehearsed.`, {});
    }
    case 'defer':
      // Adapting a behavior to their customs is not giving up who you are.
      // (Real value betrayals happen in big conflicts: see conflict.ts.)
      return res('land', `You lower your eyes and let ${target.name} have the last word. When in Addis…`,
        { ...warm(6), playerPride: -3 }, { adaptation: true });
    case 'share-true': {
      const honest = ctx.playerValues.includes('Honesty') ? 'Honesty' : undefined;
      const pacing = (ctx.closeness - 50) / 200; // too deep, too early backfires
      if (roll + 0.2 * (100 - target.pride) / 100 + pacing > 0.5) {
        return res('land', `You say something true and a little scary. ${target.name} really looks at you for the first time.`,
          { ...warm(8), ...(honest ? { spirit: 3 } : {}) }, honest ? { valueHonored: honest } : {});
      }
      if (ctx.closeness < 25) {
        return res('offend', `Too much, too soon. ${target.name} laughs nervously and asks for the salt.`, { ...warm(-3), playerPride: 4, spirit: -3 });
      }
      return res('flat', `${target.name} doesn't know what to do with that. You feel exposed.`, { playerPride: 4, spirit: -3 });
    }
    case 'show-off': {
      const impressed = target.traits.includes('Flashy');
      return res(impressed ? 'land' : 'flat',
        impressed ? `${target.name} is genuinely impressed. Uh oh.` : `You mention your truck. Twice. ${target.name} is unmoved.`,
        { playerPride: 5, ...(impressed ? warm(3) : { standing: forEach(elders(ctx), -3) }) });
    }
    case 'hold-hands': {
      if (!isPartner) return res('offend', `${target.name} pulls their hand back, alarmed.`, { standing: { [target.id]: -15 } });
      if (ctx.isPublic && ctx.pdaTolerance <= 2) {
        return res('offend', `${target.name} snatches their hand away. "Not here!" Every relative saw.`,
          { loveThem: -2, standing: forEach(elders(ctx), -10) });
      }
      return res('land', `${target.name}'s fingers squeeze yours under the table.`, { loveThem: 5, loveYou: 3 });
    }
    case 'inside-joke': {
      if (!isPartner) return res('flat', `${target.name} doesn't get it. It's not their joke.`, {});
      const phrase = ctx.insidePhrases[Math.floor(roll * ctx.insidePhrases.length)];
      return res('land', `You say "${phrase}". ${target.name} cracks up; nobody else at the table understands. Perfect.`, { loveThem: 10, loveYou: 4 });
    }
    case 'excuse':
      return res('land', 'You step out "to find the bathroom" and breathe for a minute.', { spirit: 5, standing: forEach(elders(ctx), -2) });
  }
}
