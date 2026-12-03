import { makeRng, type Rng } from '../rng';
import type { GameState, LogEntry } from '../state';
import type { Ending } from '../endings';
import { endingTitle } from '../endings';
import { packOf } from '../../data/packs';
import { fill, type CountryPack } from '../../data/pack';
import { pickMoments } from './prompt';
import { voiceId, pad2 } from '../voice/id';
import { needsAName, tidy } from '../voice/speech';

export interface TellAllLine {
  speaker: 'HOST' | 'YOU' | 'PARTNER' | 'FAMILY' | 'AUDIENCE' | 'VERDICT';
  text: string;
  /** Stable id for a recording of this template. */
  voiceId?: string;
  /** False when the line embeds a run log or a rolled name. */
  recordable?: boolean;
}

export interface TellAllRow {
  speaker: string;
  key: string;
  text: string;
  needsName: boolean;
  dynamic: boolean;
}

type Speaker = TellAllLine['speaker'];

interface BeatLine {
  key: string;
  speaker: Speaker;
  alts: string[];
}

interface Ctx {
  you: string; them: string; mom: string; bro: string;
  week: string; n: string; log: string; inside: string; tape: string;
  moment: string; bombshell: string; title: string;
}

const ROLE: Record<Speaker, string> = {
  HOST: 'host', YOU: 'you', PARTNER: 'partner', FAMILY: 'family', AUDIENCE: 'audience', VERDICT: 'verdict',
};

const BLANK: Ctx = {
  you: '', them: '', mom: '', bro: '', week: '', n: '', log: '', inside: '', tape: '', moment: '', bombshell: '', title: '',
};

function fillTpl(tpl: string, c: Ctx, pack: CountryPack): string {
  return fill(tpl, pack)
    .replaceAll('{you}', c.you).replaceAll('{them}', c.them).replaceAll('{mom}', c.mom).replaceAll('{bro}', c.bro)
    .replaceAll('{week}', c.week).replaceAll('{n}', c.n).replaceAll('{log}', c.log).replaceAll('{loglower}', c.log.toLowerCase())
    .replaceAll('{inside}', c.inside).replaceAll('{tape}', c.tape).replaceAll('{moment}', c.moment)
    .replaceAll('{bombshell}', c.bombshell).replaceAll('{title}', c.title).replaceAll('{welcome}', pack.tellall.welcome)
    .replaceAll('{holidayLine}', pack.tellall.holiday).replaceAll('{flightHome}', pack.tellall.flightHome);
}

const DYNAMIC = /\{(week|n|log|loglower|inside|tape|bombshell|moment)\}/;
const NAMES = /\{(you|them|mom|bro|name)\}/;

function analyze(alt: string, pack: CountryPack): { text: string; needsName: boolean; dynamic: boolean } {
  const dynamic = DYNAMIC.test(alt);
  const hadName = NAMES.test(alt);
  if (!dynamic && !hadName) return { text: tidy(fillTpl(alt, BLANK, pack)), needsName: false, dynamic: false };
  const stripped = alt.replace(/\{(week|n|log|loglower|inside|tape|bombshell|moment|you|them|mom|bro|name)\}/g, '');
  const text = tidy(fillTpl(stripped, BLANK, pack));
  return { text, needsName: needsAName(hadName, text), dynamic };
}

function speak(pack: CountryPack, line: BeatLine, altIndex: number, text: string, recordable: boolean): TellAllLine {
  const key = line.alts.length > 1 ? `${line.key}-${pad2(altIndex + 1)}` : line.key;
  return { speaker: line.speaker, text, voiceId: voiceId(pack.id, 'tellall', ROLE[line.speaker], key), recordable };
}

/** One rng draw when the line has alternates. A single alternate does not draw. */
function renderLine(r: Rng, line: BeatLine, c: Ctx, pack: CountryPack, always = false): TellAllLine {
  const index = line.alts.length > 1 || always ? Math.floor(r.next() * line.alts.length) : 0;
  const alt = line.alts[index] ?? line.alts[0];
  const info = analyze(alt, pack);
  return speak(pack, line, index, fillTpl(alt, c, pack), !info.dynamic && !info.needsName);
}

function renderPool(r: Rng, variants: BeatLine[][], c: Ctx, pack: CountryPack): TellAllLine[] {
  const variant = variants[Math.floor(r.next() * variants.length)] ?? variants[0];
  return variant.map((line) => renderLine(r, line, c, pack));
}

