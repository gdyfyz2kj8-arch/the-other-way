import type { Rng } from './rng';
import type { Motive } from './characters';
import type { Challenge } from './counter';
import type { Deltas, Move, Outcome } from './social';

/**
 * The partner cuts into a conversation, once a scene, while you are talking
 * to someone else. A loving partner rescues you. A proud one takes the credit
 * or piles on. A scheming one "helps" in a way that helps them.
 *
 * You answer with the same wheel: the tones stay put, the cost under each move
 * stays put, and a locked move stays locked for the same reason. The hint on
 * each move says what that tone does *in this moment*. There is no perfect
 * reply. Step out is always there, and it is not the win.
 *
 * Voice id, for playback once that lands: `<country>.interrupt.partner.<key>`
 * (slot `interrupt`, speaker `partner`). Keys are names, not source-order
 * indexes, so inserting a line does not renumber them.
 */
export type CutKind = 'rescue' | 'save-face' | 'pile-on' | 'spotlight' | 'cover';

export const CUT_KINDS: CutKind[] = ['rescue', 'save-face', 'pile-on', 'spotlight', 'cover'];

export interface CutLine {
  /** Stable key. Voice id is `<country>.interrupt.partner.<key>`. */
  key: string;
  kind: CutKind;
  /** The words they actually say. Short, so a voice line can say them later. */
  say: string;
  /** The joke, in the narration. On the player, never on the culture. */
  gloss: string;
}

export type CutBand = 'grace' | 'grey' | 'ego';

/** What they are asking, in the wheel's own words. Same in every country. */
export const CUT_ASK: Record<CutKind, string> = {
  rescue: 'Show respect or Listen to let them save you. Lighten up takes the moment back.',
  'save-face': 'Show respect lets it stand. Open up if you need to explain yourself.',
  'pile-on': 'Open up and own it, or Listen and ask. Lighten up makes it bigger.',
  spotlight: 'Show respect lets them have the credit. Lighten up takes it back.',
  cover: 'Listen if something felt off. Show respect lets it pass.',
};

const COPY: Record<CutKind, Record<CutBand, string>> = {
  rescue: {
    grace: 'You let them save you, and you thank them. The room moves on. Your pride stays in the chair.',
    grey: 'You smile, or you flirt, or you step out. Sweet, messy, and not quite a thank-you.',
    ego: 'You take the moment back. Nobody asked for a second speech. The rescue was the good part.',
  },
  'save-face': {
    grace: 'You let their save stand. The family exhales. You can feel the pride it cost you.',
    grey: 'You half-explain. They half-smile. The table has already moved on without the speech.',
    ego: 'You explain yourself over their explanation. Now there are two versions, and yours is longer.',
  },
  'pile-on': {
    grace: 'You own it, simply. The joke was on you, and you let it be. They look almost impressed.',
    grey: 'You laugh, a beat late. It helps. It does not quite save you.',
    ego: 'You add a second story, in which you look great. Nobody is buying the sequel.',
  },
  spotlight: {
    grace: 'You let them have the credit. It costs you. They notice that it cost you.',
    grey: 'You add a footnote about your own effort. They allow the footnote.',
    ego: 'You reach over and take the credit back. Now you are both holding it, and it looks smaller.',
  },
  cover: {
    grace: 'You ask what they meant. The smile slips, just for a second. You will remember that second.',
    grey: 'You let it pass. Peace, for now. Something about it stays in your pocket.',
    ego: 'You jump in louder. They get what they wanted, and you did the announcing.',
  },
};

const LOG: Record<CutKind, Record<CutBand, string>> = {
  rescue: {
    grace: 'jumped in to save you. You let them.',
    grey: 'jumped in to save you. You met it halfway.',
    ego: 'jumped in to save you. You took the moment back.',
  },
  'save-face': {
    grace: 'smoothed it over for the family. You let it stand.',
    grey: 'smoothed it over. You added a footnote.',
    ego: 'smoothed it over. You gave a speech on top of it.',
  },
  'pile-on': {
    grace: 'piled on. You owned it.',
    grey: 'piled on. You laughed, a beat late.',
    ego: 'piled on. You made it a bigger story.',
  },
  spotlight: {
    grace: 'took the credit. You let them have it.',
    grey: 'took the credit. You added a footnote.',
    ego: 'took the credit. You took it back.',
  },
  cover: {
    grace: 'cut in with a helpful line. You asked what they meant.',
    grey: 'cut in with a helpful line. You let it pass.',
    ego: 'cut in to help themselves. You made it louder.',
  },
};

/** Gentle, messy, or about you. Every move sits in one band. */
const GRACE: Record<CutKind, Move[]> = {
  rescue: ['defer', 'compliment', 'share-true', 'ask-theirs', 'check'],
  'save-face': ['defer', 'speak', 'compliment', 'ask-theirs'],
  'pile-on': ['share-true', 'defer', 'check', 'compliment'],
  spotlight: ['defer', 'compliment', 'check', 'ask-theirs'],
  cover: ['check', 'ask-theirs', 'share-true'],
};

