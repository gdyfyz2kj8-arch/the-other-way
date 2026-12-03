import type { SceneSpec } from '../core/scene';
import type { SceneDef } from './scenes';
import type { CountryPack, Hotspot } from './pack';

/** A scene's size and stakes: 6 actions for an everyday meal, 10 for a wedding. */
export const spec = (id: string, title: string, actions: number, stakes: SceneSpec['stakes'], isPublic: boolean): SceneSpec =>
  ({ id, title, actions, stakes, isPublic }) as SceneSpec;

/**
 * The big fight is about the couple, wherever they live, so it is shared.
 * Each country adds its own late-night details.
 */
export function fightScene(lang: string, ambient: string[]): SceneDef {
  return {
    id: 'fight', archetype: 'big-fight', spec: spec('bigFight', 'A big fight', 9, 'tense', false), setting: 'fight',
    endLine: 'It is very late. The fight is over, one way or another. Tomorrow, there will still be breakfast.',
    cast: ['partner'],
    intro: '',
    finale: 'conflict',
    pool: {
      family: false,
      challenges: [
        {
          by: 'partner', id: 'family-first',
          text: '“In my family, we help each other. That is what family IS. Why is that so hard for you?”',
          expects: ['share-true', 'ask-theirs'], bonus: { loveThem: 5 }, penalty: { loveThem: -5 },
          goodText: 'You tell them honestly what scares you about it, and ask what it means to them. Their shoulders drop a little.',
          badText: 'You argue the point. You are right, technically. It does not help at all.',
        },
        {
          by: 'partner', id: 'never-asked',
          text: '“You never even asked what I want. You just decided.”',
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
        { by: 'partner', text: `switches to ${lang}, mid-sentence, on the angriest part.`, deltas: { language: 1 } },
        ...ambient.map((text) => ({ by: 'partner', text, deltas: {} })),
      ],
    },
    hidden: ['hold-hands', 'show-off', 'share-yours'],
  };
}

/** The confrontation: ten actions, then accuse or trust. */
export function confrontationScene(): SceneDef {
  return {
    id: 'confrontation', archetype: 'confrontation', spec: spec('confrontation', 'The confrontation', 10, 'high', false), setting: 'fight',
    endLine: 'Whatever happens next, you both know where you stand. That is more than most people ever get.',
    cast: ['partner'],
    intro: 'You have the clues and the receipts, and it is only the two of you. Each of you wants to be believed. Tonight shows whether the love was built on trust or only on tact. Ten actions, then the moment of truth: accuse them, or trust them. Either can end well, if you are honest, and either can end badly, if you are only loud. You are still the person who flew across the world for this.',
    finale: 'verdict',
    pool: {
      family: false,
      challenges: [
        {
          by: 'partner', id: 'deflect', text: '“Why are you looking at me like that? Who have you been talking to?”',
          expects: ['check', 'share-true'], bonus: { suspicion: 6 }, penalty: { suspicion: -4 },
          goodText: 'You stay calm and ask exactly what you mean to ask. Their answer takes a beat too long.',
          badText: 'You get flustered and back down. They relax, visibly.',
        },
        {
          by: 'partner', id: 'turn-it', text: '“And what about YOUR secrets? Hm?”',
          expects: ['share-true'], bonus: { loveThem: 3 }, penalty: { loveThem: -3 },
          goodText: 'You own your part first. It changes the whole conversation.',
          badText: 'You dodge. Now it is about you.',
        },
        {
          by: 'partner', id: 'tears', text: 'They start to cry. Real or not, you can’t tell.',
          expects: ['ask-theirs', 'check', 'defer'], bonus: { suspicion: 4, loveYou: 2 }, penalty: { loveYou: -2 },
          goodText: 'You wait, and you ask, gently. What comes out is the truth, or close to it.',
          badText: 'You comfort them and drop the subject. The subject stays dropped.',
        },
      ],
      ambient: [{ by: 'partner', text: 'checks their phone. Then turns it face down.', deltas: { suspicion: 2 } }],
    },
    hidden: ['hold-hands', 'show-off', 'share-yours', 'flirt', 'inside-joke'],
  };
}

/**
 * Draw a map as text. Digits are tiles (1 blocks, everything else is walkable:
 * 0 ground, 2 doorway, 3 special floor, 4 grass, 5 gate). Letters are places:
 * D dinner, C hospitality ritual, M market, S elders, F fight, W wedding,
 * X confrontation, H holiday. Y is where you start, P where your partner waits.
 */
export function mapFrom(name: string, rows: string[], palette: Record<number, number>): CountryPack['map'] {
  const SLOT: Record<string, Hotspot['scene']> = { D: 'dinner', C: 'coffee', M: 'market', S: 'shimagle', F: 'fight', W: 'wedding', X: 'confrontation', H: 'holiday' };
  const hotspots: Hotspot[] = [];
  let start: [number, number] = [1, 1], partnerTile: [number, number] = [2, 2];
  const grid = rows.map((row, y) => [...row].map((ch, x) => {
    if (SLOT[ch]) { hotspots.push({ tile: [x, y], scene: SLOT[ch] }); return ch === 'C' ? 3 : ch === 'D' ? 2 : 0; }
    if (ch === 'Y') { start = [x, y]; return 0; }
    if (ch === 'P') { partnerTile = [x, y]; return 0; }
    return Number(ch);
  }));
  return { name, grid, hotspots, palette, start, partnerTile };
}

type Challenges = NonNullable<SceneDef['pool']['challenges']>;
/**
 * A holiday scene (a faith day or festival slot). `ambient` lines are "who|what they do",
 * with an optional "|love" to warm you up a little.
 */
export function holiday(id: string, title: string, actions: 7 | 8, setting: SceneDef['setting'], cast: SceneDef['cast'], intro: string, endLine: string,
  challenges: Challenges, extra: Partial<Omit<SceneDef, 'pool'>> & { ambient?: string[] } = {}): SceneDef {
  const { ambient = [], ...rest } = extra;
  return {
    id, archetype: 'faith-day', spec: spec(id, title, actions, actions === 8 ? 'tense' : 'everyday', true), setting, sets: `holiday:${id}`, endLine, cast, intro,
    pool: {
      family: false, challenges,
      ambient: ambient.map((a) => { const [by, text, warm] = a.split('|'); return { by, text, deltas: warm ? { loveYou: 2 } : {} }; }),
    },
    ...rest,
  };
}
