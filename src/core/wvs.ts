import raw from '../data/wvs.json';
import type { Rng } from './rng';
import type { Value } from './characters';

/**
 * The World Values Survey layer. Every culture number in the game is derived
 * here from WVS Wave 7 (2017–2022) results by country, with the formula next to
 * it. Characters draw their values from their own country's real distributions,
 * so most grandfathers in Addis are devout, but not all of them, and nobody is
 * a national average.
 *
 * Source: Haerpfer et al. (eds.) 2024, World Values Survey: Round Seven,
 * Country-Pooled Datafile v6.0.0, doi:10.14281/18241.24. Aggregates only.
 */
type Scale = { mean: number; never: number };
type Index = { mean: number; sd: number };
export interface WvsCountry {
  [q: string]: number | Scale | Index | Record<string, number> | undefined;
}
interface WvsFile { meta: { source: string; labels: Record<string, string> }; countries: Record<string, WvsCountry> }
const DATA = raw as unknown as WvsFile;

export const WVS_SOURCE = DATA.meta.source;
export const WVS_LABELS = DATA.meta.labels;
/** The 20 countries of the culture database, all covered by WVS Wave 7. */
export const DATABASE = Object.keys(DATA.countries);

export const hasWvs = (c: string) => c in DATA.countries;
const country = (c: string): WvsCountry => DATA.countries[c] ?? DATA.countries.us;
/** A share (0–1) for a percentage item, or undefined if the country wasn't asked. */
export const pct = (c: string, q: string): number | undefined => {
  const v = country(c)[q];
  return typeof v === 'number' ? v : undefined;
};
const scale = (c: string, q: string) => country(c)[q] as Scale | undefined;
const index = (c: string, q: string) => country(c)[q] as Index | undefined;
const avg = (xs: (number | undefined)[]) => {
  const ok = xs.filter((x): x is number => typeof x === 'number');
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 0.5;
};
const unit10 = (s?: Scale) => (s ? (s.mean - 1) / 9 : undefined);

// ---------- Indices (0–1), each one a plain average of WVS items ----------

/** Family duty: make parents proud (Q27), care for an ill parent (Q38), duty to have children (Q37), family very important (Q1). */
export const familyDuty = (c: string) => avg([pct(c, 'Q27'), pct(c, 'Q38'), pct(c, 'Q37'), pct(c, 'Q1')]);
/**
 * Openness about intimacy: sex before marriage justifiable (Q186), not minding unmarried couples
 * as neighbors (Q25), Welzel emancipative values. WVS never asks about public displays of
 * affection, so this is a proxy for attitudes, not behavior (see Japan).
 */
export const intimacyOpenness = (c: string) => {
  const q25 = pct(c, 'Q25');
  return avg([unit10(scale(c, 'Q186')), q25 === undefined ? undefined : 1 - q25, index(c, 'RESEMAVAL')?.mean]);
};
/** Religiosity: religion very important (Q6), importance of God (Q164), weekly attendance (Q171). */
export const religiosity = (c: string) => avg([pct(c, 'Q6'), unit10(scale(c, 'Q164')), pct(c, 'Q171')]);
/** Traditional gender roles: men better leaders (Q29), men first for scarce jobs (Q33), problem if a wife earns more (Q35). */
export const genderTraditional = (c: string) => avg([pct(c, 'Q29'), pct(c, 'Q33'), pct(c, 'Q35')]);
/** Trust of people of another nationality (Q63): how the family first sees a foreigner. */
export const foreignTrust = (c: string) => pct(c, 'Q63') ?? 0.5;
/** Opposition to gay neighbors (Q22) and homosexuality never justifiable (Q182). */
export const sameSexDisapproval = (c: string) => avg([pct(c, 'Q22'), scale(c, 'Q182')?.never]);

/** Child-bearing pressure: having children is a duty to society (Q37). */
export const childDuty = (c: string) => pct(c, 'Q37') ?? 0.5;

/** How far apart a country and the US are on one fight basis (0–1). */
export function gap(c: string, basis: 'gender' | 'family' | 'faith' | 'children'): number {
  const f = { gender: genderTraditional, family: familyDuty, faith: religiosity, children: childDuty }[basis];
  return Math.abs(f(c) - f('us'));
}

/** Rank a country's index among the 20 database countries onto a 1–5 game score. */
function score(f: (c: string) => number, c: string): 1 | 2 | 3 | 4 | 5 {
  const all = DATABASE.map(f);
  const lo = Math.min(...all), hi = Math.max(...all);
  return (1 + Math.round(((f(c) - lo) / (hi - lo || 1)) * 4)) as 1 | 2 | 3 | 4 | 5;
}
/** 1 = the couple decides … 5 = the family's approval is essential. From familyDuty. */
export const familyApproval = (c: string) => score(familyDuty, c);
/** 1 = keep it very private … 5 = relaxed. From intimacyOpenness (a proxy; see above). */
export const pdaTolerance = (c: string) => score(intimacyOpenness, c);

