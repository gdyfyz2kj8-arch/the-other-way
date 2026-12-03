import { makeRng } from './rng';
import type { Motive } from './characters';
import type { CultureNumbers } from '../data/cultures';

/**
 * The player's own hidden secret: a taboo side hustle the partner doesn't know
 * about. It pays every week, the risk of being found out climbs, and sooner or
 * later it comes out: by confession, or by getting caught.
 * Strictly romantic, and only referred to, never shown. No sexual content.
 */
export type SecretId = 'poems' | 'advice' | 'dance' | 'hair' | 'asmr' | 'psychic' | 'mukbang';

/** Retired hustles. Old saves name them; load maps each one onto a current secret. */
const RETIRED_SECRETS: Record<string, SecretId> = {
  feet: 'poems',
  companion: 'advice',
  cuddler: 'dance',
};

export interface SecretDef {
  id: SecretId;
  label: string; // what the player calls it
  description: string; // shown to the player only
  weeklyIncome: number; // dollars
  taboo: 1 | 2 | 3; // how shocking, before culture
  riskPerWeek: number; // added to exposure risk while active
  exposure: string[]; // ways it slips out
  faithClash?: boolean; // extra shock in devout households
  physical?: boolean; // extra shock where public touch is taboo (low PDA tolerance)
}

export const SECRETS: Record<SecretId, SecretDef> = {
  poems: {
    id: 'poems', label: 'The Dollar Sonnets', weeklyIncome: 300, taboo: 2, riskPerWeek: 6,
    description: 'You sell love poems by the line. They are sincere, rhymed, and bad. Your partner thinks the notebook is a diary.',
    exposure: ['A customer writes during dinner: "More lines for our anniversary, please. She liked the one about the moon."', 'You are caught counting rhymes on your fingers. "Love" and "glove" again.'],
  },
  advice: {
    id: 'advice', label: 'The Romance Column', weeklyIncome: 400, taboo: 3, riskPerWeek: 7,
    description: 'Strangers write to you about their love lives. You answer as a wise aunt. You are not an aunt, and you are not that wise.',
    exposure: ['Your partner finds the column. This week\'s letter is about a couple that sounds exactly like you.', 'A reader sends a thank-you to the house, addressed to "Auntie."'],
  },
  dance: {
    id: 'dance', label: 'The Waltz Class', weeklyIncome: 250, taboo: 2, riskPerWeek: 6, physical: true,
    description: 'You teach a beginners\' waltz on Thursday nights. Everyone is fully clothed. You lead with the wrong foot, and you have a waiting list.',
    exposure: ['The community board lists you as the waltz teacher. Your partner reads it out loud, slowly.', 'A student bows at the market and asks if next week is still the box step.'],
  },
  hair: {
    id: 'hair', label: 'The Hair Sales', weeklyIncome: 90, taboo: 1, riskPerWeek: 3,
    description: 'You grow your hair out and sell it to wig makers. Your partner thinks you just like it long.',
    exposure: ['You come home with a dramatic new bob and $900 in cash.', 'A buyer emails asking if your "next harvest" is ready.'],
  },
  asmr: {
    id: 'asmr', label: 'The Whisper Channel', weeklyIncome: 150, taboo: 1, riskPerWeek: 4,
    description: 'You whisper and tap on things into a fancy microphone for 40,000 strangers who find it relaxing.',
    exposure: ['The brother hears you whispering to a hairbrush at 2 a.m.', 'Your partner finds a microphone shaped like a human ear.'],
  },
  psychic: {
    id: 'psychic', label: 'The Readings', weeklyIncome: 200, taboo: 2, riskPerWeek: 5, faithClash: true,
    description: 'You give online psychic readings. You are not psychic. Your reviews are excellent.',
    exposure: ['The priest sees your tarot cards fall out of your bag at church.', 'A client calls during the coffee ceremony asking what the cards say about her ex.'],
  },
  mukbang: {
    id: 'mukbang', label: 'The Eating Videos', weeklyIncome: 120, taboo: 1, riskPerWeek: 4,
    description: 'You film yourself eating enormous meals for an audience. During fasting season, this is a problem.',
    exposure: ['You are spotted filming yourself eating meat during the fast.', 'The mother finds 14 empty takeout boxes and a ring light.'],
  },
};

export interface SecretState {
  id: SecretId;
  risk: number; // 0–100 chance-ish of exposure; climbs while active
  active: boolean; // still running the hustle?
  revealed: boolean;
  weeksHidden: number;
}

export const drawSecret = (seed: number): SecretId =>
  makeRng(seed * 977 + 13).weighted<SecretId>([['poems', 3], ['advice', 2], ['dance', 2], ['hair', 2], ['asmr', 2], ['psychic', 2], ['mukbang', 2]]);