function rowsFrom(line: BeatLine, pack: CountryPack): TellAllRow[] {
  return line.alts.map((alt, i) => {
    const info = analyze(alt, pack);
    const key = line.alts.length > 1 ? `${line.key}-${pad2(i + 1)}` : line.key;
    return { speaker: ROLE[line.speaker], key, text: info.text, needsName: info.needsName, dynamic: info.dynamic };
  });
}

const L = (key: string, speaker: Speaker, ...alts: string[]): BeatLine => ({ key, speaker, alts });

const MOMENTS: Record<string, BeatLine[][]> = {
  'hidden-blunder': [
    [
      L('hidden-blunder-a-host', 'HOST', '{week}. {you}, you thought this went great. Let\'s roll the tape.'),
      L('hidden-blunder-a-groan', 'AUDIENCE', '(groans)'),
      L('hidden-blunder-a-family', 'FAMILY', 'We still talk about it at dinner.'),
    ],
    [
      L('hidden-blunder-b-host', 'HOST', '{week}: "{log}" Did anyone tell you?'),
      L('hidden-blunder-b-you', 'YOU', 'Nobody told me anything!'),
      L('hidden-blunder-b-partner', 'PARTNER', 'We were being polite.'),
    ],
  ],
  'secret-caught': [[
    L('secret-caught-host', 'HOST', '{week}. {log}. {you}, the audience wants to hear it from you.'),
    L('secret-caught-gasp', 'AUDIENCE', '(gasps)'),
    L('secret-caught-partner', 'PARTNER', 'I found out from a phone notification. A PHONE NOTIFICATION.'),
  ]],
  'secret-confessed': [[
    L('secret-confessed-host', 'HOST', '{week}, you came clean: {log}.'),
    L('secret-confessed-partner', 'PARTNER', 'At least I heard it from you.'),
    L('secret-confessed-applause', 'AUDIENCE', '(applause, some confused)'),
  ]],
  'big-fight': [[
    L('big-fight-host', 'HOST', '{week}, the big fight. {log}.'),
    L('big-fight-partner', 'PARTNER', 'I remember every word.', 'We were up until four.', 'I was right, for the record.'),
    L('big-fight-you', 'YOU', 'We were BOTH right.', 'I still think about that night.', 'No comment.'),
  ]],
  scheme: [[
    L('scheme-host', 'HOST', '{week}. "{log}." {them}, explain this one.'),
    L('scheme-partner', 'PARTNER', 'It was for the family.', 'It was a business opportunity!', 'Everyone does this.'),
    L('scheme-murmur', 'AUDIENCE', '(murmuring)'),
  ]],
  approved: [[
    L('approved-host', 'HOST', '{week}: the elders said yes.'),
    L('approved-family', 'FAMILY', '{mom} cried. {bro} pretended he didn\'t.'),
  ]],
  etiquette: [[
    L('etiquette-host', 'HOST', '{week}: {loglower}.'),
    L('etiquette-family', 'FAMILY', 'We were impressed. A little.', 'Grandfather noticed. He notices everything.'),
  ]],
  friend: [[
    L('friend-host', 'HOST', '{week}: {log}. A life of your own in {city}.'),
    L('friend-partner', 'PARTNER', 'I was a little jealous, honestly.', 'Good. You needed someone besides me.'),
  ]],
  'inside-phrase': [[
    L('inside-host', 'HOST', '{week}: {log}. Say it for us.'),
    L('inside-you', 'YOU', '"{inside}".'),
    L('inside-partner', 'PARTNER', '(laughs, covers face)'),
    L('inside-aww', 'AUDIENCE', '(awws)'),
  ]],
  'value-broken': [[
    L('value-broken-host', 'HOST', '{week}: {log}. Was that really you?'),
    L('value-broken-you', 'YOU', 'No. It wasn\'t.'),
  ]],
  'cold-war': [[
    L('cold-war-host', 'HOST', '{week}: {loglower}. How long did it last?'),
    L('cold-war-you', 'YOU', 'Not long. Three weeks. Maybe four.', 'I don\'t want to talk about it.'),
    L('cold-war-family', 'FAMILY', 'We had to pass messages through the cousin. For weeks.'),
    L('cold-war-laugh', 'AUDIENCE', '(laughter)'),
  ]],
  rivalry: [[
    L('rivalry-host', 'HOST', '{week}. {log}. Is that true, {mom}?'),
    L('rivalry-family', 'FAMILY', 'I keep a list. You are on it.', 'Some of us noticed who got the first cup.'),
    L('rivalry-ooh', 'AUDIENCE', '(oohs)'),
  ]],
  sabotage: [[
    L('sabotage-host', 'HOST', '{week}. {bro}, you set {you} up. On purpose?'),
    L('sabotage-family', 'FAMILY', '({bro}) Every time. It was the best entertainment of my year.'),
    L('sabotage-you', 'YOU', 'I KNEW it.'),
  ]],
  'mistranslation-caught': [[
    L('mistranslation-host', 'HOST', '{week}. A friend translated something for you. {them}, you told {you} the family said something else.'),
    L('mistranslation-log', 'HOST', '{log}.'),
    L('mistranslation-partner', 'PARTNER', 'I was… protecting you. From the details.'),
    L('mistranslation-gasp', 'AUDIENCE', '(gasps)'),
  ]],
  'word-blunder': [[
    L('word-blunder-host', 'HOST', '{week}. Your {lang}. Let\'s hear it: {log}'),
    L('word-blunder-family', 'FAMILY', 'We tell this story at every holiday now.', 'Grandfather has asked us to play the tape at his funeral.'),
    L('word-howl', 'AUDIENCE', '(howling)'),
  ]],
  'tellall-bombshell': [[
    L('bombshell-host', 'HOST', '{you}, before the verdict, our producers found something. {bombshell}.'),
    L('bombshell-partner', 'PARTNER', 'WHAT?'),
    L('bombshell-scream', 'AUDIENCE', '(screaming)'),
  ]],
  'accusation-failed': [[
    L('accusation-host', 'HOST', '{week}: {log}'),
    L('accusation-you', 'YOU', 'I knew something was wrong. I just couldn\'t prove it.'),
  ]],
  holiday: [[
    L('holiday-host', 'HOST', '{week}: {log}.'),
    L('holiday-family', 'FAMILY', '{holidayLine}', 'You were a mess. You were happy. We have photos.'),
  ]],
  lecturing: [[
    L('lecturing-host', 'HOST', '{week}. {log}'),
    L('lecturing-family', 'FAMILY', 'We know about Thanksgiving now. All of it.'),
    L('lecturing-laugh', 'AUDIENCE', '(laughter)'),
  ]],
};

