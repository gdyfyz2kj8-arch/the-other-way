import type { Region } from './faces';

/** Countries with a full content pack. The player always comes from the US. */
export const COUNTRIES = ['ethiopia', 'mexico', 'japan', 'egypt', 'philippines', 'vietnam'] as const;
export type CountryId = (typeof COUNTRIES)[number];
export const isCountry = (s: string): s is CountryId => (COUNTRIES as readonly string[]).includes(s);

export const REGION_OF: Record<CountryId, Region> = {
  ethiopia: 'east-africa',
  mexico: 'mesoamerica',
  japan: 'east-asia',
  egypt: 'north-africa',
  philippines: 'southeast-asia',
  vietnam: 'mekong',
};