export const newSecret = (seed: number): SecretState => ({ id: drawSecret(seed), risk: 0, active: true, revealed: false, weeksHidden: 0 });

const isSecretId = (id: string): id is SecretId => id in SECRETS;

/**
 * Keep a save playable when its hustle was removed.
 * A known old id is mapped onto the secret that replaced it, and the risk,
 * the reveal, and the weeks already hidden all stay. Anything else is dropped
 * and a fresh hustle is drawn, so the next week cannot look up a missing id.
 */
export function migrateSecret(raw: unknown, seed: number): SecretState {
  if (!raw || typeof raw !== 'object') return newSecret(seed);
  const s = raw as Partial<SecretState> & { id?: unknown };
  const named = typeof s.id === 'string' ? s.id : '';
  const id = isSecretId(named) ? named : RETIRED_SECRETS[named];
  if (!id) return newSecret(seed);
  return {
    id,
    risk: typeof s.risk === 'number' && Number.isFinite(s.risk) ? s.risk : 0,
    active: typeof s.active === 'boolean' ? s.active : true,
    revealed: typeof s.revealed === 'boolean' ? s.revealed : false,
    weeksHidden: typeof s.weeksHidden === 'number' && Number.isFinite(s.weeksHidden) ? s.weeksHidden : 0,
  };
}

/** One week passes with the secret still hidden. */
export function weekOfSecret(s: SecretState, o: { honestyValue: boolean }): { secret: SecretState; income: number; spirit: number } {
  if (s.revealed) return { secret: s, income: s.active ? SECRETS[s.id].weeklyIncome : 0, spirit: 0 };
  const def = SECRETS[s.id];
  const risk = s.active ? Math.min(100, s.risk + def.riskPerWeek) : Math.max(0, s.risk - 5);
  return {
    secret: { ...s, risk, weeksHidden: s.weeksHidden + 1 },
    income: s.active ? def.weeklyIncome : 0,
    spirit: o.honestyValue ? -2 : 0, // lying weighs on you if Honesty is one of your values
  };
}

/** Does it slip out this week? */
export const exposedThisWeek = (s: SecretState, roll: number) => !s.revealed && roll * 100 < s.risk * 0.5;

export type RevealOutcome = 'embraced' | 'shaken' | 'family-crisis' | 'wants-in';

export interface RevealResult {
  outcome: RevealOutcome;
  text: string;
  deltas: { loveThem?: number; loveYou?: number; spirit?: number; suspicion?: number; suspicionOfYou?: number };
  familyStanding?: number;
}

export function revealSecret(
  id: SecretId,
  o: { how: 'confess' | 'caught'; culture: CultureNumbers; partnerMotive: Motive; closeness: number; roll: number },
): RevealResult {
  const def = SECRETS[id];
  const caught = o.how === 'caught';
  // How shocking it is here: base taboo, family-first cultures, devout households.
  const shock = def.taboo + (o.culture.familyApproval >= 4 ? 1 : 0) + (def.faithClash && o.culture.taboos.includes('religion') ? 1 : 0) + (def.physical && o.culture.pdaTolerance <= 2 ? 1 : 0) + (caught ? 1 : 0);

  if (o.partnerMotive === 'money') {
    return {
      outcome: 'wants-in',
      text: `They're less upset than you expected. Much less. By the end of the conversation they're asking how much it makes, and whether you could do more.`,
      deltas: { loveThem: 2, suspicion: 8, spirit: caught ? -4 : 2 },
    };
  }
  const acceptance = o.roll + o.closeness / 200 + (caught ? -0.25 : 0.15) - shock * 0.08;
  if (acceptance > 0.75) {
    return {
      outcome: 'embraced',
      text: `A long silence. Then they laugh so hard they have to sit down. "${def.label}? THAT is your big secret?"`,
      deltas: { loveThem: caught ? 0 : 6, loveYou: 4, spirit: 8 },
    };
  }
  if (shock >= 4 && acceptance < 0.45) {
    return {
      outcome: 'family-crisis',
      text: `It doesn't stay between the two of you. By Sunday, the whole family knows. Yilugnta: what will people say?`,
      deltas: { loveThem: caught ? -18 : -10, spirit: -8, suspicionOfYou: caught ? 20 : 8 },
      familyStanding: caught ? -20 : -12,
    };
  }
  return {
    outcome: 'shaken',
    text: caught
      ? `They found out from the phone, not from you. That's the part that hurts. "What else don't I know?"`
      : `They're hurt you hid it, and grateful you told them. "No more secrets. Promise me."`,
    deltas: { loveThem: caught ? -12 : -4, spirit: caught ? -6 : 4, suspicionOfYou: caught ? 15 : 3 },
  };
}
