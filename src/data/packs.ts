import type { CountryPack } from './pack';
import type { CountryId } from '../core/country';
import { ETHIOPIA } from './ethiopia';
import { MEXICO } from './mexico';
import { JAPAN } from './japan';
import { EGYPT } from './egypt';
import { PHILIPPINES } from './philippines';
import { VIETNAM } from './vietnam';

/**
 * Country content packs. Adding a country = adding a pack; the engine doesn't change.
 */
export const PACKS: Partial<Record<CountryId, CountryPack>> = {
  ethiopia: ETHIOPIA,
  mexico: MEXICO,
  japan: JAPAN,
  egypt: EGYPT,
  philippines: PHILIPPINES,
  vietnam: VIETNAM,
};

/** The pack for a country (falls back to Ethiopia, the first map). */
export const pack = (id: string): CountryPack => PACKS[id as CountryId] ?? ETHIOPIA;
export const packOf = (st: { country: string }) => pack(st.country);
export const availablePacks = () => Object.values(PACKS) as CountryPack[];
