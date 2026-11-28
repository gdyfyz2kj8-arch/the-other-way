/**
 * Balance knobs in one place, so tuning never means hunting through rules.
 * Tuned with `npm run sim` (scripts/sim.ts), which plays thousands of runs.
 */
export const BALANCE = {
  startLove: 52,
  /** Gains shrink as a meter climbs: full below `easyBelow`, `floor` share at 100. */
  easyBelow: 50,
  floor: 0.1,
  /** The honeymoon fades: love drifts down a little every week… */
  driftPerWeek: 1,
  /** …and faster from the heights, and when you spent the week apart. */
  driftAbove: 75,
  driftApart: 1,
  driftMarried: 1,
  /** Repeating the same move on the same person in one scene: 2nd use pays this share, 3rd falls flat. */
  repeatShare: 0.5,
  repeatFlatAt: 3,
  /** Family standing: gains shrink above this; below `forgiveBelow` they slowly forgive you. */
  familyEasyBelow: 40,
  forgiveBelow: 35,
  /** Spirit: people are resilient below `resilientBelow`; each friend adds a little (up to `friendsCap`). */
  resilientBelow: 55,
  friendsCap: 2,
  /** Chance Defer / Ask About Theirs simply go unnoticed. */
  deferMiss: 0.2,
  askMiss: 0.12,
  /** True Love asks for more than surviving: */
  trueLoveLove: 62,
  trueLoveFamily: 45,
  /** Suspicion cools a little each week; schemers have a cover story this often. */
  suspicionCool: 1,
  coverStory: 0.5,
  /** Accusing a schemer works with chance (suspicion - proofFrom) / proofSpan, capped. */
  proofFrom: 30,
  proofSpan: 50,
};

/** Chance an accusation sticks to a partner who really is scheming. */
export function proofChance(suspicion: number): number {
  return Math.max(0.1, Math.min(1, (suspicion - BALANCE.proofFrom) / BALANCE.proofSpan)); // 80+ is overwhelming
}

/** Share of a gain in family standing that sticks. */
export function familyGainScale(cur: number): number {
  const { familyEasyBelow, floor } = BALANCE;
  if (cur <= familyEasyBelow) return 1;
  const t = (cur - familyEasyBelow) / (100 - familyEasyBelow);
  return Math.max(floor, (1 - t) ** 2);
}

/** Share of a positive gain that sticks, given the meter's current value. */
export function gainScale(cur: number): number {
  const { easyBelow, floor } = BALANCE;
  if (cur <= easyBelow) return 1;
  const t = (cur - easyBelow) / (100 - easyBelow);
  return Math.max(floor, (1 - t) ** 2);
}

/** How much love fades over one week. Married life wears harder than courtship. */
export function weeklyDrift(love: number, together: boolean, married = false): number {
  return BALANCE.driftPerWeek + (love > BALANCE.driftAbove ? 1 : 0) + (together ? 0 : BALANCE.driftApart) + (married ? BALANCE.driftMarried : 0);
}
