import type { SceneDef } from './scenes';
import type { Challenge } from '../core/counter';
import type { Value } from '../core/characters';
import type { Word } from '../core/language';
import type { CountryId } from '../core/country';
import type { CutLine } from '../core/interrupt';

/**
 * Everything that makes a country itself. The engine is shared; a pack fills
 * the same slots (family meal, hospitality ritual, market, elders' negotiation,
 * big fight, wedding, confrontation, holidays) with its own customs, people,
 * words and jokes. A coffee ceremony in Addis and a tea ceremony in Kyoto
 * occupy the same slot and mean very different things.
 */
export type CoreSceneId = 'dinner' | 'coffee' | 'market' | 'shimagle' | 'fight' | 'wedding' | 'confrontation';

export type FightBasis = 'gender' | 'family' | 'faith' | 'children';

export interface Holiday { id: string; name: string; week: number; when: string; blurb: string; scene: SceneDef }

export interface Hotspot { tile: [number, number]; scene: CoreSceneId | 'holiday' }

export interface CountryPack {
  id: CountryId;
  name: string; // "Ethiopia"
  city: string; // "Addis Ababa"
  airport: string; // "Bole"
  /** The national colors, for bunting and banners. */
  colors: [number, number, number];
  /** How the three relatives are introduced ("grandfather", "lola", "noko (uncle)"). */
  roles: { mother: string; elder: string; brother: string };
  /** The borrowed elder who speaks for you at the negotiation. */
  advocate: { title: (name: string) => string; label: string };
  lang: {
    name: string; // "Amharic"
    move: string; // button label: "Try Amharic"
    words: Word[];
    mistranslations: { said: string; told: string }[];
    softenings: string[];
    /** Mixed-language phrases a couple can coin together. */
    insidePhrases: string[];
  };
  /** Little words that make generic lines local. Used as {city}, {foreigner}… */
  flavor: {
    foreigner: string; // what kids shout at you: "ferenji!", "gringo!"
    staple: string; // the thing passed around the table
    secretTown: string; // where the partner's secret past lives
    exportBiz: string; // the cousin's "sure thing"
    community: string; // the wholesome mutual-aid group
    wiseFigure: string; // whose wisdom the hidden ending honors
    papers: string; // what the papers are written in
  };
  arrival: (partner: string) => string;
  /** Family-dinner challenges: being fed by hand, the elder's story, the money question. */
  family: { feed: Challenge; story: Challenge; moneyQ: Challenge; translate: string };
  /**
   * Lines the partner says when they cut into a conversation. The question and
   * the three replies are shared; these are only their words. See interrupt.ts.
   */
  cuts: CutLine[];
  scenes: Record<CoreSceneId, SceneDef>;
  holidays: Holiday[];
  /** Etiquettes that warn you off this country's taboo topics. */
  tabooEtiquettes: string[];
  fast?: { from: number; to: number; name: string; prompt: (partner: string) => string; yes: string; no: string; etiquette: string };
  season?: { from: number; to: number; arrives: string; lonely: string };
  /** One-off notes at the start of particular weeks. */
  notes: Record<number, string>;
  /** Big-fight topics. `basis` is the WVS dimension behind it: the bigger the gap with the US, the sooner it comes up. */
  fights: Record<string, { title: string; setup: (partner: string) => string; value: Value[]; basis: FightBasis }>;
  wise: { title: string; verdicts: string[] };
  tellall: { welcome: string; flightHome: string; holiday: string };
  map: { grid: number[][]; hotspots: Hotspot[]; palette: Record<number, number>; start: [number, number]; partnerTile: [number, number]; name: string };
  /** Stings particular to this country, merged with the shared ones. */
  stings?: Record<string, string[]>;
}

/** Fill {city}, {foreigner}, {lang}… in shared text with this country's words. */
export function fill(text: string, p: CountryPack): string {
  return text
    .replace(/\{city\}/g, p.city)
    .replace(/\{airport\}/g, p.airport)
    .replace(/\{lang\}/g, p.lang.name)
    .replace(/\{country\}/g, p.name)
    .replace(/\{(foreigner|staple|secretTown|exportBiz|community|wiseFigure|papers)\}/g, (_, k: keyof CountryPack['flavor']) => p.flavor[k]);
}

/** The holiday this week: an exact match first, else one within a week either side that isn't celebrated yet. */
export function holidayThisWeek(p: CountryPack, week: number, flags: Record<string, unknown> = {}): Holiday | null {
  const exact = p.holidays.find((h) => h.week === week && !flags[`holiday:${h.id}`]);
  if (exact) return exact;
  return p.holidays.find((h) => Math.abs(h.week - week) <= 1 && !flags[`holiday:${h.id}`]) ?? null;
}
export const nextHoliday = (p: CountryPack, week: number) => p.holidays.find((h) => h.week > week) ?? null;
export const isFasting = (p: CountryPack, week: number) => !!p.fast && week >= p.fast.from && week <= p.fast.to;
export const inSeason = (p: CountryPack, week: number) => !!p.season && week >= p.season.from && week <= p.season.to;

/** Any scene by id: a core slot or one of this country's holidays. */
export function sceneDef(p: CountryPack, id: string): SceneDef {
  return (p.scenes as Record<string, SceneDef>)[id] ?? p.holidays.find((h) => h.id === id)!.scene;
}

/** Every scene a pack has, core slots and holidays, by id. */
export const allScenes = (p: CountryPack): Record<string, SceneDef> => ({
  ...p.scenes,
  ...Object.fromEntries(p.holidays.map((h) => [h.id, h.scene])),
});
