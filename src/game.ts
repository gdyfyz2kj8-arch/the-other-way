import type { GameState } from './core/state';
import { save as persist, type SaveResult } from './core/save';

/** The one live run, shared by every scene. */
export const session: { state: GameState | null; saveWarning: boolean } = { state: null, saveWarning: false };

export function saveNow(): SaveResult {
  if (!session.state) return { ok: true };
  const r = persist(session.state);
  session.saveWarning = !r.ok;
  return r;
}

export const clamp = (v: number) => Math.max(0, Math.min(100, v));
