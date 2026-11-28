import { SCENES, type SceneSpec, type SceneArchetype } from '../../core/scene';
import type { CounterPool } from '../../core/counter';
import type { Move, MoveResult } from '../../core/social';

export type CastMember = 'partner' | 'mother' | 'brother' | 'elder' | 'vendor' | 'stranger' | 'advocate';
export type Setting = 'dinner' | 'coffee' | 'market' | 'shimagle' | 'fight' | 'wedding';
export type SceneId = 'dinner' | 'coffee' | 'market' | 'shimagle' | 'fight' | 'wedding' | 'confrontation';

export interface SceneDef {
  id: SceneId;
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
  /** Moves that are out of turn here, unless aimed at these cast members. */
  forbidden?: { moves: Move[]; except: CastMember[]; text: string };
  /** The last action is a special choice instead of a move. */
  finale?: 'conflict' | 'verdict';
  /** Story flag set when the scene ends, whatever happened. */
  sets?: string;
  /** What you can earn: an etiquette, a new friend, or the family's approval. */
  reward?: { etiquette?: string; friend?: string; approval?: boolean; needHonored: number; needFamily?: number };
}

export const ETHIOPIA_SCENES: Record<SceneId, SceneDef> = {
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
  shimagle: {
    id: 'shimagle', archetype: 'elders-negotiation', spec: SCENES.shimagle, setting: 'shimagle',
    endLine: 'The elders stand, shake hands all round, and say nothing about what was decided. Then the mother hugs you.',
    cast: ['advocate', 'elder', 'mother', 'brother'],
    intro: 'The shimagle: elders meet to agree the match. You are not really supposed to speak. Your stand-in elder speaks for you. Work through him, defer to the family, and keep your opinions to yourself.',
    forbidden: {
      moves: ['joke', 'flirt', 'show-off', 'share-yours', 'hold-hands', 'inside-joke'],
      except: ['advocate'],
      text: 'You speak out of turn. Every elder in the room looks at your stand-in, as if to ask: did you not explain anything to this person?',
    },
    pool: {
      family: false,
      challenges: [
        {
          by: 'brother', id: 'telosh',
          text: 'The brother lists what the family expects as telosh: gold for the bride\'s side, a sheep, traditional clothes. He looks straight at you.',
          expects: ['defer', 'share-true'], bonus: { standing: { brother: 8, mother: 4 } }, penalty: { standing: { brother: -8 }, suspicion: 2 },
          goodText: 'You nod and let your elder answer with numbers. The brother seems satisfied. For now.',
          badText: 'Your face says "a SHEEP?" before your mouth can stop it. The brother notes it.',
        },
        {
          by: 'elder', id: 'lineage',
          text: 'The grandfather asks about your family going back seven generations. Your stand-in turns to you, pen ready.',
          expects: ['share-true', 'defer'], bonus: { standing: { elder: 8 } }, penalty: { standing: { elder: -6 } },
          goodText: 'You give what you know honestly, including the great-uncle nobody talks about. The grandfather appreciates the honesty more than the lineage.',
          badText: 'You make up a great-grandfather. Your stand-in writes it down. You will have to remember him forever now.',
        },
        {
          by: 'mother', id: 'church',
          text: 'The mother asks, gently, whether the wedding will be in the church. The room waits.',
          expects: ['defer', 'share-true', 'ask-theirs'], bonus: { standing: { mother: 9, elder: 4 } }, penalty: { standing: { mother: -8 } },
          goodText: 'You say yes, and ask what it will involve. She holds your hand, briefly. That says a lot, here.',
          badText: 'You hesitate. Her smile stays, but something behind it closes.',
        },
        {
          by: 'advocate', id: 'brief',
          text: 'Your stand-in elder leans over and whispers: "Tell me one true thing about why you love this family\'s child. I will say it better."',
          expects: ['share-true', 'compliment'], bonus: { standing: { advocate: 10, elder: 4, mother: 4 } }, penalty: { standing: { advocate: -4 } },
          goodText: 'You tell him. He stands and says it in Amharic, slower and grander. The mother wipes her eyes.',
          badText: 'You shrug. He sighs and improvises something about your "excellent teeth."',
        },
      ],
      ambient: [
        { by: 'elder', text: 'pours a drink for your stand-in elder. A good sign, apparently.', deltas: {} },
        { by: 'mother', text: 'brings out roasted barley (kolo) and watches you eat it.', deltas: {} },
        { by: 'advocate', text: 'says something long that makes the whole room laugh. You laugh too, a second late.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands', 'flirt'],
    reward: { approval: true, needHonored: 3, needFamily: 50 },
  },
  fight: {
    id: 'fight', archetype: 'big-fight', spec: SCENES.bigFight, setting: 'fight',
    endLine: 'It is very late. The fight is over, one way or another.',
    cast: ['partner'],
    intro: '',
    finale: 'conflict',
    pool: {
      family: false,
      challenges: [
        {
          by: 'partner', id: 'family-first',
          text: '"In my family, we help each other. That is what family IS. Why is that so hard for you?"',
          expects: ['share-true', 'ask-theirs'], bonus: { loveThem: 5 }, penalty: { loveThem: -5 },
          goodText: 'You tell them honestly what scares you about it, and ask what it means to them. Their shoulders drop a little.',
          badText: 'You argue the point. You are right, technically. It does not help at all.',
        },
        {
          by: 'partner', id: 'never-asked',
          text: '"You never even asked what I want. You just decided."',
          expects: ['ask-theirs', 'check'], bonus: { loveThem: 6 }, penalty: { loveThem: -6 },
          goodText: 'So you ask. And you listen. It takes a while. It is worth it.',
          badText: 'You explain what you want again, louder.',
        },
        {
          by: 'partner', id: 'silence',
          text: 'They go quiet and look at the floor for a long time.',
          expects: ['share-true', 'defer', 'compliment'], bonus: { loveThem: 4, loveYou: 3 }, penalty: { loveThem: -3 },
          goodText: 'You sit with them in it, and then say the thing you were afraid to say. They look up.',
          badText: 'You fill the silence with an argument. They look away again.',
        },
      ],
      ambient: [
        { by: 'partner', text: 'paces to the window and back.', deltas: {} },
        { by: 'partner', text: 'switches to Amharic, mid-sentence, on the angriest part.', deltas: { language: 1 } },
        { by: 'partner', text: 'laughs once, despite themselves, then remembers they are angry.', deltas: { loveThem: 1 } },
      ],
    },
    hidden: ['hold-hands', 'show-off', 'share-yours'],
  },
  wedding: {
    id: 'wedding', archetype: 'wedding', spec: SCENES.wedding, setting: 'wedding', sets: 'married',
    endLine: 'Married. Exhausted. Covered in someone else\'s perfume. The band is still playing.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Your wedding: hundreds of guests, half of whom you have never met, all of whom are watching you. Ten actions. Make them count.',
    pool: {
      family: false,
      challenges: [
        {
          by: 'brother', id: 'eskista',
          text: 'The music changes. Eskista: the shoulder dance. The circle opens, and everyone looks at you.',
          expects: ['show-off', 'joke', 'defer'], bonus: { standing: { brother: 8, mother: 5 }, loveThem: 4 }, penalty: { standing: { brother: -4 } },
          goodText: 'You throw yourself in. Your shoulders do something no shoulders have done before. The crowd LOVES it.',
          badText: 'You shuffle at the edge of the circle. Someone kindly pulls you in, then lets you go again.',
        },
        {
          by: 'elder', id: 'knees',
          text: 'Leaving the reception, the elders line up. Tradition says you bow low to each, touching their knees.',
          expects: ['defer'], bonus: { standing: { elder: 10, mother: 6 } }, penalty: { standing: { elder: -10 } },
          goodText: 'You bow to every single one. The grandfather puts his hand on your head for a moment. You will remember that.',
          badText: 'You wave. A wave. At the elders. The grandfather\'s face does not move.',
        },
        {
          by: 'partner', id: 'video-call',
          text: 'Your family back home is on a video call, frozen mid-sentence, asking what is going on.',
          expects: ['share-yours', 'ask-theirs', 'share-true'], bonus: { loveThem: 4, standing: { mother: 4 } }, penalty: { spirit: -4 },
          goodText: 'You turn the phone around and explain everything. Both families wave at each other across an ocean.',
          badText: 'You hang up "to call back later." You do not call back later.',
        },
        {
          by: 'mother', id: 'gursha-wedding',
          text: 'Your new mother-in-law feeds you the first wedding gursha, in front of everyone.',
          expects: ['defer', 'compliment'], bonus: { standing: { mother: 10 }, loveThem: 3 }, penalty: { standing: { mother: -10 } },
          goodText: 'You take it gracefully. The whole hall ululates.',
          badText: 'You flinch. Six hundred people see you flinch.',
        },
      ],
      ambient: [
        { by: 'mother', text: 'ululates (ililta) so loudly the band stops for a second.', deltas: {} },
        { by: 'elder', text: 'gives a blessing that goes on for some time. You catch "God" and your own name.', deltas: { language: 1 } },
        { by: 'partner', text: 'squeezes your hand under the table. "We did it," they whisper.', deltas: { loveYou: 3 } },
        { by: 'brother', text: 'gives a toast. Everyone laughs. You laugh too. Later you learn it was about you.', deltas: {} },
      ],
    },
    hidden: ['inside-joke'],
  },
  confrontation: {
    id: 'confrontation', archetype: 'confrontation', spec: SCENES.confrontation, setting: 'fight',
    endLine: 'Whatever happens next, you both know where you stand.',
    cast: ['partner'],
    intro: 'You have the clues. You have the receipts. Ten actions, then the moment of truth: accuse them, or trust them.',
    finale: 'verdict',
    pool: {
      family: false,
      challenges: [
        {
          by: 'partner', id: 'deflect',
          text: '"Why are you looking at me like that? Who have you been talking to?"',
          expects: ['check', 'share-true'], bonus: { suspicion: 6 }, penalty: { suspicion: -4 },
          goodText: 'You stay calm and ask exactly what you mean to ask. Their answer takes a beat too long.',
          badText: 'You get flustered and back down. They relax, visibly.',
        },
        {
          by: 'partner', id: 'turn-it',
          text: '"And what about YOUR secrets? Hm?"',
          expects: ['share-true'], bonus: { loveThem: 3 }, penalty: { loveThem: -3 },
          goodText: 'You own your part first. It changes the whole conversation.',
          badText: 'You dodge. Now it is about you.',
        },
        {
          by: 'partner', id: 'tears',
          text: 'They start to cry. Real or not, you can\'t tell.',
          expects: ['ask-theirs', 'check', 'defer'], bonus: { suspicion: 4, loveYou: 2 }, penalty: { loveYou: -2 },
          goodText: 'You wait, and you ask, gently. What comes out is the truth, or close to it.',
          badText: 'You comfort them and drop the subject. The subject stays dropped.',
        },
      ],
      ambient: [{ by: 'partner', text: 'checks their phone. Then turns it face down.', deltas: { suspicion: 2 } }],
    },
    hidden: ['hold-hands', 'show-off', 'share-yours', 'flirt', 'inside-joke'],
  },
};

/** A move that is out of turn in this scene: an automatic offense, or null. */
export function forbiddenMove(def: SceneDef, move: Move, target: string): MoveResult | null {
  const f = def.forbidden;
  if (!f || !f.moves.includes(move) || f.except.includes(target as CastMember)) return null;
  const family = def.cast.filter((c) => !f.except.includes(c) && c !== 'partner');
  return { ok: true, outcome: 'offend', text: f.text, deltas: { standing: Object.fromEntries(family.map((c) => [c, -5])) } };
}

/** Did the scene earn its reward? familyAvg = average standing with the family. */
export function earnedReward(def: SceneDef, honored: number, already: { etiquettes: string[]; friends: number }, familyAvg = 50): { etiquette?: string; friend?: string; approval?: boolean } {
  const r = def.reward;
  if (!r || honored < r.needHonored) return {};
  if (r.needFamily && familyAvg < r.needFamily) return {};
  if (r.approval) return { approval: true };
  if (r.etiquette && !already.etiquettes.includes(r.etiquette)) return { etiquette: r.etiquette };
  if (r.friend && already.friends === 0) return { friend: r.friend };
  return {};
}
