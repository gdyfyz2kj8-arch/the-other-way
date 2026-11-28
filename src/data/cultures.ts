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
}

export const CULTURES: Record<string, CultureNumbers> = {
  india: { name: 'India', pdaTolerance: 2, familyApproval: 4 },
  china: { name: 'China', pdaTolerance: 3, familyApproval: 4 },
  us: { name: 'United States', pdaTolerance: 4, familyApproval: 1 },
  indonesia: { name: 'Indonesia', pdaTolerance: 1, familyApproval: 5 },
  pakistan: { name: 'Pakistan', pdaTolerance: 1, familyApproval: 5 },
  nigeria: { name: 'Nigeria', pdaTolerance: 3, familyApproval: 4 },
  brazil: { name: 'Brazil', pdaTolerance: 5, familyApproval: 3 },
  bangladesh: { name: 'Bangladesh', pdaTolerance: 1, familyApproval: 5 },
  russia: { name: 'Russia', pdaTolerance: 4, familyApproval: 3 },
  ethiopia: { name: 'Ethiopia', pdaTolerance: 2, familyApproval: 5 },
  mexico: { name: 'Mexico', pdaTolerance: 4, familyApproval: 4 },
  japan: { name: 'Japan', pdaTolerance: 2, familyApproval: 3 },
  egypt: { name: 'Egypt', pdaTolerance: 1, familyApproval: 4 },
  philippines: { name: 'Philippines', pdaTolerance: 3, familyApproval: 4 },
  drc: { name: 'DR Congo', pdaTolerance: 2, familyApproval: 5 },
  vietnam: { name: 'Vietnam', pdaTolerance: 3, familyApproval: 4 },
  iran: { name: 'Iran', pdaTolerance: 1, familyApproval: 4 },
  turkey: { name: 'Turkey', pdaTolerance: 3, familyApproval: 4 },
  germany: { name: 'Germany', pdaTolerance: 4, familyApproval: 1 },
  tanzania: { name: 'Tanzania', pdaTolerance: 2, familyApproval: 4 },
};

/**
 * How much the family's opinion moves the partner. With approval 5, a relative
 * losing 10 standing drags the partner's love down 5; with approval 1, barely at all.
 */
export const familyPull = (c: CultureNumbers) => c.familyApproval / 10;
