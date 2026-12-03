import type { Deltas } from './social';

/**
 * Big culture clashes (where to live, money for family, the baby's religion)
 * resolve through Romano's four styles for intercultural couples.
 */
export type ConflictStyle = 'submission' | 'compromise' | 'obliteration' | 'consensus';

export const CONFLICT_STYLES: Record<ConflictStyle, { label: string; blurb: string }> = {
  submission: { label: 'Give in', blurb: 'Do it their way. Peace tonight; it may cost you later.' },
  compromise: { label: 'Split the difference', blurb: 'You both give something up. Nobody is happy.' },
  obliteration: { label: 'Make our own way', blurb: 'Drop both traditions and invent your own. The families will notice.' },
  consensus: { label: 'Work it out', blurb: 'Keep both cultures and find a real yes. Takes time and honesty.' },
};

/** Honest moments with your partner before Work it out can hold. */
export const HONEST_TO_WORK_IT_OUT = 2;

export function workItOutNeed(have: number): string {
  return `Needs ${HONEST_TO_WORK_IT_OUT} honest moments. You have ${have}.`;
}

export interface ConflictResult {
  style: ConflictStyle; // the style the player picked
  /** Work it out was chosen and the talks fell apart. The style stays theirs. */
  failed?: boolean;
  text: string;
  deltas: Deltas;
  familyStanding?: number; // applied to every relative
  lingering?: { spirit: number; weeks: number };
  weeksCost: number;
  valueBroken?: boolean;
}

/**
 * @param vulnerability honest moments that landed with the partner this week;
 *   consensus needs them (you can't negotiate a real yes without trust).
 */
export function resolveConflict(style: ConflictStyle, o: { roll: number; vulnerability: number }): ConflictResult {
  switch (style) {
    case 'submission':
      return {
        style, weeksCost: 0, valueBroken: true,
        text: 'You let it go. They hug you. Something in you goes quiet.',
        deltas: { loveThem: 4 }, lingering: { spirit: -2, weeks: 6 },
      };
    case 'compromise':
      return { style, weeksCost: 0, text: 'You meet in the middle. It feels like losing, twice.', deltas: { loveThem: -3, loveYou: -3 } };
    case 'obliteration':
      return {
        style, weeksCost: 0, text: 'Your way, not his family\'s and not yours. It is thrilling, and his mother is not speaking to you.',
        deltas: { loveThem: 5, loveYou: 5 }, familyStanding: -8,
      };
    case 'consensus': {
      if (o.vulnerability >= HONEST_TO_WORK_IT_OUT) {
        return {
          style, weeksCost: 2, text: 'Two long weeks of talking. Then a yes that belongs to both of you.',
          deltas: { loveThem: 8, loveYou: 8 }, familyStanding: 2,
        };
      }
      return {
        style, failed: true, weeksCost: 2,
        text: 'You try to work it out, and it fails in front of everyone. There were not enough honest moments. There is no yes.',
        deltas: { loveThem: -4, loveYou: -2 },
      };
    }
  }
}
