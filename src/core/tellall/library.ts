import { makeRng, type Rng } from '../rng';
import type { GameState, LogEntry } from '../state';
import type { Ending } from '../endings';
import { endingTitle } from '../endings';
import { packOf } from '../../data/packs';
import { fill } from '../../data/pack';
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
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}. A life of your own in {city}.` }, { speaker: 'PARTNER', text: v(r, 'I was a little jealous, honestly.', 'Good. You needed someone besides me.') }],
    ],
    'inside-phrase': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}. Say it for us.` }, { speaker: 'YOU', text: `"${m.text.match(/"(.+)"/)?.[1] ?? 'our thing'}."` }, { speaker: 'PARTNER', text: '(laughs, covers face)' }, { speaker: 'AUDIENCE', text: '(awws)' }],
    ],
    'value-broken': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}. Was that really you?` }, { speaker: 'YOU', text: 'No. It wasn\'t.' }],
    ],
    confessional: [
      () => {
        const [kind, moment, line] = m.text.split('|');
        const react: Record<string, TellAllLine[]> = {
          honest: [{ speaker: 'PARTNER', text: v(r, 'I didn\'t know you felt that way. Why didn\'t you just tell ME?', 'That\'s the one that made me cry, at home, watching it.') }, { speaker: 'AUDIENCE', text: '(awws)' }],
          spin: [{ speaker: 'FAMILY', text: v(r, 'A strategy. We still call you "the strategist."', 'Nobody believed that. Not even the camera guy.') }, { speaker: 'AUDIENCE', text: '(laughter)' }],
          roast: [{ speaker: 'PARTNER', text: v(r, 'Wow. Okay. On NATIONAL television.', 'My mother watched that. My MOTHER.') }, { speaker: 'AUDIENCE', text: '(oohs)' }],
        };
        return [{ speaker: 'HOST', text: `Let's play your confessional from week ${m.week}, about "${moment}".` }, { speaker: 'YOU', text: `(on tape) "${line}"` }, ...(react[kind] ?? [])];
      },
    ],
    'cold-war': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text.toLowerCase()}. How long did it last?` }, { speaker: 'YOU', text: v(r, 'Not long. Three weeks. Maybe four.', 'I don\'t want to talk about it.') }, { speaker: 'FAMILY', text: 'We had to pass messages through the cousin. For weeks.' }, { speaker: 'AUDIENCE', text: '(laughter)' }],
    ],
    'cold-war-ended': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text.toLowerCase()}.` }, { speaker: 'PARTNER', text: /first/.test(m.text) ? 'You went first. I noticed. I always notice.' : 'Nobody apologized. We just started talking again. That\'s a family tradition.' }],
    ],
    rivalry: [
      () => [{ speaker: 'HOST', text: `${w}. ${m.text}. Is that true, ${c.mom}?` }, { speaker: 'FAMILY', text: v(r, 'I keep a list. You are on it.', 'Some of us noticed who got the first cup.') }, { speaker: 'AUDIENCE', text: '(oohs)' }],
    ],
    sabotage: [
      () => [{ speaker: 'HOST', text: `${w}. ${c.bro}, you set ${c.you} up. On purpose?` }, { speaker: 'FAMILY', text: `(${c.bro}) Every time. It was the best entertainment of my year.` }, { speaker: 'YOU', text: 'I KNEW it.' }],
    ],
    'mistranslation-caught': [
      () => [{ speaker: 'HOST', text: `${w}. A friend translated something for you. ${c.them}, you told ${c.you} the family said something else.` }, { speaker: 'HOST', text: `${m.text}.` }, { speaker: 'PARTNER', text: 'I was… protecting you. From the details.' }, { speaker: 'AUDIENCE', text: '(gasps)' }],
    ],
    'word-blunder': [
      () => [{ speaker: 'HOST', text: `${w}. Your {lang}. Let's hear it: ${m.text}` }, { speaker: 'FAMILY', text: v(r, 'We tell this story at every holiday now.', 'Grandfather has asked us to play the tape at his funeral.') }, { speaker: 'AUDIENCE', text: '(howling)' }],
    ],
    'tellall-bombshell': [
      () => [{ speaker: 'HOST', text: `${c.you}, before the verdict, our producers found something. ${m.text.replace('The host reveals ', 'We know about ').replace(' on live TV', '')}.` }, { speaker: 'PARTNER', text: 'WHAT?' }, { speaker: 'AUDIENCE', text: '(screaming)' }],
    ],
    'accusation-failed': [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}` }, { speaker: 'YOU', text: 'I knew something was wrong. I just couldn\'t prove it.' }],
    ],
    holiday: [
      () => [{ speaker: 'HOST', text: `${w}: ${m.text}.` }, { speaker: 'FAMILY', text: v(r, '{holidayLine}', 'You were a mess. You were happy. We have photos.') }],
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
  money: (c) => [{ speaker: 'HOST', text: `${c.them}. The {exportBiz}. The papers. Was any of it real?` }, { speaker: 'PARTNER', text: '…Some of it. Parts. A little.' }, { speaker: 'AUDIENCE', text: '(gasps)' }],
  visa: (c) => [{ speaker: 'HOST', text: `${c.them}, we have your embassy appointment history. Eleven appointments.` }, { speaker: 'PARTNER', text: 'I love America. And you! Both. Mostly.' }, { speaker: 'AUDIENCE', text: '(booing)' }],
  'family-pressured': (c) => [{ speaker: 'HOST', text: `${c.them}, whose idea was this marriage?` }, { speaker: 'PARTNER', text: `…My mother's. But I chose to stay.` }, { speaker: 'FAMILY', text: `${c.mom} looks at the floor.` }],
  'secret-past': (c) => [{ speaker: 'HOST', text: `${c.them}. {secretTown}. Tell us about {secretTown}.` }, { speaker: 'PARTNER', text: 'I should have told you on day one.' }, { speaker: 'AUDIENCE', text: '(gasps)' }],
};