const CONFESS_HEAD: BeatLine[] = [
  L('confess-host', 'HOST', 'Let\'s play your confessional from week {n}, about "{moment}".'),
  L('confess-tape', 'YOU', '(on tape) "{tape}"'),
];

const CONFESS: Record<string, BeatLine[]> = {
  honest: [
    L('confess-honest-partner', 'PARTNER', 'I didn\'t know you felt that way. Why didn\'t you just tell ME?', 'That\'s the one that made me cry, at home, watching it.'),
    L('confess-honest-aww', 'AUDIENCE', '(awws)'),
  ],
  spin: [
    L('confess-spin-family', 'FAMILY', 'A strategy. We still call you "the strategist."', 'Nobody believed that. Not even the camera guy.'),
    L('confess-spin-laugh', 'AUDIENCE', '(laughter)'),
  ],
  roast: [
    L('confess-roast-partner', 'PARTNER', 'Wow. Okay. On NATIONAL television.', 'My mother watched that. My MOTHER.'),
    L('confess-roast-ooh', 'AUDIENCE', '(oohs)'),
  ],
};

const COLD_END_HOST = L('cold-war-ended-host', 'HOST', '{week}: {loglower}.');
const COLD_END = [
  L('cold-war-ended-first', 'PARTNER', 'You went first. I noticed. I always notice.'),
  L('cold-war-ended-thaw', 'PARTNER', 'Nobody apologized. We just started talking again. That\'s a family tradition.'),
];

const DEFAULT_HOST = L('default-host', 'HOST', '{week}: {log}.');
const DEFAULT_TEXTS = ['I remember that.', 'That was a whole thing.', 'We don\'t talk about that week.'];

const WELCOME_HOST = L('welcome-host', 'HOST',
  'Welcome back to the Tell-All. {you} and {them}, {welcome}.',
  'Tonight: {you}, {them}, and one very long year.');
const WELCOME_APPLAUSE = L('welcome-applause', 'AUDIENCE', '(applause)');

