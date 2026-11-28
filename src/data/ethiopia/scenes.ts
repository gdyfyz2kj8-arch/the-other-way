import { SCENES, type SceneSpec, type SceneArchetype } from '../../core/scene';
import type { CounterPool } from '../../core/counter';
import type { Move } from '../../core/social';

export type CastMember = 'partner' | 'mother' | 'brother' | 'elder' | 'vendor' | 'stranger';
export type Setting = 'dinner' | 'coffee' | 'market';

export interface SceneDef {
  id: 'dinner' | 'coffee' | 'market';
  archetype: SceneArchetype;
  spec: SceneSpec;
  /** Closing line: "Dinner is over." */
  endLine: string;
  setting: Setting;
  cast: CastMember[];
  intro: string;
  pool: CounterPool;
  /** Moves that make no sense here (e.g. no "Our Thing" with a fabric vendor). */
  hidden?: Move[];
  /** What you can earn: an etiquette, or a new friend. */
  reward?: { etiquette?: string; friend?: string; needHonored: number };
}

export const ETHIOPIA_SCENES: Record<SceneDef['id'], SceneDef> = {
  dinner: {
    id: 'dinner', archetype: 'family-meal', spec: SCENES.dinner, setting: 'dinner', endLine: 'Dinner is over. The family walks you to the gate.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'The whole family is at the table. Everyone will answer back.',
    pool: {},
    reward: { etiquette: 'Elder Respect', needHonored: 2 },
  },
  coffee: {
    id: 'coffee', archetype: 'hospitality-ritual', spec: SCENES.coffee, setting: 'coffee', endLine: 'The last cup is drunk. The incense burns down.',
    cast: ['partner', 'mother', 'elder'],
    intro: 'Green beans roast over coals. Incense curls up from the floor. A coffee ceremony is three rounds (abol, tona, baraka), and leaving early is an insult.',
    pool: {
      family: false,
      challenges: [
        {
          by: 'mother', id: 'aroma',
          text: 'She walks the smoking pan of fresh-roasted beans around the room, wafting it toward each guest. It is your turn.',
          expects: ['compliment', 'ask-theirs'], bonus: { standing: { mother: 7 }, language: 2 }, penalty: { standing: { mother: -4 } },
          goodText: 'You breathe it in and praise it. She beams. That was the right thing to do.',
          badText: 'You just nod. She moves on to the next guest a little faster.',
        },
        {
          by: 'elder', id: 'baraka',
          text: 'The third round, baraka, the blessing, is poured. Everyone watches to see whether you stay.',
          expects: ['defer', 'ask-theirs', 'compliment'], bonus: { standing: { elder: 8, mother: 4 } }, penalty: { standing: { elder: -10, mother: -6 } },
          goodText: 'You stay for the blessing. The grandfather says a few words over you. Nobody translates. Nobody needs to.',
          badText: 'You leave before the blessing. In this house, that is remembered.',
        },
        {
          by: 'mother', id: 'popcorn',
          text: 'A bowl of popcorn (fendisha) is pushed toward you, with a look that says it is not optional.',
          expects: ['defer', 'compliment', 'joke'], bonus: { standing: { mother: 5 } }, penalty: { standing: { mother: -3 } },
          goodText: 'You eat a handful. Then another. She refills the bowl immediately.',
          badText: 'You wave it away. The bowl stays exactly where it is.',
        },
      ],
      ambient: [
        { by: 'elder', text: 'closes his eyes and inhales the incense. "This is how a home should smell."', deltas: {} },
        { by: 'partner', text: 'quietly shows you how to hold the little cup (sini): fingertips, not palm.', deltas: { loveYou: 2, language: 1 } },
        { by: 'mother', text: 'pours from the clay jebena in one long unbroken stream, from a height that seems impossible.', deltas: {} },
      ],
    },
    hidden: ['inside-joke'],
    reward: { etiquette: 'Coffee Ceremony', needHonored: 2 },
  },
  market: {
    id: 'market', archetype: 'market', spec: SCENES.market, setting: 'market', endLine: 'You come home from Merkato with a scarf, a sunburn, and a story.',
    cast: ['partner', 'vendor', 'stranger'],
    intro: 'Merkato: the biggest open-air market in Africa, and every vendor has already spotted you.',
    pool: {
      family: false,
      challenges: [
        {
          by: 'vendor', id: 'price',
          text: 'The vendor names a price for a handwoven scarf. It is roughly four times the real one. He waits, smiling.',
          expects: ['joke', 'ask-theirs', 'defer'], bonus: { standing: { vendor: 8 }, language: 2 }, penalty: { standing: { vendor: -2 } },
          goodText: 'You laugh, counter, laugh again. He pretends to be wounded. You both enjoy this enormously, and the price halves.',
          badText: 'You pay it. He looks almost disappointed. The whole row of stalls now knows your face.',
        },
        {
          by: 'stranger', id: 'directions',
          text: 'You are lost between the spice row and the recycled-metal row. A stranger asks, in careful English, where you are trying to go.',
          expects: ['share-true', 'ask-theirs', 'joke'], bonus: { standing: { stranger: 10 } }, penalty: { standing: { stranger: -2 } },
          goodText: 'You admit you are completely lost. They laugh and walk you there themselves, chatting the whole way.',
          badText: 'You insist you know where you are going. You do not. They watch you go the wrong way.',
        },
        {
          by: 'stranger', id: 'exchange',
          text: '"I want to practice my English. You want to learn Amharic, yes? Same time next week?"',
          expects: ['share-true', 'ask-theirs', 'compliment', 'joke'], bonus: { standing: { stranger: 12 }, language: 3 }, penalty: { standing: { stranger: -5 } },
          goodText: 'You trade numbers. A language exchange: your first friendship here that is yours, not your partner\'s.',
          badText: 'You say "maybe." They nod politely. The moment passes.',
        },
      ],
      ambient: [
        { by: 'partner', text: 'haggles for tomatoes in rapid Amharic and wins. You understood one word: "no."', deltas: { language: 1 } },
        { by: 'vendor', text: 'shouts "Ferenji! Special price!" to the whole row.', deltas: { spirit: -1 } },
        { by: 'partner', text: 'steers you by the elbow away from a pickpocket you never saw.', deltas: { loveYou: 2 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { friend: 'a language exchange at Merkato', needHonored: 2 },
  },
};

/** Did the scene earn its reward? */
export function earnedReward(def: SceneDef, honored: number, already: { etiquettes: string[]; friends: number }): { etiquette?: string; friend?: string } {
  const r = def.reward;
  if (!r || honored < r.needHonored) return {};
  if (r.etiquette && !already.etiquettes.includes(r.etiquette)) return { etiquette: r.etiquette };
  if (r.friend && already.friends === 0) return { friend: r.friend };
  return {};
}
