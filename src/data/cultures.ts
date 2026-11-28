/**
 * Game numbers per country, mirrored from the culture database sheet.
 * pdaTolerance: 1 = can get you arrested, 5 = kiss anywhere.
 * familyApproval: 1 = the couple decides, 5 = the family's approval is essential
 * (game estimate along the individualism–collectivism axis; approximate).
 */
export interface CultureNumbers {
  name: string;
  pdaTolerance: 1 | 2 | 3 | 4 | 5;
  familyApproval: 1 | 2 | 3 | 4 | 5;
  /** Topics that offend if joked about or pushed (game baseline; families vary). */
  taboos: string[];
}

export const CULTURES: Record<string, CultureNumbers> = {
  india: { name: 'India', pdaTolerance: 2, familyApproval: 4, taboos: ['religion', 'family'] },
  china: { name: 'China', pdaTolerance: 3, familyApproval: 4, taboos: ['politics', 'age'] },
  us: { name: 'United States', pdaTolerance: 4, familyApproval: 1, taboos: ['age', 'money'] },
  indonesia: { name: 'Indonesia', pdaTolerance: 1, familyApproval: 5, taboos: ['religion', 'marriage'] },
  pakistan: { name: 'Pakistan', pdaTolerance: 1, familyApproval: 5, taboos: ['religion', 'marriage'] },
  nigeria: { name: 'Nigeria', pdaTolerance: 3, familyApproval: 4, taboos: ['age'] },
  brazil: { name: 'Brazil', pdaTolerance: 5, familyApproval: 3, taboos: ['politics'] },
  bangladesh: { name: 'Bangladesh', pdaTolerance: 1, familyApproval: 5, taboos: ['religion', 'marriage'] },
  russia: { name: 'Russia', pdaTolerance: 4, familyApproval: 3, taboos: ['politics'] },
  ethiopia: { name: 'Ethiopia', pdaTolerance: 2, familyApproval: 5, taboos: ['religion', 'politics'] },
  mexico: { name: 'Mexico', pdaTolerance: 4, familyApproval: 4, taboos: ['family'] },
  japan: { name: 'Japan', pdaTolerance: 2, familyApproval: 3, taboos: ['money', 'family'] },
  egypt: { name: 'Egypt', pdaTolerance: 1, familyApproval: 4, taboos: ['religion', 'politics'] },
  philippines: { name: 'Philippines', pdaTolerance: 3, familyApproval: 4, taboos: ['family', 'religion'] },
  drc: { name: 'DR Congo', pdaTolerance: 2, familyApproval: 5, taboos: ['politics'] },
  vietnam: { name: 'Vietnam', pdaTolerance: 3, familyApproval: 4, taboos: ['politics'] },
  iran: { name: 'Iran', pdaTolerance: 1, familyApproval: 4, taboos: ['religion', 'politics'] },
  turkey: { name: 'Turkey', pdaTolerance: 3, familyApproval: 4, taboos: ['religion', 'politics'] },
  germany: { name: 'Germany', pdaTolerance: 4, familyApproval: 1, taboos: ['money'] },
  tanzania: { name: 'Tanzania', pdaTolerance: 2, familyApproval: 4, taboos: ['religion'] },
};

/**
 * How much the family's opinion moves the partner. With approval 5, a relative
 * losing 10 standing drags the partner's love down 5; with approval 1, barely at all.
 */
export const familyPull = (c: CultureNumbers) => c.familyApproval / 10;
