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
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || !data.player || !data.partner) return null;
    // fill fields added after a save was written
    data.insidePhrases ??= [];
    data.lingering ??= [];
    data.friends ??= [];
    data.secret = migrateSecret(data.secret, data.player.seed ?? 1);
    data.suspicionOfYou ??= 0;
    data.flags ??= {};
    data.rivals ??= rivalsFor(data.seed);
    data.coldWars ??= [];
    data.confessionals ??= [];
    data.phrasebook ??= ['selam'];
    data.mistranslations ??= [];
    if ('fightOrigin' in data && !isFightOrigin(data.fightOrigin)) delete data.fightOrigin;
    if ('souvenirs' in data && !Array.isArray(data.souvenirs)) delete data.souvenirs;
    else if (Array.isArray(data.souvenirs)) data.souvenirs = data.souvenirs.filter(isSouvenir);
    data.player.region ??= 'any';
    data.partner.region ??= 'east-africa';
    for (const r of data.relatives ?? []) r.region ??= 'east-africa';
    return data as GameState;
  } catch {
    return null;
  }
}

/** Export as a file the player can keep, and import it back. */
export const exportSave = (state: GameState) => btoa(unescape(encodeURIComponent(JSON.stringify(state))));
export function importSave(text: string): GameState | null {
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(text.trim()))));
    return data?.v === 1 ? (data as GameState) : null;
  } catch {
    return null;
  }
}
