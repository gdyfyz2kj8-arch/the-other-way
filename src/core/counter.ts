import type { Rng } from './rng';
import type { Deltas, Move, Outcome, SceneCtx } from './social';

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
}

export interface CounterResult {
  actorId: string;
  text: string; // "{name} …"
  deltas: Deltas;
  challenge?: Challenge;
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

const GURSHA: Challenge = {
  id: 'gursha',
  text: 'She holds out a bite of injera wrapped around doro wat, straight to your mouth. Gursha.',
  expects: ['defer', 'compliment'],
  bonus: { standing: { mother: 8 }, loveThem: 3 },
  penalty: { standing: { mother: -8 } },
  goodText: 'You take it. The table erupts. You are, briefly, family.',
  badText: 'You hesitate. Her hand stays out a second too long. The table goes quiet.',
};

const SHEBA: Challenge = {
  id: 'sheba',
  text: 'The grandfather begins the story of the Queen of Sheba, slowly, watching to see if you care.',
  expects: ['ask-theirs'],
  bonus: { standing: { elder: 7 }, language: 3 },
  penalty: { standing: { elder: -3 } },
  goodText: 'You ask about Menelik. His eyes light up. The story gets longer, and better.',
  badText: 'You drift. He notices, and finishes the story for the others.',
};

const MONEY_Q: Challenge = {
  id: 'money-question',
  text: '"So," says the brother, "in America, how much does a house cost? Roughly."',
  expects: ['share-true', 'ask-theirs'],
  bonus: { suspicion: -2, standing: { brother: 4 } },
  penalty: { suspicion: 4 },
  goodText: 'You answer honestly and turn it back: what does he dream of? The tension eases.',
  badText: 'You dodge it. He smiles like he learned something anyway.',
};

const name = (ctx: SceneCtx, id: string) => ctx.actors.find((a) => a.id === id)?.name ?? id;
const present = (ctx: SceneCtx, id: string) => ctx.actors.some((a) => a.id === id);

export function counterMove(ctx: SceneCtx, last: LastAction, rng: Rng, scene: CounterPool = {}): CounterResult {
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
  // Warmth with the mother can turn into gursha.
  if (target === 'mother' && outcome === 'land' && present(ctx, 'mother') && rng.next() < 0.5) {
    return { actorId: 'mother', text: `${name(ctx, 'mother')} smiles and reaches for the injera.`, deltas: {}, challenge: GURSHA };
  }
  // Too much talk about home: the elder pushes back.
  if (move === 'share-yours' && present(ctx, 'elder') && rng.next() < 0.5) {
    return { actorId: 'elder', text: `${name(ctx, 'elder')} asks, mildly, whether America has any old stories of its own.`, deltas: { standing: { elder: -2 } } };
  }

  const local: (() => CounterResult | null)[] = [
    ...(scene.challenges ?? []).map((ch) => () => (present(ctx, ch.by) ? { actorId: ch.by, text: `${name(ctx, ch.by)} turns to you.`, deltas: {}, challenge: ch } : null)),
    ...(scene.ambient ?? []).map((a) => () => (present(ctx, a.by) ? { actorId: a.by, text: `${name(ctx, a.by)} ${a.text}`, deltas: a.deltas } : null)),
  ];
  const family: (() => CounterResult | null)[] = scene.family === false ? [] : [
    () => (present(ctx, 'brother') ? { actorId: 'brother', text: `${name(ctx, 'brother')} leans back.`, deltas: {}, challenge: MONEY_Q } : null),
    () => (present(ctx, 'elder') ? { actorId: 'elder', text: `${name(ctx, 'elder')} clears his throat.`, deltas: {}, challenge: SHEBA } : null),
    () => (present(ctx, 'mother') ? { actorId: 'mother', text: `${name(ctx, 'mother')} puts another helping on your plate. Refusing is not an option.`, deltas: { spirit: -1 } } : null),
    () => (present(ctx, 'mother') ? { actorId: 'mother', text: `${name(ctx, 'mother')} says something long and warm in Amharic. Your partner translates: "She says welcome." It was much longer than "welcome."`, deltas: { suspicion: 1 } } : null),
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
