/**
 * Balance simulator: plays whole years headless with three kinds of player and
 * reports how the meters and endings come out.  Run: npm run sim [-- runs]
 */
import { newGame, type GameState } from '../src/core/state';
import { generateCharacter } from '../src/core/characters';
import { SceneRun, ALL_MOVES, NO_TARGET } from '../src/core/sceneRun';
import type { SceneId } from '../src/data/scenes';
import { pack } from '../src/data/packs';
import { sceneDef, isFasting } from '../src/data/pack';
import type { CountryId } from '../src/core/country';
import { availability } from '../src/core/calendar';
import { nextScheme, applySchemeChoice, type SchemeChoice } from '../src/core/scheme';
import { endWeek, reveal, curtainCall } from '../src/core/week';
import { computeEnding, type Ending } from '../src/core/endings';
import { makeRng, type Rng } from '../src/core/rng';
import type { Move } from '../src/core/social';
import type { ConflictStyle } from '../src/core/conflict';
import { BALANCE } from '../src/core/balance';
import type { ConfessionKind } from '../src/core/confessional';

export type Policy = 'spammer' | 'thoughtful' | 'random' | 'casual';

interface Pick { move: Move; target: string }

/** How each kind of player chooses a move. */
function choose(p: Policy, run: SceneRun, r: Rng): Pick {
  if (p === 'casual') return choose(r.next() < 0.6 ? 'thoughtful' : 'random', run, r);
  const moves = ALL_MOVES.filter((m) => !run.def.hidden?.includes(m) && (m !== 'inside-joke' || run.ctx.insidePhrases.length));
  const ids = run.ctx.actors.map((a) => a.id);
  const family = ids.filter((id) => !['partner', 'vendor', 'stranger', 'advocate'].includes(id));
  const partner = ids.includes('partner') ? 'partner' : ids[0];
  if (p === 'random') {
    const move = r.pick(moves);
    return { move, target: NO_TARGET.includes(move) ? ids[0] : r.pick(ids) };
  }
  if (p === 'spammer') {
    // Whatever paid best last time, forever.
    const move: Move = run.ctx.insidePhrases.length ? 'inside-joke' : 'flirt';
    return { move: r.next() < 0.3 ? 'defer' : move, target: r.next() < 0.3 && family.length ? r.pick(family) : partner };
  }
  // Thoughtful: answer the moment you were handed, spread attention, stay curious.
  if (run.challenge) {
    const move = run.challenge.expects.find((m) => moves.includes(m)) ?? 'ask-theirs';
    // A partner who cut in is the person you answer. Other challenges go to the family.
    const toPartner = run.challenge.id.startsWith('cut:') && ids.includes('partner');
    return { move, target: toPartner ? partner : family.length && move !== 'flirt' && move !== 'share-true' ? r.pick(family) : partner };
  }
  const options: Pick[] = [];
  for (const id of ids) {
    for (const move of ['ask-theirs', 'compliment', 'defer'] as Move[]) if (id !== 'partner') options.push({ move, target: id });
  }
  if (ids.includes('partner')) for (const move of ['share-true', 'ask-theirs', 'joke', 'compliment', 'inside-joke'] as Move[]) options.push({ move, target: 'partner' });
  if (run.st.phrasebook.length > 1) options.push({ move: 'speak', target: r.pick(ids) });
  // A cold war: go first.
  for (const id of ids) if (run.st.coldWars.some((c) => c.with === id)) return { move: 'share-true', target: id };
  const fresh = options.filter((o) => moves.includes(o.move) && !(run.ctx.used[`${o.move}:${o.target}`] >= 1));
  return r.pick(fresh.length ? fresh : options.filter((o) => moves.includes(o.move)));
}

function fightStyle(p: Policy, run: SceneRun, r: Rng): ConflictStyle {
  if (p === 'random' || (p === 'casual' && r.next() < 0.4)) return r.pick(['submission', 'compromise', 'obliteration', 'consensus'] as ConflictStyle[]);
  if (p === 'spammer') return 'submission';
  return run.vulnerability >= 2 ? 'consensus' : 'compromise';
}

function schemeChoice(p: Policy, r: Rng): SchemeChoice {
  if (p === 'random' || (p === 'casual' && r.next() < 0.4)) return r.pick(['comply', 'ask', 'refuse'] as SchemeChoice[]);
  if (p === 'spammer') return 'comply';
  return 'ask';
}

