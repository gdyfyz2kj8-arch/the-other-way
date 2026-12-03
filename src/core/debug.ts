import { isCountry, type CountryId } from './country';
import { generateCharacter, type Gender } from './characters';
import { meetFriend } from './friends';
import { pack } from '../data/packs';
import { session } from '../game';
import { newGame, type GameState } from './state';

/** Week 53 is the Tell-All (the map sends you there once the week is past 52). */
export const WEEK_MIN = 1;
export const WEEK_MAX = 53;

/** The late scenes, in the week each one is actually open. */
export const LATE_WEEKS = [
  { week: 4, label: '4', scene: 'elders' },
  { week: 6, label: '6', scene: 'fight' },
  { week: 12, label: '12', scene: 'wedding' },
  { week: 53, label: '53', scene: 'tell-all' },
] as const;

export interface DebugQuery {
  /** Clamped week, or null when `week` is missing or not a number. */
  week: number | null;
  /** A known country. Unknown or missing values fall back to Ethiopia. */
  country: CountryId;
  /** Finite seed, or null when `seed` is missing or not a number. */
  seed: number | null;
  /** True for `debug=1` (also `true` / `yes`). */
  panel: boolean;
}

const clampMeter = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function clampWeek(n: number): number {
  if (!Number.isFinite(n)) return WEEK_MIN;
  return Math.min(WEEK_MAX, Math.max(WEEK_MIN, Math.round(n)));
}

/** Keep seeds in the range the RNG already uses for a normal run. */
export function normalizeSeed(n: number): number {
  if (!Number.isFinite(n)) return 1;
  const t = Math.trunc(Math.abs(n));
  if (t === 0) return 1;
  return t > 0x7fffffff ? (t % 0x7fffffff) || 1 : t;
}

function numeric(raw: string | null): number | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Read `?week=&country=&seed=&debug=` from a search string (with or without the leading ?). */
export function parseDebugQuery(search: string): DebugQuery {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const week = numeric(q.get('week'));
  const seed = numeric(q.get('seed'));
  const countryRaw = (q.get('country') ?? '').trim().toLowerCase();
  const debugRaw = (q.get('debug') ?? '').trim().toLowerCase();
  return {
    week: week == null ? null : clampWeek(week),
    country: isCountry(countryRaw) ? countryRaw : 'ethiopia',
    seed: seed == null ? null : normalizeSeed(seed),
    panel: debugRaw === '1' || debugRaw === 'true' || debugRaw === 'yes',
  };
}

export function currentSearch(): string {
  try {
    return globalThis.location?.search ?? '';
  } catch {
    return '';
  }
}

export function debugQuery(): DebugQuery {
  return parseDebugQuery(currentSearch());
}

/** The corner panel: on for `?debug=1`, and whenever this run was seeded from the URL. */
export function showDebugPanel(): boolean {
  return debugQuery().panel || session.debug;
}

/**
 * A fresh run parked at `week`, with the relationship and the story flags a
 * careful player would already have. Same seed, same people.
 * Does not touch localStorage.
 */
export function seedDebugRun(opts: { week: number; country?: string | null; seed?: number | null }): GameState {
  const country: CountryId = opts.country && isCountry(opts.country) ? opts.country : 'ethiopia';
  const seed = opts.seed == null ? 1 : normalizeSeed(opts.seed);
  const week = clampWeek(opts.week);
  const gender: Gender = seed % 2 === 0 ? 'f' : 'm';
  const st = newGame(seed, generateCharacter(seed, gender, 'us'), undefined, country);
  applyProgress(st, week);
  return st;
}

/**
 * How far a typical run has got by this week.
 * The scene that opens *this* week is still open: approval lands after week 4,
 * the first fight after week 6, the wedding after week 12.
 */
function applyProgress(st: GameState, week: number): void {
  st.week = week;
  const p = pack(st.country);
  const weeks = week - 1;

  if (week >= 5) st.flags.approved = true;

  let fights = 0;
  let nextFight = 6;
  while (nextFight < week) {
    fights += 1;
    nextFight = 6 + 4 * fights;
  }
  if (fights > 0) st.flags.fights = fights;

  if (week >= 13 && st.flags.approved && fights > 0) st.flags.married = true;
  if (week > 52) {
    st.flags.approved = true;
    st.flags.fights = Math.max(fights, 1);
    st.flags.married = true;
  }

  for (const h of p.holidays) {
    if (h.week < week) st.flags[`holiday:${h.id}`] = true;
  }

  // The fast's first week still asks. Later weeks assume they kept it.
  if (p.fast && week > p.fast.from) {
    const span = p.fast.to - p.fast.from + 1;
    const kept = Math.min(span, week - p.fast.from);
    st.flags.fasting = true;
    st.flags.fastWeeks = kept;
    if (week > p.fast.to || kept >= Math.max(2, Math.ceil(span * 0.75))) st.flags.fasted = true;
  }

  if (week > 1) {
    st.meters.loveYou = clampMeter(52 + Math.min(24, weeks * 2));
    st.meters.loveThem = clampMeter(50 + Math.min(22, weeks * 1.7));
    st.meters.spirit = clampMeter(70 - Math.floor(weeks / 8));
    st.meters.language = clampMeter(Math.min(70, 5 + weeks * 1.5));
    st.meters.suspicion = st.flags.married ? 55 : clampMeter(Math.min(30, 10 + Math.floor(weeks / 6)));
    const lift = Math.min(28, weeks * 2);
    for (const id of Object.keys(st.standing)) st.standing[id] = clampMeter(st.standing[id] + lift);
    const known = Math.min(p.lang.words.length, 1 + Math.floor(weeks / 4));
    st.phrasebook = p.lang.words.slice(0, known).map((w) => w.id);
    if (week >= 8) st.friends = [meetFriend(st.seed + 17, 'the market', st.country)];
  }

  if (st.flags.approved) st.log.push({ week: 4, kind: 'approved', text: 'The elders agreed the match', weight: 9 });
  if (fights > 0) st.log.push({ week: 6, kind: 'big-fight', text: 'A big fight happened before this week. This jump did not play it, so the outcome is not yours.', weight: 8 });
  if (st.flags.married) st.log.push({ week: 12, kind: 'married', text: `Married ${st.partner.name}`, weight: 9 });
}

/** Where a seeded run should open. Matches the check on the map. */
export function debugSceneFor(st: GameState): 'TellAll' | 'Explore' {
  if (st.week > 52 || st.meters.spirit <= 0 || st.flags.exposed) return 'TellAll';
  return 'Explore';
}

/**
 * Replace the live run with a seeded week. Stays in memory: nothing is written
 * to the real save. Keeps the current cast when there is already a run.
 */
export function jumpDebugRun(week: number, from: GameState | null = session.state): GameState {
  const q = debugQuery();
  const st = seedDebugRun({
    week,
    country: from?.country ?? q.country,
    seed: from?.seed ?? q.seed,
  });
  session.state = st;
  session.debug = true;
  session.saveWarning = false;
  return st;
}