const REVEAL: Record<GameState['partner']['motive'], BeatLine[]> = {
  sincere: [
    L('reveal-sincere-host', 'HOST', '{them}, the question everyone asks. Was it ever about the money? The visa?'),
    L('reveal-sincere-partner', 'PARTNER', 'No. It was always just about you.'),
    L('reveal-sincere-aww', 'AUDIENCE', '(awws)'),
  ],
  money: [
    L('reveal-money-host', 'HOST', '{them}. The {exportBiz}. The papers. Was any of it real?'),
    L('reveal-money-partner', 'PARTNER', '…Some of it. Parts. A little.'),
    L('reveal-money-gasp', 'AUDIENCE', '(gasps)'),
  ],
  visa: [
    L('reveal-visa-host', 'HOST', '{them}, we have your embassy appointment history. Eleven appointments.'),
    L('reveal-visa-partner', 'PARTNER', 'I love America. And you! Both. Mostly.'),
    L('reveal-visa-boo', 'AUDIENCE', '(booing)'),
  ],
  'family-pressured': [
    L('reveal-pressured-host', 'HOST', '{them}, whose idea was this marriage?'),
    L('reveal-pressured-partner', 'PARTNER', '…My mother\'s. But I chose to stay.'),
    L('reveal-pressured-family', 'FAMILY', '{mom} looks at the floor.'),
  ],
  'secret-past': [
    L('reveal-past-host', 'HOST', '{them}. {secretTown}. Tell us about {secretTown}.'),
    L('reveal-past-partner', 'PARTNER', 'I should have told you on day one.'),
    L('reveal-past-gasp', 'AUDIENCE', '(gasps)'),
  ],
};

const BROTHER_ASK = L('brother-ask', 'HOST', 'And {bro}… did you know?');
const BROTHER_KNEW = L('brother-knew', 'FAMILY', 'I always know.', 'I tried to tell you at the very first dinner.', 'Why do you think I kept asking about house prices?');

const VERDICT: Record<Exclude<Ending, 'wise-as-sheba'>, string[]> = {
  'true-love': ['Against every odd, every aunt and every holiday: it was real.', 'Two cultures, one ridiculous, wonderful marriage.'],
  'technically-married': ['Still married. Considerably poorer. Technically, a win.', 'You made it to week 52. Your bank account did not.'],
  'good-on-paper': ['A good person, a fair marriage, and a lot of polite dinners. Nobody did anything wrong. That was sort of the problem.', 'You survived the year. You never quite let each other in.'],
  'lost-myself': ['You kept the marriage and misplaced yourself somewhere around week 20.', 'Loved, married, and a stranger in the mirror.'],
  'flight-home': ['A window seat, a long flight, and a lot to think about.', '{flightHome}'],
};

const ENDINGS: Ending[] = ['true-love', 'good-on-paper', 'technically-married', 'lost-myself', 'wise-as-sheba', 'flight-home'];

function verdictAlts(pack: CountryPack, ending: Ending): string[] {
  return ending === 'wise-as-sheba' ? pack.wise.verdicts : VERDICT[ending];
}