const GREY: Record<CutKind, Move[]> = {
  rescue: ['speak', 'flirt', 'hold-hands', 'inside-joke', 'joke', 'excuse'],
  'save-face': ['share-true', 'joke', 'flirt', 'excuse', 'check', 'hold-hands', 'inside-joke'],
  'pile-on': ['joke', 'speak', 'excuse', 'flirt', 'ask-theirs', 'hold-hands', 'inside-joke'],
  spotlight: ['joke', 'speak', 'flirt', 'excuse', 'share-true', 'hold-hands', 'inside-joke'],
  cover: ['defer', 'compliment', 'joke', 'excuse', 'speak', 'hold-hands', 'inside-joke', 'flirt'],
};

const DELTAS: Record<CutKind, Record<CutBand, Deltas>> = {
  rescue: {
    grace: { loveThem: 2, playerPride: -2 },
    grey: { loveThem: 1 },
    ego: { loveThem: -4, playerPride: 3 },
  },
  'save-face': {
    grace: { loveThem: 2, playerPride: -2 },
    grey: { playerPride: 1 },
    ego: { loveThem: -3, playerPride: 3 },
  },
  'pile-on': {
    grace: { loveThem: 2, playerPride: -3 },
    grey: { playerPride: 1, spirit: -1 },
    ego: { loveThem: -3, playerPride: 4 },
  },
  spotlight: {
    grace: { loveThem: 2, playerPride: -3 },
    grey: { loveThem: 1, playerPride: 1 },
    ego: { loveThem: -4, playerPride: 4 },
  },
  cover: {
    grace: { suspicion: 4, loveThem: -1 },
    grey: { suspicion: 1, loveThem: 1 },
    ego: { suspicion: 2, loveThem: -3, playerPride: 3 },
  },
};

/** How often they actually jump in, once the moment qualifies. An open offense is hard to watch. */
const CHANCE: Record<CutKind, { offend: number; other: number }> = {
  rescue: { offend: 0.8, other: 0.45 },
  'save-face': { offend: 0.8, other: 0.45 },
  cover: { offend: 0.7, other: 0.4 },
  'pile-on': { offend: 0.65, other: 0.4 },
  spotlight: { offend: 0.35, other: 0.45 },
};

const MOVE_HINT: Record<Move, string> = {
  'ask-theirs': 'Ask how they saw it, and listen.',
  check: 'Ask what they meant by jumping in.',
  defer: 'Let them have the room.',
  speak: 'Try a thank-you in their language.',
  'share-true': 'Say the true thing, even if it is awkward.',
  compliment: 'Thank them, specifically.',
  'share-yours': 'Explain how you would have handled it back home.',
  flirt: 'Flirt, as if that was the plan.',
  'hold-hands': 'Reach for their hand.',
  'inside-joke': 'Use your private joke.',
  joke: 'Laugh it off.',
  'show-off': 'Talk yourself up and take the moment back.',
  excuse: 'Step out and leave them holding it.',
};

const TAIL: Record<CutKind, Record<CutBand, string>> = {
  rescue: {
    grace: 'The gentle way through. It costs a little pride.',
    grey: 'Sweet, or funny, and not quite clean.',
    ego: 'This makes the rescue about you.',
  },
  'save-face': {
    grace: 'The gentle way through. It costs a little pride.',
    grey: 'You add yourself back in, a little.',
    ego: 'You give the speech they just spared you.',
  },
  'pile-on': {
    grace: 'You let the joke be on you. It costs a little pride.',
    grey: 'You dodge, and it still stings a bit.',
    ego: 'You make their story bigger, with you as the hero.',
  },
  spotlight: {
    grace: 'You hand them the credit. It costs a little pride.',
    grey: 'You keep a little of it for yourself.',
    ego: 'You fight them for the spotlight.',
  },
  cover: {
    grace: 'You notice who that help was for. It cools things a little.',
    grey: 'You let it pass. Peace now, a question later.',
    ego: 'You make it about you, and they still get what they wanted.',
  },
};

export function bandFor(kind: CutKind, move: Move): CutBand {
  if (GRACE[kind].includes(move)) return 'grace';
  if (GREY[kind].includes(move)) return 'grey';
  return 'ego';
}

export function cutHint(kind: CutKind, move: Move): string {
  return `${MOVE_HINT[move]} ${TAIL[kind][bandFor(kind, move)]}`;
}

export interface CutIn {
  kind: CutKind;
  /** `<country>.interrupt.partner.<key>` */
  voiceId: string;
  say: string;
  gloss: string;
  challenge: Challenge;
  hint: (m: Move) => string;
}

export interface CutPlan {
  kind: CutKind;
  /** An open offense: they cut in even over a challenge already on the table. */
  strong: boolean;
}

export interface CutSituation {
  partnerPresent: boolean;
  /** Someone besides the partner is in the room. Otherwise there is nobody to cut in on. */
  othersPresent: boolean;
  coldWar: boolean;
  /** The scene is about to end on a special last choice, or it is already over. */
  finaleOrOver: boolean;
  loveThem: number;
  loveYou: number;
  partnerPride: number;
  playerPride: number;
  motive: Motive;
  /** `seen` is what the player actually read. A hidden blunder stays hidden. */
  last: { move: Move; target: string; outcome: Outcome; seen?: Outcome } | null;
}

