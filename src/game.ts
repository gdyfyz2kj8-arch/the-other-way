import type { GameState } from './core/state';
import { clearSave, save as persist, type SaveResult } from './core/save';

/** The one live run, shared by every scene. */
export const session: { state: GameState | null; saveWarning: boolean; debug: boolean; jumpUsed: boolean } = {
  state: null,
  saveWarning: false,
  /** A URL jump. Stays in memory and must not write or delete the real save. */
  debug: false,
  /** The `?week=` jump is consumed once, so Title can still be opened afterwards. */
  jumpUsed: false,
};

export function saveNow(storage?: Storage): SaveResult {
  if (!session.state) return { ok: true };
  if (session.debug) return { ok: true };
  const r = persist(session.state, storage);
  session.saveWarning = !r.ok;
  return r;
}

/** The Tell-All's "start a new life" wipes the save. A debug run must not. */
export function clearSavedRun(storage?: Storage): void {
  if (session.debug) return;
  clearSave(storage);
}

export const clamp = (v: number) => Math.max(0, Math.min(100, v));
