import { DATABASE, familyApproval, pdaTolerance, taboosFor } from '../core/wvs';

/**
 * Game numbers per country, derived from the World Values Survey Wave 7
 * (see src/core/wvs.ts for each formula). Nothing here is an estimate any more.
 * pdaTolerance: 1 = keep it very private … 5 = relaxed (a proxy from attitudes
 *   to intimacy; WVS does not ask about public affection).
 * familyApproval: 1 = the couple decides … 5 = the family's approval is essential
 *   (from family-duty items, ranked across the 20 database countries).
 */
export interface CultureNumbers {
  name: string;
  pdaTolerance: 1 | 2 | 3 | 4 | 5;
  familyApproval: 1 | 2 | 3 | 4 | 5;
  /** Topics that offend if joked about or pushed, each from a WVS rule. */
  taboos: string[];
}

const NAMES: Record<string, string> = {
  india: 'India', china: 'China', us: 'United States', indonesia: 'Indonesia', pakistan: 'Pakistan', nigeria: 'Nigeria',
  brazil: 'Brazil', bangladesh: 'Bangladesh', russia: 'Russia', ethiopia: 'Ethiopia', mexico: 'Mexico', japan: 'Japan',
  egypt: 'Egypt', philippines: 'Philippines', vietnam: 'Vietnam', iran: 'Iran', turkey: 'Turkey', germany: 'Germany',
  thailand: 'Thailand', britain: 'Great Britain',
};

/** The 20 most populous countries covered by WVS Wave 7 (DR Congo and Tanzania were not surveyed). */
export const CULTURES: Record<string, CultureNumbers> = Object.fromEntries(
  DATABASE.map((c) => [c, { name: NAMES[c] ?? c, pdaTolerance: pdaTolerance(c), familyApproval: familyApproval(c), taboos: taboosFor(c) }]),
);

/**
 * How much the family's opinion moves the partner. With approval 5, a relative
 * losing 10 standing drags the partner's love down 5; with approval 1, barely at all.
 */
export const familyPull = (c: CultureNumbers) => c.familyApproval / 10;
