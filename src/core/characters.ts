import { makeRng } from './rng';

export type Gender = 'f' | 'm';
export type Value =
  | 'Honesty' | 'Independence' | 'Faith' | 'Family' | 'Ambition' | 'Adventure'
  | 'Loyalty' | 'Tradition' | 'Generosity' | 'Freedom' | 'Humor' | 'Respect';
export type Trait =
  | 'Charming' | 'Stubborn' | 'Anxious' | 'Witty' | 'Romantic' | 'Proud'
  | 'Shy' | 'Bold' | 'Jealous' | 'Patient' | 'Clumsy' | 'Frugal' | 'Flashy';
export type Motive = 'sincere' | 'visa' | 'money' | 'family-pressured' | 'secret-past';

export const VALUES: Value[] = ['Honesty', 'Independence', 'Faith', 'Family', 'Ambition', 'Adventure', 'Loyalty', 'Tradition', 'Generosity', 'Freedom', 'Humor', 'Respect'];
export const TRAITS: Trait[] = ['Charming', 'Stubborn', 'Anxious', 'Witty', 'Romantic', 'Proud', 'Shy', 'Bold', 'Jealous', 'Patient', 'Clumsy', 'Frugal', 'Flashy'];

export interface Character {
  seed: number;
  name: string;
  gender: Gender;
  age: number;
  hometown: string;
  values: [Value, Value, Value];
  traits: [Trait, Trait];
  money: number;
  pride: number; // 0–100, hidden
  faceSeed: number;
  region: 'any' | 'east-africa';
}

export interface Partner extends Character {
  motive: Motive;
}

// Invented-name pools. No names of real cast members.
const NAMES: Record<string, Record<Gender, string[]>> = {
  us: {
    f: ['Kayla', 'Brittney', 'Megan', 'Tasha', 'Lauren', 'Ashley', 'Jolene', 'Maria', 'Dana', 'Renee', 'Courtney', 'Hope'],
    m: ['Tyler', 'Brandon', 'Kevin', 'Marcus', 'Dale', 'Travis', 'Jordan', 'Luis', 'Chad', 'Wes', 'Darnell', 'Rick'],
  },
  ethiopia: {
    f: ['Selam', 'Hana', 'Meron', 'Tigist', 'Bethlehem', 'Liya', 'Rahel', 'Saba', 'Mahlet', 'Eden', 'Tsion', 'Hiwot'],
    m: ['Dawit', 'Abel', 'Yonas', 'Biruk', 'Henok', 'Tewodros', 'Samuel', 'Kaleab', 'Natnael', 'Mikias', 'Yared', 'Ermias'],
  },
};
const HOMETOWNS = ['Tulsa, OK', 'Boise, ID', 'Mobile, AL', 'Reno, NV', 'Akron, OH', 'Fresno, CA', 'Sandy, UT', 'El Paso, TX', 'Duluth, MN', 'Macon, GA'];
const ET_TOWNS = ['Addis Ababa', 'Bahir Dar', 'Gondar', 'Hawassa', 'Adama', 'Mekele'];

export const MOTIVE_WEIGHTS: [Motive, number][] = [
  ['sincere', 58], ['visa', 12], ['money', 12], ['family-pressured', 10], ['secret-past', 8],
];

export function generateCharacter(seed: number, gender: Gender, country: string): Character {
  const r = makeRng(seed * 31 + (gender === 'f' ? 3 : 5));
  const pool = NAMES[country] ?? NAMES.us;
  const values = r.shuffle(VALUES).slice(0, 3) as [Value, Value, Value];
  const traits = r.shuffle(TRAITS).slice(0, 2) as [Trait, Trait];
  return {
    seed,
    name: r.pick(pool[gender]),
    gender,
    age: r.int(24, 52),
    hometown: country === 'us' ? r.pick(HOMETOWNS) : r.pick(ET_TOWNS),
    values,
    traits,
    money: country === 'us' ? r.int(6, 80) * 1000 : r.int(1, 12) * 1000,
    pride: r.int(20, 80) + (traits.includes('Proud') ? 15 : 0),
    faceSeed: r.int(1, 2 ** 30),
    region: country === 'ethiopia' ? 'east-africa' : 'any',
  };
}

export function generatePartner(seed: number, gender: Gender, country: string): Partner {
  const base = generateCharacter(seed, gender, country);
  const r = makeRng(seed * 131 + 17);
  return { ...base, motive: r.weighted(MOTIVE_WEIGHTS) };
}
