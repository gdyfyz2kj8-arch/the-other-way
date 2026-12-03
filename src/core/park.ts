import type { Character } from './characters';
import type { Region } from './faces';
import { isCountry } from './country';
import { pack } from '../data/packs';
import { computeEnding, type Ending } from './endings';
import type { GameState } from './state';
import { DRAWN_CAP, LANTERN_CAP, SEATED_CAP } from '../art/finaleMap';

/**
 * The mushroom park (Mania): couples who made it, kept apart from the run
 * save so a new game does not wipe them. Key stays `otw.madeit.v1` — the
 * data is the same list of couples the wall was going to hold; only the
 * place they stand changed.
 */
export const PARK_KEY = 'otw.madeit.v1';
export const PARK_VERSION = 1;
const MAX_COUPLES = 48;

export type FinaleRoute = 'park' | 'split' | 'lost';

/**
 * Where the year sends them.
 * - park: they stay together and the year leaves them okay (True Love,
 *   Good on Paper). They walk into Mania and join the park.
 * - split: they break up (the Flight Home, or walking away from a scheme).
 *   They take each other's hands once more, let go, and each takes a maze.
 * - lost: the marriage is still on paper, and it is not okay (Technically
 *   Married, Lost Myself). They do not join the happy park, and they do
 *   not pretend to have split. They wade one maze together.
 */
export function finaleRoute(ending: Ending): FinaleRoute {
  if (ending === 'true-love' || ending === 'good-on-paper') return 'park';
  if (ending === 'flight-home' || ending === 'wise-as-sheba') return 'split';
  return 'lost';
}

const ENDING_LIST: readonly Ending[] = [
  'true-love', 'good-on-paper', 'technically-married', 'lost-myself', 'wise-as-sheba', 'flight-home',
];

export function isEnding(value: unknown): value is Ending {
  return typeof value === 'string' && (ENDING_LIST as readonly string[]).includes(value);
}

/** The ending the Tell-All already stored, or the one the meters earn. */
export function endingOf(st: GameState): Ending {
  return isEnding(st.flags.ending) ? st.flags.ending : computeEnding(st);
}

const REGIONS: readonly Region[] = [
  'any', 'east-africa', 'central-africa', 'mesoamerica', 'east-asia', 'north-africa', 'southeast-asia', 'mekong',
];

export interface ParkPortrait {
  name: string;
  gender: 'f' | 'm';
  faceSeed: number;
  region: Region;
}

export interface ParkCouple {
  id: string;
  at: number;
  /** The week they made it, 1–52. A run that rolls past week 52 still records 52. */
  week: number;
  country: string;
  ending: 'true-love' | 'good-on-paper';
  player: ParkPortrait;
  partner: ParkPortrait;
  line: string;
}

export interface ParkFile {
  v: 1;
  couples: ParkCouple[];
}

export interface Remembered {
  ending: Ending;
  route: FinaleRoute;
  couple: ParkCouple | null;
  /** False when this run was already on the park. */
  fresh: boolean;
  saved: boolean;
}

const empty = (): ParkFile => ({ v: PARK_VERSION, couples: [] });

const defaultStorage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export function placeName(country: string): string {
  const name = pack(country).name;
  return name.slice(0, 1).toUpperCase() + name.slice(1);
}

/** Week 53 is the Tell-All after a finished year, so the park says week 52. */
export function madeItWeek(week: number): number {
  if (!Number.isFinite(week)) return 52;
  const w = Math.round(week);
  if (w > 52) return 52;
  return Math.max(1, w);
}

const FALLBACK: Record<ParkCouple['ending'], string> = {
  'true-love': 'You stopped fighting it. That’s how you got here. You’re going to be okay.',
  'good-on-paper': 'A fair year, and you kept showing up. You’re going to be okay.',
};

/** A line from the run when they coined one, otherwise a plain closing line. */
export function closingLine(st: GameState, ending: ParkCouple['ending']): string {
  const phrases = (st.insidePhrases ?? []).filter((p): p is string => typeof p === 'string' && !!p.trim());
  const phrase = phrases[phrases.length - 1]?.replace(/\s+/g, ' ').trim().slice(0, 48);
  if (phrase) {
    return ending === 'true-love'
      ? `“${phrase}.” You went with it. You’re going to be okay.`
      : `“${phrase}.” You stayed. You’re going to be okay.`;
  }
  return FALLBACK[ending];
}

export function coupleKey(st: GameState): string {
  return [st.seed, st.player.seed, st.partner.seed, st.country].join(':');
}

function portrait(who: Character | undefined): ParkPortrait | null {
  if (!who || (who.gender !== 'f' && who.gender !== 'm')) return null;
  if (typeof who.name !== 'string' || !who.name.trim()) return null;
  if (!Number.isFinite(who.faceSeed)) return null;
  const region = (REGIONS as readonly string[]).includes(who.region) ? who.region : 'any';
  return { name: who.name.trim().slice(0, 40), gender: who.gender, faceSeed: who.faceSeed, region };
}