const STORY: SceneId[] = ['confrontation', 'wedding', 'fight', 'shimagle'];
const DAILY: SceneId[] = ['dinner', 'coffee', 'market'];

export interface RunResult {
  ending: Ending; motive: string; policy: Policy;
  love: Record<number, number>; // average love at checkpoint weeks
  maxedWeek: number | null; // first week both loves hit 95+
  coldWars: number; words: number; holidays: number; fasted: boolean; caughtTranslations: number; confessionals: number;
  approvedWeek: number | null; marriedWeek: number | null;
  spirit: number; drained: number; family: number; weeks: number;
}

export function simulate(seed: number, p: Policy, country: CountryId = 'ethiopia'): RunResult {
  const r = makeRng(seed * 13 + 7);
  const player = generateCharacter(seed, r.next() < 0.5 ? 'f' : 'm', 'usa');
  const st: GameState = newGame(seed, player, undefined, country);
  const cp = pack(country);
  const story = [...STORY, ...cp.holidays.map((h) => h.id)];
  const res: RunResult = { ending: 'flight-home', motive: st.partner.motive, policy: p, love: {}, maxedWeek: null, approvedWeek: null, marriedWeek: null, spirit: 0, drained: 0, family: 0, weeks: 0, coldWars: 0, words: 0, holidays: 0, fasted: false, caughtTranslations: 0, confessionals: 0 };
  let daily = 0;
  while (st.week <= 52 && st.meters.spirit > 0 && !st.flags.exposed) {
    const love = (st.meters.loveYou + st.meters.loveThem) / 2;
    for (const cp of [4, 12, 26, 52]) if (st.week >= cp && res.love[cp] === undefined) res.love[cp] = love;
    if (res.maxedWeek === null && st.meters.loveYou >= 95 && st.meters.loveThem >= 95) res.maxedWeek = st.week;

    if ((p === 'thoughtful' || (p === 'casual' && seed % 2 === 0)) && st.week === 10 && !st.secret.revealed) reveal(st, 'confess', r.next());
    if (st.week % 2 === 0 && st.flags.married) {
      const ev = nextScheme(st);
      if (ev) applySchemeChoice(st, ev, schemeChoice(p, r));
    }
    if (isFasting(cp, st.week) && st.flags.fasting === undefined) st.flags.fasting = p === 'thoughtful' || (p === 'casual' && r.next() < 0.5) || (p === 'random' && r.next() < 0.5);
    // One scene a week; the random player sometimes takes a quiet week.
    if (p === 'random' && r.next() < 0.15) { endWeek(st); continue; }
    let id = story.find((s) => availability(st, s).open && (s !== 'confrontation' || p !== 'spammer'));
    if (id === 'fight' && r.next() < 0.5) id = undefined; // fights aren't always that week
    if (!id) id = DAILY[daily++ % DAILY.length];
    const run = new SceneRun(st, sceneDef(cp, id), seed * 31 + st.week);
    let guard = 30;
    while (!run.over && guard-- > 0) {
      if (run.finaleDue && run.def.finale === 'conflict') { run.endFight(fightStyle(p, run, r)); break; }
      if (run.finaleDue && run.def.finale === 'verdict') { run.endVerdict(st.meters.suspicion >= (p === 'casual' ? 45 : 60)); break; }
      const pick = choose(p, run, r);
      if (run.play(pick.move, pick.target).ok) run.counter();
      else run.ctx.ap -= 1; // a refused move still costs the tap in the sim
    }
    const wasApproved = !!st.flags.approved, wasMarried = !!st.flags.married;
    run.finish();
    if (run.moment) {
      const kinds: ConfessionKind[] = ['honest', 'spin', 'roast'];
      run.confess(p === 'thoughtful' ? 'honest' : p === 'spammer' ? 'roast' : r.pick(kinds));
    }
    if (!wasApproved && st.flags.approved) res.approvedWeek = st.week - 1;
    if (!wasMarried && st.flags.married) res.marriedWeek = st.week - 1;
  }
  curtainCall(st);
  res.ending = computeEnding(st);
  res.spirit = st.meters.spirit;
  res.drained = Number(st.flags.drained ?? 0);
  const fam = Object.values(st.standing);
  res.family = fam.reduce((a, b) => a + b, 0) / fam.length;
  res.weeks = st.week - 1;
  res.coldWars = st.log.filter((e) => e.kind === 'cold-war').length;
  res.words = st.phrasebook.length;
  res.holidays = st.log.filter((e) => e.kind === 'holiday').length;
  res.fasted = !!st.flags.fasted;
  res.caughtTranslations = st.mistranslations.filter((m) => m.caught).length;
  res.confessionals = st.confessionals.length;
  if (!res.love[52]) res.love[52] = (st.meters.loveYou + st.meters.loveThem) / 2;
  return res;
}

