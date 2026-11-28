import { BALANCE } from './balance';
import { makeRng } from './rng';
import { generateCharacter, generatePartner, type Character, type Gender, type Partner } from './characters';
import type { Friend } from './friends';
import { newSecret, type SecretState } from './secrets';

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
  country: 'ethiopia';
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
  log: LogEntry[];
  pos: { map: string; tile: [number, number] };
}

const other = (g: Gender): Gender => (g === 'f' ? 'm' : 'f');

export function newGame(seed: number, player: Character, partnerGender: Gender = other(player.gender)): GameState {
  const r = makeRng(seed);
  const partner = generatePartner(r.int(1, 2 ** 30), partnerGender, 'ethiopia');
  const roles: [RelativeRole, Gender][] = [['mother', 'f'], ['brother', 'm'], ['elder', 'm']];
  const taken = new Set([partner.name]);
  const relatives: Relative[] = roles.map(([role, g]) => {
    let c = generateCharacter(r.int(1, 2 ** 30), g, 'ethiopia');
    while (taken.has(c.name)) c = generateCharacter(r.int(1, 2 ** 30), g, 'ethiopia');
    taken.add(c.name);
    const age = role === 'mother' ? 48 + (c.age % 15) : role === 'elder' ? 66 + (c.age % 15) : 22 + (c.age % 12);
    return { ...c, age, id: role, role };
  });
  return {
    v: 1,
    seed,
    week: 1,
    country: 'ethiopia',
    player,
    partner,
    relatives,
    meters: { loveYou: BALANCE.startLove, loveThem: BALANCE.startLove, suspicion: 10, spirit: 70, language: 5 },
    standing: Object.fromEntries(relatives.map((x) => [x.id, 40])),
    etiquettes: [],
    insidePhrases: [],
    lingering: [],
    friends: [],
    secret: newSecret(player.seed),
    suspicionOfYou: 0,
    flags: {},
    log: [],
    pos: { map: 'compound', tile: [2, 8] },
  };
}
