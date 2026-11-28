import { makeRng, type Rng } from '../rng';
import type { GameState, LogEntry } from '../state';
import type { Ending } from '../endings';
import { ENDINGS } from '../endings';
import { pickMoments } from './prompt';

export interface TellAllLine {
  speaker: 'HOST' | 'YOU' | 'PARTNER' | 'FAMILY' | 'AUDIENCE' | 'VERDICT';
  text: string;
}

type Ctx = { you: string; them: string; mom: string; bro: string };
type Tpl = (m: LogEntry, c: Ctx) => TellAllLine[];

const v = <T,>(r: Rng, ...opts: T[]) => r.pick(opts);

/** How the show handles each kind of moment. Several variants each. */
function forKind(m: LogEntry, c: Ctx, r: Rng): TellAllLine[] {
  const w = `Week ${m.week}`;
  const T: Record<string, Tpl[]> = {
    'hidden-blunder': [
      () => [{ speaker: 'HOST', text: `${w}. ${c.you}, you thought this went great. Let's roll the tape.` }, { speaker: 'AUDIENCE', text: '(groans)' }, { speaker: 'FAMILY', text: `We still talk about it at dinner.` }],
      () => [{ speaker: 'HOST', text: `${w}: "${m.text}" Did anyone tell you?` }, { speaker: 'YOU', text: 'Nobody told me anything!' }, { speaker: 'PARTNER', text: 'We were being polite.' }],
    ],
    'secret-caught': [
      () => [{ speaker: 'HOST', text: `${w}. ${m.text}. ${c.you}, the audience wants to hear it from you.` }, { speaker: 'AUDIENCE', text: '(gasps)' }, { speaker: 'PARTNER', text: 'I found out from a phone notification. A PHONE NOTIFICATION.' }],
    ],
    'secret-confessed': [
      () => [{ speaker: 'HOST', text: `${w}, you came clean: ${m.text}.` }, { speaker: 'PARTNER', text: 'At least I heard it from you.' }, { speaker: 'AUDIENCE', text: '(applause, some confused)' }],
    ],
    'big-fight': [
      () => [{ speaker: 'HOST', text: `${w}, the big fight. ${m.text}.` }, { speaker: 'PARTNER', text: v(r, 'I remember every word.', 'We were up until four.', 'I was right, for the record.') }, { speaker: 'YOU', text: v(r, 'We were BOTH right.', 'I still think about that night.', 'No comment.') }],
    ],
    scheme: [
      () => [{ speaker: 'HOST', text: `${w}. "${m.text}." ${c.them}, explain this one.` }, { speaker: 'PARTNER', text: v(r, 'It was for the family.', 'It was a business opportunity!', 'Everyone does this.') }, { speaker: 'AUDIENCE', text: '(murmuring)' }],
    ],
    approved: [
      () => [{ speaker: 'HOST', text: `${w}: the elders said yes.` }, { speaker: 'FAMILY', text: `${c.mom} cried. ${c.bro} pretended he didn't.` }],
    ],
    etiquette: [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text.toLowerCase()}.` }, { speaker: 'FAMILY', text: v(r, 'We were impressed. A little.', 'Grandfather noticed. He notices everything.') }],
    ],
    friend: [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}. A life of your own in Addis.` }, { speaker: 'PARTNER', text: v(r, 'I was a little jealous, honestly.', 'Good. You needed someone besides me.') }],
    ],
    'inside-phrase': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}. Say it for us.` }, { speaker: 'YOU', text: `"${m.text.match(/"(.+)"/)?.[1] ?? 'our thing'}."` }, { speaker: 'PARTNER', text: '(laughs, covers face)' }, { speaker: 'AUDIENCE', text: '(awws)' }],
    ],
    'value-broken': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}. Was that really you?` }, { speaker: 'YOU', text: 'No. It wasn\'t.' }],
    ],
    lecturing: [
      () => [{ speaker: 'HOST', text: `${w}. ${m.text}` }, { speaker: 'FAMILY', text: `We know about Thanksgiving now. All of it.` }, { speaker: 'AUDIENCE', text: '(laughter)' }],
    ],
  };
  const pool = T[m.kind];
  if (pool) return v(r, ...pool)(m, c);
  return [{ speaker: 'HOST', text: `${w}: ${m.text}.` }, { speaker: v<'PARTNER' | 'FAMILY'>(r, 'PARTNER', 'FAMILY'), text: v(r, 'I remember that.', 'That was a whole thing.', 'We don\'t talk about that week.') }];
}