/** Strip leftover machine tags so a Tell-All line never says "(wants-in)". */
export function publicLog(text: string): string {
  return text
    .replace(/\s*\((?:wants-in|family-crisis|embraced|shaken)\)/g, '')
    .replace(/\bwants-in\b/g, 'they wanted in')
    .replace(/\bfamily-crisis\b/g, 'the family found out')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function momentCtx(base: Ctx, m: LogEntry): Ctx {
  const ctx: Ctx = {
    ...base,
    week: `Week ${m.week}`,
    n: String(m.week),
    log: publicLog(m.text),
    inside: m.text.match(/"(.+)"/)?.[1] ?? 'our thing',
    bombshell: m.text.replace('The host reveals ', 'We know about ').replace(' on live TV', ''),
  };
  if (m.kind === 'confessional') {
    const [, moment, tape] = m.text.split('|');
    ctx.moment = moment ?? '';
    ctx.tape = tape ?? '';
  }
  return ctx;
}

function renderConfessional(r: Rng, c: Ctx, pack: CountryPack): TellAllLine[] {
  r.next(); // the original picks this one variant before building it
  const kind = c.log.split('|')[0] ?? '';
  return [...CONFESS_HEAD, ...(CONFESS[kind] ?? [])].map((line) => renderLine(r, line, c, pack));
}

function renderColdEnd(r: Rng, c: Ctx, pack: CountryPack): TellAllLine[] {
  r.next();
  const host = renderLine(r, COLD_END_HOST, c, pack);
  const first = /first/.test(c.log);
  return [host, renderLine(r, first ? COLD_END[0] : COLD_END[1], c, pack)];
}

function renderDefault(r: Rng, c: Ctx, pack: CountryPack): TellAllLine[] {
  const host = renderLine(r, DEFAULT_HOST, c, pack);
  const speakers: Speaker[] = ['PARTNER', 'FAMILY'];
  const si = Math.floor(r.next() * speakers.length);
  const ti = Math.floor(r.next() * DEFAULT_TEXTS.length);
  const speaker = speakers[si];
  const line = L(`default-${ROLE[speaker]}`, speaker, ...DEFAULT_TEXTS);
  return [host, speak(pack, line, ti, DEFAULT_TEXTS[ti], true)];
}

/** A full Tell-All script from the run's own log. Same words as the handwritten library. */
export function libraryTellAll(st: GameState, ending: Ending, seed: number): TellAllLine[] {
  const r = makeRng(seed * 7 + st.seed);
  const pack = packOf(st);
  const base: Ctx = {
    ...BLANK,
    you: st.player.name,
    them: st.partner.name,
    mom: st.relatives.find((x) => x.role === 'mother')?.name ?? 'his mother',
    bro: st.relatives.find((x) => x.role === 'brother')?.name ?? 'the brother',
    title: endingTitle(ending, st.country),
  };
  const lines: TellAllLine[] = [
    renderLine(r, WELCOME_HOST, base, pack),
    renderLine(r, WELCOME_APPLAUSE, base, pack),
  ];
  for (const m of pickMoments(st.log.filter((e) => e.kind !== 'counter' && e.kind !== 'move'), 8, 4)) {
    const c = momentCtx(base, m);
    if (m.kind === 'confessional') lines.push(...renderConfessional(r, c, pack));
    else if (m.kind === 'cold-war-ended') lines.push(...renderColdEnd(r, c, pack));
    else if (MOMENTS[m.kind]) lines.push(...renderPool(r, MOMENTS[m.kind], c, pack));
    else lines.push(...renderDefault(r, c, pack));
  }
  lines.push(...REVEAL[st.partner.motive].map((line) => renderLine(r, line, base, pack)));
  lines.push(renderLine(r, BROTHER_ASK, base, pack), renderLine(r, BROTHER_KNEW, base, pack));
  lines.push(speak(pack, L(`verdict-host-${ending}`, 'HOST', ''), 0, `The verdict: ${endingTitle(ending, st.country)}.`, true));
  const alts = verdictAlts(pack, ending);
  const vi = Math.floor(r.next() * alts.length);
  lines.push(speak(pack, L(`verdict-${ending}`, 'VERDICT', ...alts), vi, fillTpl(alts[vi] ?? '', base, pack), true));
  return lines;
}

function concrete(pack: CountryPack, speaker: string, key: string, text: string): TellAllRow {
  return { speaker, key, text: tidy(text), needsName: false, dynamic: false };
}

/** Every Tell-All template, so the manifest can list them once per country. */
export function tellAllRows(pack: CountryPack): TellAllRow[] {
  const rows: TellAllRow[] = [];
  const add = (line: BeatLine) => rows.push(...rowsFrom(line, pack));
  add(WELCOME_HOST);
  add(WELCOME_APPLAUSE);
  for (const variants of Object.values(MOMENTS)) for (const variant of variants) for (const line of variant) add(line);
  for (const line of CONFESS_HEAD) add(line);
  for (const lines of Object.values(CONFESS)) for (const line of lines) add(line);
  add(COLD_END_HOST);
  for (const line of COLD_END) add(line);
  add(DEFAULT_HOST);
  for (const speaker of ['partner', 'family'] as const) {
    DEFAULT_TEXTS.forEach((text, i) => rows.push(concrete(pack, speaker, `default-${speaker}-${pad2(i + 1)}`, text)));
  }
  for (const lines of Object.values(REVEAL)) for (const line of lines) add(line);
  add(BROTHER_ASK);
  add(BROTHER_KNEW);
  for (const ending of ENDINGS) {
    rows.push(concrete(pack, 'host', `verdict-host-${ending}`, `The verdict: ${endingTitle(ending, pack.id)}.`));
    verdictAlts(pack, ending).forEach((alt, i) => {
      const info = analyze(alt, pack);
      const key = verdictAlts(pack, ending).length > 1 ? `verdict-${ending}-${pad2(i + 1)}` : `verdict-${ending}`;
      rows.push({ speaker: 'verdict', key, text: info.text, needsName: info.needsName, dynamic: info.dynamic });
    });
  }
  return rows;
}
