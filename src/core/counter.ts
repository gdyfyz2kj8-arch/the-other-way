import type { Rng } from './rng';
import type { Deltas, Move, Outcome, SceneCtx } from './social';
import type { VoiceSlot } from './voice/id';
import { pad2 } from './voice/id';

/**
 * After every player action, someone at the table answers. Some counters are
 * challenges: the family hands you a moment, and your NEXT move is the reply.
 */
export interface Challenge {
  id: string;
  text: string; // shown above the move buttons
  expects: Move[]; // replies that honor the moment
  bonus: Deltas;
  penalty: Deltas;
  goodText: string;
  badText: string;
  /** Index of a pride sting in that speaker's pool (`01`…). */
  voiceKey?: string;
}

export interface CounterResult {
  actorId: string;
  text: string; // "{name} …"
  deltas: Deltas;
  challenge?: Challenge;
  /** The authored line this beat voices. `@scene` is resolved by the scene. */
  line?: VoiceSlot;
}

/** Scene-specific counters: who can say what in this setting. */
export interface CounterPool {
  challenges?: (Challenge & { by: string })[];
  ambient?: { by: string; text: string; deltas: Deltas }[];
  /** Include the family-dinner pool (default true). */
  family?: boolean;
}

export interface LastAction {
  move: Move;
  target: string;
  outcome: Outcome;
}

const name = (ctx: SceneCtx, id: string) => ctx.actors.find((a) => a.id === id)?.name ?? id;
const present = (ctx: SceneCtx, id: string) => ctx.actors.some((a) => a.id === id);

/** A country's family-table moments: being fed by hand, the elder's story, the money question. */
export interface FamilyPool { feed: Challenge; story: Challenge; moneyQ: Challenge; translate: string }

export function counterMove(ctx: SceneCtx, last: LastAction, rng: Rng, scene: CounterPool = {}, fam?: FamilyPool): CounterResult {
  const { move, target, outcome } = last;

  // Someone defends a relative you offended.
  if (outcome === 'offend' && target !== 'partner') {
    const defender = target === 'brother' ? (present(ctx, 'mother') ? 'mother' : 'partner') : present(ctx, 'brother') ? 'brother' : 'partner';
    return { actorId: defender, text: `${name(ctx, defender)} sets down the cup. "In this house, we don't say things like that."`, deltas: { standing: { [defender]: -4 } } };
  }
  // The partner reacts to their own moments.
  if (target === 'partner') {
    if (move === 'hold-hands' && outcome === 'offend') {
      return { actorId: 'partner', text: `${name(ctx, 'partner')} won't look at you for the rest of the course.`, deltas: { loveThem: -3 } };
    }
    if (outcome === 'land' && (move === 'flirt' || move === 'inside-joke')) {
      return { actorId: 'partner', text: `${name(ctx, 'partner')} bumps your foot under the table. "Later," they whisper.`, deltas: { loveYou: 2 } };
    }
  }
  // Warmth with the mother can turn into being fed by hand (gursha, in Ethiopia).
  if (fam && target === 'mother' && outcome === 'land' && present(ctx, 'mother') && rng.next() < 0.5) {
    return { actorId: 'mother', text: `${name(ctx, 'mother')} smiles and reaches for the food.`, deltas: {}, challenge: fam.feed };
  }
  // Too much talk about home: the elder pushes back.
  if (move === 'share-yours' && present(ctx, 'elder') && rng.next() < 0.5) {
    return { actorId: 'elder', text: `${name(ctx, 'elder')} asks, mildly, whether America has any old stories of its own.`, deltas: { standing: { elder: -2 } } };
  }

  const ambientCount = new Map<string, number>();
  const ambient = scene.ambient ?? [];
  const local: (() => CounterResult | null)[] = [
    ...(scene.challenges ?? []).map((ch) => () => (present(ctx, ch.by) ? { actorId: ch.by, text: `${name(ctx, ch.by)} turns to you.`, deltas: {}, challenge: ch, line: { slot: '@scene', speaker: ch.by, key: ch.id } } : null)),
    ...ambient.map((a) => {
      const n = (ambientCount.get(a.by) ?? 0) + 1;
      ambientCount.set(a.by, n);
      const key = `a${pad2(n)}`;
      return () => (present(ctx, a.by) ? { actorId: a.by, text: `${name(ctx, a.by)} ${a.text}`, deltas: a.deltas, line: { slot: '@scene', speaker: a.by, key } } : null);
    }),
  ];
  const family: (() => CounterResult | null)[] = scene.family === false || !fam ? [] : [
    () => (present(ctx, 'brother') ? { actorId: 'brother', text: `${name(ctx, 'brother')} leans back.`, deltas: {}, challenge: fam.moneyQ, line: { slot: 'family', speaker: 'brother', key: fam.moneyQ.id } } : null),
    () => (present(ctx, 'elder') ? { actorId: 'elder', text: `${name(ctx, 'elder')} clears his throat.`, deltas: {}, challenge: fam.story, line: { slot: 'family', speaker: 'elder', key: fam.story.id } } : null),
    () => (present(ctx, 'mother') ? { actorId: 'mother', text: `${name(ctx, 'mother')} puts another helping on your plate. Refusing is not an option.`, deltas: { spirit: -1 } } : null),
    () => (present(ctx, 'mother') ? { actorId: 'mother', text: `${name(ctx, 'mother')} ${fam.translate}`, deltas: { suspicion: 1 }, line: { slot: 'family', speaker: 'partner', key: 'translate' } } : null),
    () => ({ actorId: 'partner', text: `${name(ctx, 'partner')} refills your coffee without being asked.`, deltas: { loveYou: 1 } }),
  ];
  // Scene-specific beats come first more often than not.
  const order = local.length && rng.next() < 0.7 ? [...rng.shuffle(local), ...rng.shuffle(family)] : rng.shuffle([...local, ...family]);
  for (const pick of order) {
    const c = pick();
    if (c) return c;
  }
  return { actorId: 'partner', text: `${name(ctx, 'partner')} smiles at you across the table.`, deltas: {} };
}

/** Your next move answers the challenge. */
export function resolveChallenge(ch: Challenge, reply: Move): { honored: boolean; text: string; deltas: Deltas } {
  const honored = ch.expects.includes(reply);
  return { honored, text: honored ? ch.goodText : ch.badText, deltas: honored ? ch.bonus : ch.penalty };
}