const pct = (n: number, d: number) => `${Math.round((100 * n) / Math.max(1, d))}%`;
const avg = (ys: number[]) => { const xs = ys.filter((x) => typeof x === 'number' && !isNaN(x)); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : NaN; };
const med = (xs: number[]) => { const s = xs.filter((x) => x !== null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

export function report(runs = 600, country: CountryId = 'ethiopia') {
  const lines: string[] = [];
  for (const p of ['thoughtful', 'casual', 'random', 'spammer'] as Policy[]) {
    const rs = Array.from({ length: runs }, (_, i) => simulate(1000 + i, p, country));
    const sincere = rs.filter((x) => x.motive === 'sincere');
    const schemers = rs.filter((x) => x.motive !== 'sincere');
    const endings = (xs: RunResult[]) => Object.entries(xs.reduce<Record<string, number>>((a, x) => ((a[x.ending] = (a[x.ending] ?? 0) + 1), a), {}))
      .sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, xs.length)}`).join(', ');
    lines.push(`\n== ${p} (${runs} runs) ==`);
    lines.push(`love avg  wk4 ${avg(rs.map((x) => x.love[4]))} · wk12 ${avg(rs.map((x) => x.love[12]))} · wk26 ${avg(rs.map((x) => x.love[26]))} · wk52 ${avg(rs.map((x) => x.love[52]))}`);
    lines.push(`both loves 95+ at some point: ${pct(rs.filter((x) => x.maxedWeek !== null).length, runs)} (median week ${med(rs.map((x) => x.maxedWeek ?? NaN).filter((x) => !isNaN(x)))})`);
    lines.push(`approved ${pct(rs.filter((x) => x.approvedWeek).length, runs)} (median wk ${med(rs.map((x) => x.approvedWeek ?? NaN).filter((x) => !isNaN(x)))}) · married ${pct(rs.filter((x) => x.marriedWeek).length, runs)} (median wk ${med(rs.map((x) => x.marriedWeek ?? NaN).filter((x) => !isNaN(x)))})`);
    lines.push(`spirit end avg ${avg(rs.map((x) => x.spirit))} · family avg ${avg(rs.map((x) => x.family))} · schemers drained avg $${avg(schemers.map((x) => x.drained)).toLocaleString()}`);
    lines.push(`per run: cold wars ${(rs.reduce((a, x) => a + x.coldWars, 0) / runs).toFixed(1)} · words ${(rs.reduce((a, x) => a + x.words, 0) / runs).toFixed(1)} · holidays ${(rs.reduce((a, x) => a + x.holidays, 0) / runs).toFixed(1)} · confessionals ${(rs.reduce((a, x) => a + x.confessionals, 0) / runs).toFixed(1)} · fasted ${pct(rs.filter((x) => x.fasted).length, runs)} · translations caught ${(rs.reduce((a, x) => a + x.caughtTranslations, 0) / runs).toFixed(1)}`);
    lines.push(`sincere partner → ${endings(sincere)}`);
    lines.push(`scheming partner → ${endings(schemers)}`);
  }
  return lines.join('\n');
}

if (process.argv.includes('--old')) {
  // The rules before this balance pass, for comparison.
  Object.assign(BALANCE, { driftMarried: 0, startLove: 60, floor: 1, easyBelow: 100, driftPerWeek: 0, driftAbove: 101, driftApart: 0, repeatShare: 1, repeatFlatAt: 999 });
}
if (process.argv[1]?.endsWith('sim.ts')) {
  const country = (process.argv.find((a) => a.startsWith('--country='))?.slice(10) ?? 'ethiopia') as CountryId;
  console.log(`Country: ${country}`, report(Number(process.argv[2] ?? 600), country));
}
