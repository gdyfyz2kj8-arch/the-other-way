import { makeRng } from './rng';
import type { Region } from './faces';
import { isCountry, REGION_OF } from './country';
import { hasWvs, drawValues, drawPosition } from './wvs';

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
  region: Region;
  /** Where this person sits on the values map (Welzel secular / emancipative, 0–1), drawn from their country's WVS spread. */
  position?: { sec: number; emc: number };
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
  mexico: {
    f: ['Guadalupe', 'Ximena', 'Daniela', 'Fernanda', 'Valeria', 'Lucía', 'Camila', 'Itzel', 'Rocío', 'Paola', 'Mariana', 'Araceli'],
    m: ['José Luis', 'Alejandro', 'Emiliano', 'Diego', 'Juan Carlos', 'Santiago', 'Rodrigo', 'Iván', 'Mateo', 'Ricardo', 'Arturo', 'Leonardo'],
  },
  japan: {
    f: ['Yui', 'Haruka', 'Aoi', 'Sakura', 'Mei', 'Rin', 'Yuki', 'Misaki', 'Nanami', 'Ayaka', 'Hana', 'Kaede'],
    m: ['Haruto', 'Ren', 'Sota', 'Daiki', 'Kenji', 'Takumi', 'Yuto', 'Riku', 'Shota', 'Kaito', 'Hiroshi', 'Kenta'],
  },
  egypt: {
    f: ['Nour', 'Mariam', 'Salma', 'Yasmin', 'Farida', 'Habiba', 'Malak', 'Laila', 'Rania', 'Dina', 'Aya', 'Shaimaa'],
    m: ['Ahmed', 'Mohamed', 'Omar', 'Youssef', 'Karim', 'Mostafa', 'Khaled', 'Tarek', 'Amr', 'Hassan', 'Mahmoud', 'Ziad'],
  },
  philippines: {
    f: ['Angelica', 'Kristine', 'Joy', 'Princess', 'Rowena', 'Jasmine', 'Mae', 'Lovely', 'Cherry', 'Grace', 'Bea', 'Rosalie'],
    m: ['Jun', 'Mark', 'Paolo', 'Jerome', 'Rommel', 'Arnel', 'Jomar', 'Christian', 'Carlo', 'Ramil', 'Joel', 'Ronaldo'],
  },
  vietnam: {
    f: ['Linh', 'Trang', 'Mai', 'Hương', 'Ngọc', 'Thảo', 'Hà', 'Lan', 'Vy', 'Anh', 'Phương', 'Hằng'],
    m: ['Minh', 'Tuấn', 'Hùng', 'Dũng', 'Nam', 'Huy', 'Long', 'Quang', 'Đức', 'Khoa', 'Bảo', 'Thắng'],
  },
};
const TOWNS: Record<string, string[]> = {
  ethiopia: ['Addis Ababa', 'Bahir Dar', 'Gondar', 'Hawassa', 'Adama', 'Mekele'],
  mexico: ['Mexico City', 'Guadalajara', 'Puebla', 'Oaxaca', 'Monterrey', 'Mérida', 'Querétaro'],
  japan: ['Tokyo', 'Osaka', 'Nagoya', 'Sapporo', 'Fukuoka', 'Kyoto', 'Sendai'],
  egypt: ['Cairo', 'Alexandria', 'Giza', 'Luxor', 'Mansoura', 'Tanta', 'Aswan'],
  philippines: ['Manila', 'Quezon City', 'Cebu', 'Davao', 'Iloilo', 'Baguio', 'Angeles'],
  vietnam: ['Hà Nội', 'Hồ Chí Minh City', 'Đà Nẵng', 'Hải Phòng', 'Huế', 'Cần Thơ', 'Nha Trang'],
};
const HOMETOWNS = ['Tulsa, OK', 'Boise, ID', 'Mobile, AL', 'Reno, NV', 'Akron, OH', 'Fresno, CA', 'Sandy, UT', 'El Paso, TX', 'Duluth, MN', 'Macon, GA'];

export const MOTIVE_WEIGHTS: [Motive, number][] = [
  ['sincere', 58], ['visa', 12], ['money', 12], ['family-pressured', 10], ['secret-past', 8],
];

export function generateCharacter(seed: number, gender: Gender, country: string): Character {
  const r = makeRng(seed * 31 + (gender === 'f' ? 3 : 5));
  const pool = NAMES[country] ?? NAMES.us;
  // Values come from the person's own country in the World Values Survey (a separate stream, so names and faces stay stable).
  const vr = makeRng(seed * 97 + 11);
  const values = hasWvs(country) ? drawValues(country, vr) : (r.shuffle(VALUES).slice(0, 3) as [Value, Value, Value]);
  const traits = r.shuffle(TRAITS).slice(0, 2) as [Trait, Trait];
  return {
    seed,
    name: r.pick(pool[gender]),
    gender,
    age: r.int(24, 52),
    hometown: country === 'us' ? r.pick(HOMETOWNS) : r.pick(TOWNS[country] ?? TOWNS.ethiopia),
    values,
    traits,
    money: country === 'us' ? r.int(6, 80) * 1000 : r.int(1, 12) * 1000,
    pride: r.int(20, 80) + (traits.includes('Proud') ? 15 : 0),
    faceSeed: r.int(1, 2 ** 30),
    region: isCountry(country) ? REGION_OF[country] : 'any',
    ...(hasWvs(country) ? { position: drawPosition(country, vr) } : {}),
  };
}

export function generatePartner(seed: number, gender: Gender, country: string): Partner {
  const base = generateCharacter(seed, gender, country);
  const r = makeRng(seed * 131 + 17);
  return { ...base, motive: r.weighted(MOTIVE_WEIGHTS) };
}