const SCHEMER: Motive[] = ['visa', 'money', 'secret-past'];
const EGO_MOVE: Move[] = ['show-off', 'joke', 'share-yours', 'flirt'];

/**
 * Whether this moment qualifies, before the dice. Null means they stay quiet:
 * you were already talking to them, they are not in the room, a cold war is on,
 * or nothing in the love, pride and motive says jump.
 */
export function planCut(s: CutSituation): CutPlan | null {
  const last = s.last;
  if (!last || !s.partnerPresent || !s.othersPresent || s.coldWar || s.finaleOrOver) return null;
  if (last.target === 'partner' || last.move === 'excuse') return null;
  // Stage 1 shows a miss as a win. Don't then announce the miss.
  if (last.seen !== undefined && last.seen !== last.outcome) return null;

  const fumble = last.outcome === 'offend' || last.outcome === 'flat';
  const offend = last.outcome === 'offend';
  const landed = last.outcome === 'land';
  const fond = s.loveThem >= 45 || s.loveYou >= 65;
  const loves = s.loveThem >= 60;
  const proud = s.partnerPride >= 68;
  const schemer = SCHEMER.includes(s.motive);

  // Family-pressured: they rescue the family's opinion of you, which is not quite the same as rescuing you.
  if (fumble && s.motive === 'family-pressured' && (fond || offend)) return { kind: 'save-face', strong: offend };
  // A partner who likes you jumps in on a miss, unless they are too proud to stoop for anything but a real offend.
  if (fumble && !schemer && (loves || (fond && !proud) || (offend && fond))) return { kind: 'rescue', strong: offend };
  // High love can still rescue a schemer who just watched you crash. Otherwise the "help" serves the motive.
  if (schemer && loves && offend) return { kind: 'rescue', strong: true };
  if (schemer && (fumble || landed) && s.loveThem < 72) return { kind: 'cover', strong: offend };
  // Low love, and you stumbled: they add a story that makes you look smaller.
  if (fumble && s.loveThem < 40) return { kind: 'pile-on', strong: offend };
  // Two prides, and you were shining: they take the credit back.
  if (proud && s.playerPride >= 55 && landed && EGO_MOVE.includes(last.move)) return { kind: 'spotlight', strong: false };
  if (proud && fumble && !fond) return { kind: 'pile-on', strong: offend };
  return null;
}

export function cutChance(kind: CutKind, outcome: Outcome): number {
  return outcome === 'offend' ? CHANCE[kind].offend : CHANCE[kind].other;
}

const coverKey = (motive: Motive) => (motive === 'money' ? 'cover-money' : motive === 'secret-past' ? 'cover-secret' : 'cover-visa');

export function cutVoiceId(country: string, key: string): string {
  return `${country}.interrupt.partner.${key}`;
}

export function pickCutLine(lines: CutLine[], kind: CutKind, motive: Motive, rng: Rng): CutLine | null {
  const pool = kind === 'cover' ? lines.filter((l) => l.key === coverKey(motive)) : lines.filter((l) => l.kind === kind);
  return pool.length ? rng.pick(pool) : null;
}

export interface TryCutInput extends CutSituation {
  roll: number;
  /** A challenge is already waiting. A soft cut-in yields; an offense does not. */
  hasChallenge: boolean;
  lines: CutLine[];
  country: string;
  partnerName: string;
  rng: Rng;
}

/** The cut-in for this beat, or null if they hold their tongue. */
export function tryCutIn(s: TryCutInput): CutIn | null {
  const plan = planCut(s);
  if (!plan || !s.last) return null;
  if (!plan.strong && s.hasChallenge) return null;
  if (s.roll >= cutChance(plan.kind, s.last.outcome)) return null;
  const line = pickCutLine(s.lines, plan.kind, s.motive, s.rng);
  if (!line) return null;
  const kind = plan.kind;
  return {
    kind,
    voiceId: cutVoiceId(s.country, line.key),
    say: line.say,
    gloss: line.gloss,
    hint: (m) => cutHint(kind, m),
    challenge: {
      id: `cut:${kind}`,
      text: CUT_ASK[kind],
      expects: GRACE[kind],
      bonus: DELTAS[kind].grace,
      penalty: DELTAS[kind].ego,
      goodText: COPY[kind].grace,
      badText: COPY[kind].ego,
    },
  };
}

export interface CutAnswer {
  band: CutBand;
  text: string;
  log: string;
  deltas: Deltas;
  weight: number;
}

/** Your next move answers them. Grace costs something. Ego feeds your pride. Grey is the human middle. */
export function answerCut(cut: CutIn, move: Move, partnerName: string): CutAnswer {
  const band = bandFor(cut.kind, move);
  return {
    band,
    text: COPY[cut.kind][band],
    log: `${partnerName} ${LOG[cut.kind][band]}`,
    deltas: DELTAS[cut.kind][band],
    weight: band === 'ego' ? 7 : band === 'grey' ? 5 : 4,
  };
}
