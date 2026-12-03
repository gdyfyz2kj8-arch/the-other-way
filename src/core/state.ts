import type { CountryId } from './country';
import { pack } from '../data/packs';
import { rivalsFor } from './family';
import { BALANCE } from './balance';
import { foreignTrust, sameSexDisapproval } from './wvs';
import { makeRng } from './rng';
import { generateCharacter, generatePartner, type Character, type Gender, type Partner } from './characters';
import type { Friend } from './friends';
import type { FightOrigin, SouvenirMushroom } from './fightSmoke';
import { newSecret, type SecretState } from './secrets';
import type { SceneProgress } from './sceneProgress';

export type RelativeRole = 'mother' | 'brother' | 'elder';

export interface Relative extends Character {
  id: string;
  role: RelativeRole;
}

export interface LogEntry {
  week: number;
  kind: string; // e.g. 'move', 'value-broken', 'clue'
  text: string;
  weight: number; // how dramatic; the Tell-All picks the heaviest
}

export interface GameState {
  v: 1;
  seed: number;
  week: number; // 1..52
  country: CountryId;
  player: Character;
  partner: Partner;
  relatives: Relative[];
  meters: {
    loveYou: number; // your love for them, 0–100
    loveThem: number; // theirs for you, 0–100
    suspicion: number;
    spirit: number;
    language: number; // cultural competence experience, 0–100 (see competence.ts)
  };
  standing: Record<string, number>; // relative id -> 0–100
  etiquettes: string[];
  /** The couple's private mixed-language phrases ("ቆንጆ honey"). */
  insidePhrases: string[];
  /** Slow aftereffects, e.g. weeks of spirit drain after giving in on something big. */
  lingering: { spirit: number; weeksLeft: number; why: string }[];
  /** Friends outside the relationship. */
  friends: Friend[];
  /** The player's own hidden side hustle. */
  secret: SecretState;
  /** How much the partner doubts YOU (rises if you're caught hiding things). */
  suspicionOfYou: number;
  /** Story progress: approved (the elders said yes), fights (count), married… */
  flags: Record<string, boolean | number | string>;
  /**
   * Where the couple was standing when a fight carried them into a pocket.
   * Absent on old saves, and cleared once they snap back.
   */
  fightOrigin?: FightOrigin;
  /** One small mushroom left on a tile a fight started from. Old saves omit this. */
  souvenirs?: SouvenirMushroom[];
  log: LogEntry[];
  /** Two relatives who compete for your attention: warming to one cools the other. */
  rivals: [string, string];
  /** Proud people not speaking to you (or you to them). */
  coldWars: { with: string; weeksLeft: number; since: number }[];
  /** Talking-head interviews; they air every few weeks and get played back at the Tell-All. */
  confessionals: { week: number; moment: string; kind: 'honest' | 'spin' | 'roast'; line: string; aired: boolean }[];
  /** Words you know in the local language (ids from the country pack). */
  phrasebook: string[];
  /** Things the partner translated… creatively. A friend may catch them. */
  mistranslations: { week: number; said: string; told: string; caught: boolean }[];
  pos: { map: string; tile: [number, number] };
  /**
   * Set while a social scene is unfinished, so a reload can pick it up.
   * Missing on saves written before this field existed.
   */
  sceneProgress?: SceneProgress | null;
}

const other = (g: Gender): Gender => (g === 'f' ? 'm' : 'f');

export function newGame(seed: number, player: Character, partnerGender: Gender = other(player.gender), country: CountryId = 'ethiopia'): GameState {
  const r = makeRng(seed);
  const partner = generatePartner(r.int(1, 2 ** 30), partnerGender, country);
  const roles: [RelativeRole, Gender][] = [['mother', 'f'], ['brother', 'm'], ['elder', 'm']];
  const taken = new Set([partner.name]);
  const relatives: Relative[] = roles.map(([role, g]) => {
    let c = generateCharacter(r.int(1, 2 ** 30), g, country);
    while (taken.has(c.name)) c = generateCharacter(r.int(1, 2 ** 30), g, country);
    taken.add(c.name);
    const age = role === 'mother' ? 48 + (c.age % 15) : role === 'elder' ? 66 + (c.age % 15) : 22 + (c.age % 12);
    return { ...c, age, id: role, role };
  });
  // How the family first sees you: their country's trust in people of another nationality (WVS Q63),
  // and, for a same-sex couple, its disapproval of homosexuality (WVS Q22, Q182).
  const sameSex = partner.gender === player.gender;
  const start = Math.round(30 + 25 * foreignTrust(country) - (sameSex ? 25 * sameSexDisapproval(country) : 0));
  return {
    v: 1,
    seed,
    week: 1,
    country,
    player,
    partner,
    relatives,
    meters: { loveYou: BALANCE.startLove, loveThem: BALANCE.startLove, suspicion: 10, spirit: 70, language: 5 },
    standing: Object.fromEntries(relatives.map((x) => [x.id, start])),
    etiquettes: [],
    insidePhrases: [],
    lingering: [],
    friends: [],
    secret: newSecret(player.seed),
    suspicionOfYou: 0,
    flags: sameSex ? { sameSex: true } : {},
    log: [],
    rivals: rivalsFor(seed),
    coldWars: [],
    confessionals: [],
    phrasebook: [pack(country).lang.words[0].id],
    mistranslations: [],
    pos: { map: 'compound', tile: pack(country).map.start },
    sceneProgress: null,
  };
}