const REVEAL: Record<GameState['partner']['motive'], (c: Ctx) => TellAllLine[]> = {
  sincere: (c) => [{ speaker: 'HOST', text: `${c.them}, the question everyone asks. Was it ever about the money? The visa?` }, { speaker: 'PARTNER', text: 'No. It was always just about you.' }, { speaker: 'AUDIENCE', text: '(awws)' }],
  money: (c) => [{ speaker: 'HOST', text: `${c.them}. The coffee business. The papers. Was any of it real?` }, { speaker: 'PARTNER', text: '…The coffee was real.' }, { speaker: 'AUDIENCE', text: '(gasps)' }],
  visa: (c) => [{ speaker: 'HOST', text: `${c.them}, we have your embassy appointment history. Eleven appointments.` }, { speaker: 'PARTNER', text: 'I love America. And you! Both. Mostly.' }, { speaker: 'AUDIENCE', text: '(booing)' }],
  'family-pressured': (c) => [{ speaker: 'HOST', text: `${c.them}, whose idea was this marriage?` }, { speaker: 'PARTNER', text: `…My mother's. But I chose to stay.` }, { speaker: 'FAMILY', text: `${c.mom} looks at the floor.` }],
  'secret-past': (c) => [{ speaker: 'HOST', text: `${c.them}. Bahir Dar. Tell her about Bahir Dar.` }, { speaker: 'PARTNER', text: 'I should have told you on day one.' }, { speaker: 'AUDIENCE', text: '(gasps)' }],
};

const VERDICT: Record<Ending, string[]> = {
  'true-love': ['Against every odd, every aunt and every fasting season: it was real.', 'Two cultures, one ridiculous, wonderful marriage.'],
  'technically-married': ['Still married. Considerably poorer. Technically, a win.', 'You made it to week 52. Your bank account did not.'],
  'good-on-paper': ['A good person, a fair marriage, and a lot of polite dinners. Nobody did anything wrong. That was sort of the problem.', 'You survived the year. You never quite let each other in.'],
  'lost-myself': ['You kept the marriage and misplaced yourself somewhere around week 20.', 'Loved, married, and a stranger in the mirror.'],
  'wise-as-sheba': ['You saw through it, kept your dignity, and walked away richer in wisdom. The Queen of Sheba would approve.', 'Not the love story you came for. The one you needed.'],
  'flight-home': ['A window seat, a long flight, and a lot to think about.', 'Some love stories end at Bole Airport. This one did.'],
};

/** A full Tell-All script written from the run's own log, with no AI needed. */
export function libraryTellAll(st: GameState, ending: Ending, seed: number): TellAllLine[] {
  const r = makeRng(seed * 7 + st.seed);
  const c: Ctx = {
    you: st.player.name, them: st.partner.name,
    mom: st.relatives.find((x) => x.role === 'mother')?.name ?? 'his mother',
    bro: st.relatives.find((x) => x.role === 'brother')?.name ?? 'the brother',
  };
  const lines: TellAllLine[] = [
    { speaker: 'HOST', text: v(r, `Welcome back to the Tell-All. ${c.you} and ${c.them}, fifty-two weeks in Addis Ababa.`, `Tonight: ${c.you}, ${c.them}, and one very long year.`) },
    { speaker: 'AUDIENCE', text: '(applause)' },
  ];
  for (const m of pickMoments(st.log.filter((e) => e.kind !== 'counter' && e.kind !== 'move'), 8, 4)) lines.push(...forKind(m, c, r));
  lines.push(...REVEAL[st.partner.motive](c));
  lines.push({ speaker: 'HOST', text: `And ${c.bro}… did you know?` }, { speaker: 'FAMILY', text: v(r, 'I always know.', 'I tried to tell you at the very first dinner.', 'Why do you think I kept asking about house prices?') });
  lines.push({ speaker: 'HOST', text: `The verdict: ${ENDINGS[ending].title}.` });
  lines.push({ speaker: 'VERDICT', text: v(r, ...VERDICT[ending]) });
  return lines;
}
