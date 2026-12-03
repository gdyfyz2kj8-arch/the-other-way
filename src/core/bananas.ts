/**
 * Hidden bananas in the paintings. New state lives in optional save flags
 * (`banana.art.<id>`), and a separate device key so the Title screen can
 * count them before a run exists. Old saves have neither, and still load.
 */
export const BANANA_FLAG = (id: string) => `banana.art.${id}`;
export const BANANA_STORE = 'otw.bananas.v1';

export function readStoredBananas(storage: Storage | undefined): string[] {
  try {
    const raw = storage?.getItem(BANANA_STORE);
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

type FlagState = { flags: Record<string, boolean | number | string> };

/** Remember one painting's banana. Returns false if it was already found. */
export function collectArtBanana(id: string, storage: Storage | undefined, state: FlagState | null): boolean {
  const flag = BANANA_FLAG(id);
  const had = !!state?.flags[flag] || readStoredBananas(storage).includes(id);
  const next = [...new Set([...readStoredBananas(storage), id])];
  try {
    storage?.setItem(BANANA_STORE, JSON.stringify(next));
  } catch {
    /* private mode: the save flag still records it when a run is going */
  }
  if (state) state.flags[flag] = 1;
  return !had;
}

/** Ids the player has found, from the device key and from a save's flags. */
export function bananaFoundIds(storage: Storage | undefined, state: FlagState | null, ids: readonly string[]): string[] {
  const set = new Set(readStoredBananas(storage).filter((id) => ids.includes(id)));
  if (state) for (const id of ids) if (state.flags[BANANA_FLAG(id)]) set.add(id);
  return [...set];
}
