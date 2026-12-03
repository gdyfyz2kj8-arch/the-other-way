/** One reload per stale incident. Cleared after a successful boot so a later one can try again. */
export const SHELL_BUST_KEY = 'otw-shell-bust';

type BustStore = Pick<Storage, 'getItem' | 'setItem'>;

/** @returns true when this caller should reload. A second caller in the same incident must not. */
export function claimShellBust(storage: BustStore | null): boolean {
  if (!storage) return false;
  try {
    if (storage.getItem(SHELL_BUST_KEY)) return false;
    storage.setItem(SHELL_BUST_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function clearShellBust(storage: Pick<Storage, 'removeItem'> | null): void {
  try {
    storage?.removeItem(SHELL_BUST_KEY);
  } catch {
    /* Private mode. The next incident may reload once more than we wanted. */
  }
}