/** Topics that offend if joked about, each with the WVS rule that makes it one. */
export const TABOO_RULES: { topic: string; rule: string; test: (c: string) => boolean }[] = [
  { topic: 'religion', rule: 'religiosity ≥ 0.75 (Q6, Q164, Q171)', test: (c) => religiosity(c) >= 0.75 },
  { topic: 'politics', rule: '≥ 45% never discuss politics with friends (Q200)', test: (c) => (pct(c, 'Q200') ?? 0) >= 0.45 },
  { topic: 'marriage', rule: 'divorce rated ≤ 3 of 10 on average (Q185)', test: (c) => (scale(c, 'Q185')?.mean ?? 10) <= 3 },
  { topic: 'family', rule: 'family duty ≥ 0.9 (Q1, Q27, Q37, Q38)', test: (c) => familyDuty(c) >= 0.9 },
];
export const taboosFor = (c: string) => TABOO_RULES.filter((t) => t.test(c)).map((t) => t.topic);

// ---------- People ----------

/**
 * How likely each core value is for someone from this country. Child qualities
 * people want taught at home (Q7–Q17) stand in for what they value themselves.
 * Humor isn't measured by WVS, so it keeps a flat weight everywhere.
 */
export function valueWeights(c: string): Record<Value, number> {
  const p = (q: string) => pct(c, q) ?? 0.3;
  return {
    Respect: (p('Q7') + p('Q12')) / 2, // good manners; tolerance and respect
    Independence: p('Q8'),
    Ambition: (p('Q9') + p('Q14')) / 2, // hard work; determination
    Honesty: p('Q10'), // feeling of responsibility (nearest WVS item)
    Adventure: p('Q11'), // imagination
    Generosity: p('Q16'), // unselfishness
    Faith: p('Q15'), // religious faith
    Tradition: p('Q17'), // obedience
    Family: pct(c, 'Q1') ?? 0.9, // family very important
    Loyalty: pct(c, 'Q58') ?? 0.9, // trust family
    Freedom: index(c, 'RESEMAVAL')?.mean ?? 0.5, // emancipative values
    Humor: 0.35, // not measured by WVS
  };
}

/** Three distinct values, drawn by weight. */
export function drawValues(c: string, rng: Rng): [Value, Value, Value] {
  const w = valueWeights(c);
  const pool = Object.keys(w) as Value[];
  const out: Value[] = [];
  while (out.length < 3) {
    const left = pool.filter((v) => !out.includes(v));
    out.push(rng.weighted(left.map((v) => [v, w[v]] as [Value, number])));
  }
  return out as [Value, Value, Value];
}

/** A person's place on the values map: Welzel secular and emancipative values, drawn from their country's mean and spread. */
export function drawPosition(c: string, rng: Rng): { sec: number; emc: number } {
  const n = () => { // Box–Muller
    const u = Math.max(1e-9, rng.next()), v = rng.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const at = (q: string) => {
    const i = index(c, q) ?? { mean: 0.4, sd: 0.15 };
    return Math.round(Math.min(1, Math.max(0, i.mean + n() * i.sd)) * 100) / 100;
  };
  return { sec: at('SACSECVAL'), emc: at('RESEMAVAL') };
}
export const countryPosition = (c: string) => ({ sec: index(c, 'SACSECVAL')?.mean ?? 0.4, emc: index(c, 'RESEMAVAL')?.mean ?? 0.4 });

/** Religious makeup (Q289), for describing a family's faith honestly. */
export const denominations = (c: string) => (country(c).Q289 ?? {}) as Record<string, number>;

/** Short, sourced culture notes: this country next to the US. */
export function cultureNotes(c: string): { label: string; here: number; us: number }[] {
  const items: [string, string][] = [
    ['Q1', 'say family is very important'],
    ['Q6', 'say religion is very important'],
    ['Q27', 'agree a main goal in life is making their parents proud'],
    ['Q38', 'agree caring for an ill parent is a child\'s duty'],
    ['Q37', 'agree having children is a duty to society'],
    ['Q271', 'live with their parents or parents-in-law'],
    ['Q63', 'trust people of another nationality'],
    ['Q35', 'think it is a problem if a wife earns more than her husband'],
    ['Q200', 'never discuss politics with friends'],
  ];
  return items.filter(([q]) => pct(c, q) !== undefined).map(([q, label]) => ({ label, here: pct(c, q)!, us: pct('us', q)! }));
}