function asPortrait(value: unknown): ParkPortrait | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<ParkPortrait>;
  return portrait({
    name: typeof v.name === 'string' ? v.name : '',
    gender: v.gender === 'm' ? 'm' : v.gender === 'f' ? 'f' : 'f',
    faceSeed: typeof v.faceSeed === 'number' ? v.faceSeed : Number.NaN,
    region: (REGIONS as readonly string[]).includes(String(v.region)) ? v.region as Region : 'any',
  } as Character);
}

function asCouple(value: unknown): ParkCouple | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<ParkCouple>;
  if (v.ending !== 'true-love' && v.ending !== 'good-on-paper') return null;
  if (!isCountry(String(v.country ?? ''))) return null;
  const player = asPortrait(v.player);
  const partner = asPortrait(v.partner);
  if (!player || !partner) return null;
  // A blank gender on a broken entry should not invent a person. asPortrait
  // maps a missing gender to 'f' only when faceSeed and name are real; drop
  // entries whose gender was never a gender.
  if (!genderOk(v.player) || !genderOk(v.partner)) return null;
  const line = typeof v.line === 'string' ? v.line.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
  const id = typeof v.id === 'string' && v.id.trim()
    ? v.id.trim().slice(0, 80)
    : `${player.faceSeed}:${partner.faceSeed}:${v.country}`;
  return {
    id,
    at: typeof v.at === 'number' && Number.isFinite(v.at) ? v.at : 0,
    week: madeItWeek(typeof v.week === 'number' ? v.week : 52),
    country: String(v.country),
    ending: v.ending,
    player,
    partner,
    line: line || FALLBACK[v.ending],
  };
}

function genderOk(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const g = (value as { gender?: unknown }).gender;
  return g === 'f' || g === 'm';
}

export function loadPark(storage: Storage | undefined = defaultStorage()): ParkFile {
  try {
    const raw = storage?.getItem(PARK_KEY);
    if (!raw) return empty();
    const data = JSON.parse(raw) as { v?: unknown; couples?: unknown };
    if (!data || typeof data !== 'object') return empty();
    if (data.v !== undefined && data.v !== PARK_VERSION) return empty();
    if (!Array.isArray(data.couples)) return empty();
    const couples: ParkCouple[] = [];
    const seen = new Set<string>();
    for (const item of data.couples) {
      const couple = asCouple(item);
      if (!couple || seen.has(couple.id)) continue;
      seen.add(couple.id);
      couples.push(couple);
    }
    couples.sort((a, b) => a.at - b.at);
    return { v: PARK_VERSION, couples: couples.slice(-MAX_COUPLES) };
  } catch {
    return empty();
  }
}

function writePark(file: ParkFile, storage: Storage | undefined): boolean {
  try {
    if (!storage) return false;
    storage.setItem(PARK_KEY, JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

/**
 * Ending hook. A park ending adds the couple once. Anything else leaves the
 * park file alone. Safe to call again after a replay of the same run.
 */
/** 12 most recent sit. The next 24 are lantern pairs. The rest are only counted. */
export function parkCast(couples: ParkCouple[]) {
  const recent = [...couples].reverse();
  return {
    seated: recent.slice(0, SEATED_CAP),
    lanterns: recent.slice(SEATED_CAP, SEATED_CAP + LANTERN_CAP),
    more: Math.max(0, couples.length - DRAWN_CAP),
  };
}

export function rememberCouple(st: GameState, storage: Storage | undefined = defaultStorage()): Remembered {
  const ending = endingOf(st);
  const route = finaleRoute(ending);
  if (route !== 'park' || (ending !== 'true-love' && ending !== 'good-on-paper')) {
    return { ending, route, couple: null, fresh: false, saved: true };
  }
  const file = loadPark(storage);
  const id = coupleKey(st);
  const existing = file.couples.find((c) => c.id === id);
  if (existing) return { ending, route, couple: existing, fresh: false, saved: true };
  const player = portrait(st.player);
  const partner = portrait(st.partner);
  if (!player || !partner || !isCountry(st.country)) {
    return { ending, route, couple: null, fresh: false, saved: false };
  }
  const couple: ParkCouple = {
    id,
    at: Date.now(),
    week: madeItWeek(st.week),
    country: st.country,
    ending,
    player,
    partner,
    line: closingLine(st, ending),
  };
  file.couples.push(couple);
  if (file.couples.length > MAX_COUPLES) file.couples.splice(0, file.couples.length - MAX_COUPLES);
  return { ending, route, couple, fresh: true, saved: writePark(file, storage) };
}