const VERDICT: Record<Exclude<Ending, 'wise-as-sheba'>, string[]> = {
  'true-love': ['Against every odd, every aunt and every holiday: it was real.', 'Two cultures, one ridiculous, wonderful marriage.'],
  'technically-married': ['Still married. Considerably poorer. Technically, a win.', 'You made it to week 52. Your bank account did not.'],
  'good-on-paper': ['A good person, a fair marriage, and a lot of polite dinners. Nobody did anything wrong. That was sort of the problem.', 'You survived the year. You never quite let each other in.'],
  'lost-myself': ['You kept the marriage and misplaced yourself somewhere around week 20.', 'Loved, married, and a stranger in the mirror.'],
  'flight-home': ['A window seat, a long flight, and a lot to think about.', '{flightHome}'],
};

/** A full Tell-All script written from the run's own log, with no AI needed. */
export function libraryTellAll(st: GameState, ending: Ending, seed: number): TellAllLine[] {
  const r = makeRng(seed * 7 + st.seed);
  const p = packOf(st);
  const c: Ctx = {
    you: st.player.name, them: st.partner.name,
    mom: st.relatives.find((x) => x.role === 'mother')?.name ?? 'his mother',
    bro: st.relatives.find((x) => x.role === 'brother')?.name ?? 'the brother',
  };
  const lines: TellAllLine[] = [
    { speaker: 'HOST', text: v(r, `Welcome back to the Tell-All. ${c.you} and ${c.them}, ${p.tellall.welcome}.`, `Tonight: ${c.you}, ${c.them}, and one very long year.`) },
    { speaker: 'AUDIENCE', text: '(applause)' },
  ];
  for (const m of pickMoments(st.log.filter((e) => e.kind !== 'counter' && e.kind !== 'move'), 8, 4)) lines.push(...forKind(m, c, r));
  lines.push(...REVEAL[st.partner.motive](c));
  lines.push({ speaker: 'HOST', text: `And ${c.bro}… did you know?` }, { speaker: 'FAMILY', text: v(r, 'I always know.', 'I tried to tell you at the very first dinner.', 'Why do you think I kept asking about house prices?') });
  lines.push({ speaker: 'HOST', text: `The verdict: ${endingTitle(ending, st.country)}.` });
  lines.push({ speaker: 'VERDICT', text: v(r, ...(ending === 'wise-as-sheba' ? p.wise.verdicts : VERDICT[ending])) });
  // Speak this country's words.
  return lines.map((l) => ({ ...l, text: fill(l.text, p).replace('{holidayLine}', p.tellall.holiday).replace('{flightHome}', p.tellall.flightHome) }));
}
