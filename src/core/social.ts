import type { Trait, Value } from './characters';
import { BALANCE } from './balance';

/**
 * The turn-based social scene. Pure rules, no Phaser: a move plus a dice roll
 * (0..1) in, an outcome and meter changes out. A scene has 6–10 actions.
 */
export type Move =
  | 'flirt' | 'joke' | 'compliment' | 'defer' | 'share-true' | 'show-off' | 'hold-hands' | 'excuse'
  | 'inside-joke' | 'ask-theirs' | 'share-yours' | 'check' | 'speak';
export type Role = 'partner' | 'mother' | 'brother' | 'elder' | 'vendor' | 'stranger' | 'advocate';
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
  /** Topics that offend here (from the culture database). */
  taboos: string[];
  /** Earned etiquette that warns you off taboo topics. */
  knowsTaboos: boolean;
  /** Times you've talked about home minus times you've asked about theirs. */
  lecturing: number;
  /** How often each move has been used on each person this scene ("flirt:partner" → 2). */
  used: Record<string, number>;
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
  language?: number; // cultural competence experience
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
  /** A perception check: show the player what really happened last time. */
  reveal?: boolean;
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
  'ask-theirs': 'Ask About Theirs',
  'share-yours': 'Talk About Home',
  check: 'What Did You Mean?',
  speak: 'Try the Language', // each country pack relabels it: "Try Amharic", "Try Spanish"…
};

/** Topics a joke or honest moment can touch, for taboo checks. */
export const TOPICS = ['family', 'food', 'religion', 'politics', 'money', 'age', 'marriage', 'home'] as const;
export type Topic = (typeof TOPICS)[number];

type Optional = 'closeness' | 'insidePhrases' | 'taboos' | 'knowsTaboos' | 'lecturing' | 'used';
type CtxInput = Omit<SceneCtx, 'apPerRound' | 'ap' | 'round' | Optional> & Partial<Pick<SceneCtx, Optional>> & {
  /** Player actions in this scene: 6 (everyday) to 10 (high stakes). */
  actions?: number;
};

export function newSceneCtx({ actions = 6, ...o }: CtxInput): SceneCtx {
  return { closeness: 50, insidePhrases: [], taboos: [], knowsTaboos: false, lecturing: 0, used: {}, ...o, apPerRound: actions, ap: actions, round: 1 };
}

export function endRound(ctx: SceneCtx) {
  ctx.round += 1;
  ctx.ap = ctx.apPerRound;
}

const elders = (ctx: SceneCtx) => ctx.actors.filter((a) => a.role !== 'partner');
const forEach = (ids: Actor[], n: number) => Object.fromEntries(ids.map((a) => [a.id, n]));
const has = (ctx: SceneCtx, t: Trait) => ctx.playerTraits.includes(t);

const NO_FATIGUE: Move[] = ['check'];
const TIRED: Partial<Record<Move, string>> = {
  defer: 'You defer again. {n} has started to wonder if you have any opinions at all.',
  'ask-theirs': 'Another question. {n} answers, but you can tell they would like a turn to ask you something.',
  'inside-joke': 'You say it again. The magic is in not saying it every five minutes.',
  flirt: 'The same line, again. {n} gives you a look that means "I heard you the first time."',
  compliment: 'A third compliment. Now it sounds like you want something.',
  excuse: 'You step out again. People are starting to time your bathroom trips.',
};

/** Shrink the good parts of a result (repeats pay less; the costs stay). */
function shrink(d: Deltas, share: number): Deltas {
  const k = (v?: number) => (v && v > 0 ? Math.round(v * share) : v);
  const standing = d.standing && Object.fromEntries(Object.entries(d.standing).map(([id, v]) => [id, k(v)!]));
  return { ...d, loveThem: k(d.loveThem), loveYou: k(d.loveYou), spirit: k(d.spirit), ...(standing ? { standing } : {}) };
}

/**
 * Resolve a move. Repeating the same move on the same person in one scene pays
 * less the second time and falls flat the third: people notice a routine.
 */
export interface WordTry { fits: boolean; land: string; blunder: string; rude?: boolean }

export function resolveMove(ctx: SceneCtx, move: Move, targetId: string, roll: number, opts: { topic?: Topic; word?: WordTry | null } = {}): MoveResult {
  const r = resolveFresh(ctx, move, targetId, roll, opts);
  if (!r.ok || NO_FATIGUE.includes(move)) return r;
  const key = `${move}:${targetId}`;
  const n = (ctx.used[key] = (ctx.used[key] ?? 0) + 1);
  if (n < 2 || r.outcome !== 'land') return r;
  if (n < BALANCE.repeatFlatAt) return { ...r, deltas: shrink(r.deltas, BALANCE.repeatShare) };
  const name = ctx.actors.find((a) => a.id === targetId)?.name ?? 'Everyone';
  const text = (TIRED[move] ?? 'You have done that already. {n} noticed.').replace('{n}', name);
  return { ...r, outcome: 'flat', text, deltas: { ...shrink(r.deltas, 0), playerPride: 2 }, valueHonored: undefined };
}

function resolveFresh(ctx: SceneCtx, move: Move, targetId: string, roll: number, opts: { topic?: Topic; word?: WordTry | null } = {}): MoveResult {
  if (move === 'speak' && !opts.word) {
    return { ok: false, outcome: 'no-ap', text: 'You don\'t know any of the language yet. Ask about theirs, and listen.', deltas: {} };
  }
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
      if (opts.topic && ctx.taboos.includes(opts.topic) && !ctx.knowsTaboos) {
        return res('offend', `A joke about ${opts.topic}. Here. At this table. Forks pause in mid-air.`, warm(-8));
      }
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
      if (roll < BALANCE.deferMiss) return res('flat', `You defer to ${target.name}, who was too busy talking to notice.`, { playerPride: -1 }, { adaptation: true });
      return res('land', `You lower your eyes and let ${target.name} have the last word. When in Rome… well, not Rome.`,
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
    case 'ask-theirs':
      if (roll < BALANCE.askMiss) {
        ctx.lecturing = Math.max(0, ctx.lecturing - 1);
        return res('flat', `You ask ${target.name} about it at exactly the wrong moment. "Later," they say, kindly.`, { language: 1 });
      }
      ctx.lecturing = Math.max(0, ctx.lecturing - 1);
      return res('land', `You ask ${target.name} to explain, and actually listen. They light up.`, { ...warm(5), language: 2 });
    case 'share-yours': {
      ctx.lecturing += 1;
      if (ctx.lecturing >= 3) {
        return res('offend', `Another story about how things work back home. ${target.name}'s smile has gone stiff.`, { standing: forEach(elders(ctx), -4), playerPride: 3 });
      }
      return res('land', `You describe Thanksgiving. ${target.name} finds the giant bird hilarious.`, warm(3));
    }
    case 'check':
      return res('land', `"Can I ask what you meant by that?" A short pause, then a real answer.`, { language: 3 }, { reveal: true });
    case 'speak': {
      const w = opts.word!;
      if (w.fits) return res('land', w.land, { ...warm(7), language: 3 });
      if (w.rude) return res('offend', w.blunder, { ...warm(-6), language: 2, playerPride: 3 });
      return res('flat', w.blunder, { language: 2, playerPride: 2 });
    }
    case 'excuse':
      return res('land', 'You step out "to find the bathroom" and breathe for a minute.', { spirit: 5, standing: forEach(elders(ctx), -2) });
  }
}
