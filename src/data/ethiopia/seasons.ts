/**
 * The Ethiopian year, mapped onto the 52 weeks of a run. Week 1 is late August,
 * just before the new year, so a run spans one full Ethiopian year: 13 months,
 * the last of them (Pagume) only five or six days long.
 */
export type HolidayId = 'enkutatash' | 'meskel' | 'genna' | 'timkat' | 'fasika';

export interface Holiday { id: HolidayId; name: string; week: number; when: string; blurb: string }

export const HOLIDAYS: Holiday[] = [
  { id: 'enkutatash', name: 'Enkutatash', week: 3, when: 'Meskerem 1 (Sept 11)', blurb: 'The Ethiopian New Year. Yellow meskel daisies everywhere, girls singing door to door, and a new year that is seven years behind yours.' },
  { id: 'meskel', name: 'Meskel', week: 5, when: 'Meskerem 17 (Sept 27)', blurb: 'The Finding of the True Cross. A huge bonfire, the demera, is lit at dusk, and where it falls tells the year ahead.' },
  { id: 'genna', name: 'Genna', week: 20, when: 'Tahsas 29 (Jan 7)', blurb: 'Ethiopian Christmas, after a 43-day fast. A dawn church service, then the feast, then the men play genna, a sort of hockey, in the yard.' },
  { id: 'timkat', name: 'Timkat', week: 22, when: 'Tir 11 (Jan 19)', blurb: 'Epiphany. The tabots are carried to the water in procession, and the crowd is blessed, or splashed, at dawn.' },
  { id: 'fasika', name: 'Fasika', week: 37, when: 'after the 55-day fast', blurb: 'Easter. After Abiy Tsom, the great fast, the whole family breaks it together at 3 a.m. with doro wat.' },
];

/** The Great Lent: 55 days without meat, dairy or eggs, ending at Fasika. */
export const FAST = { from: 29, to: 36 };
/** Kiremt, the long rains: gray weeks that hang heavy if you have nobody. */
export const RAINS = { from: 42, to: 52 };

export const holidayThisWeek = (week: number): Holiday | null => HOLIDAYS.find((h) => Math.abs(h.week - week) <= 1) ?? null;
export const isFasting = (week: number) => week >= FAST.from && week <= FAST.to;
export const isRainy = (week: number) => week >= RAINS.from && week <= RAINS.to;

/** A note for the start of a week, when the calendar has something to say. */
export function seasonNote(week: number): string | null {
  if (week === 2) return 'It is Pagume, the thirteenth month: five days long. Your partner says this means your one-year marriage will be thirteen months. They are only partly joking.';
  const h = HOLIDAYS.find((x) => x.week - 1 === week);
  if (h) return `${h.name} is coming: ${h.when}. The family is already preparing.`;
  if (week === FAST.from) return 'Abiy Tsom begins: fifty-five days without meat, dairy or eggs. The family will be watching what you eat.';
  if (week === RAINS.from) return 'Kiremt, the big rains, arrives. Everything is mud and gray sky for weeks. A good time to have friends.';
  if (week === 52) return 'Meskerem again. A whole Ethiopian year has turned. The cameras are setting up for the Tell-All.';
  return null;
}
