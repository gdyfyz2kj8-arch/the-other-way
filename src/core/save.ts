import { rivalsFor } from './family';
import type { GameState } from './state';
import { migrateSecret } from './secrets';
import { isFightOrigin, isSouvenir } from './fightSmoke';

export const SAVE_KEY = 'otw.save.v1';
export type SaveResult = { ok: true } | { ok: false; reason: 'storage' };

const defaultStorage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // some private modes throw on access
  }
};

export function save(state: GameState, storage: Storage | undefined = defaultStorage()): SaveResult {
  try {
    if (!storage) return { ok: false, reason: 'storage' };
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'storage' };
  }
}

/** Drop the real save. A debug run must not call this. */
export function clearSave(storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(SAVE_KEY);
  } catch {
    /* private mode */
  }
}

export function load(storage: Storage | undefined = defaultStorage()): GameState | null {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (!raw) return null;
    return fillSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Fields added after a save was written. Old saves omit them; they stay optional. */
export function fillSave(data: unknown): GameState | null {
  if (!data || typeof data !== 'object') return null;
  const saved = data as GameState;
  if (saved.v !== 1 || !saved.player || !saved.partner) return null;
  saved.insidePhrases ??= [];
  saved.lingering ??= [];
  saved.friends ??= [];
  saved.secret = migrateSecret(saved.secret, saved.player.seed ?? 1);
  saved.suspicionOfYou ??= 0;
  saved.flags ??= {};
  saved.rivals ??= rivalsFor(saved.seed);
  saved.coldWars ??= [];
  saved.confessionals ??= [];
  saved.phrasebook ??= ['selam'];
  saved.mistranslations ??= [];
  saved.sceneProgress ??= null;
  if ('fightOrigin' in saved && !isFightOrigin(saved.fightOrigin)) delete saved.fightOrigin;
  if ('souvenirs' in saved && !Array.isArray(saved.souvenirs)) delete saved.souvenirs;
  else if (Array.isArray(saved.souvenirs)) saved.souvenirs = saved.souvenirs.filter(isSouvenir);
  saved.player.region ??= 'any';
  saved.partner.region ??= 'east-africa';
  for (const r of saved.relatives ?? []) r.region ??= 'east-africa';
  return saved;
}

/** One line a non-gamer can read on the Load game button. */
export function saveBlurb(st: { week: number; partner: { name: string }; countryName: string }): string {
  const place = st.countryName.replace(/^the /i, '');
  return `Week ${st.week} of 52 · ${place} · with ${st.partner.name}`;
}

/** Export as a file the player can keep, and import it back. */
export const exportSave = (state: GameState) => btoa(unescape(encodeURIComponent(JSON.stringify(state))));
export function importSave(text: string): GameState | null {
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(text.trim()))));
    return fillSave(data);
  } catch {
    return null;
  }
}
