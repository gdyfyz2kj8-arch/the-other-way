import type { GameState } from './state';
import type { Rng } from './rng';

/**
 * The phrasebook. You earn words in the local language by asking, listening
 * and making friends; then you try them out. Each country pack has its own. The right word in the right place is magic.
 * The right word in the wrong place is the funniest thing that happened all week.
 */
export interface Word {
  id: string;
  am: string; // Ge'ez script
  roman: string;
  means: string;
  /** Where it fits: scene ids, or a target role (partner, mother, elder, brother, vendor), or 'after-offend'. */
  fits: string[];
  land: string;
  blunder: string;
  /** A blunder that actually offends rather than just amusing everyone. */
  rude?: boolean;
}



/** Find a word by id in a phrasebook's word list. */
export const word = (words: Word[], id: string) => words.find((w) => w.id === id)!;

/** Learn the next word you don't know yet (they come in a sensible order). */
export function learnWord(st: Pick<GameState, 'phrasebook'>, words: Word[]): Word | null {
  const next = words.find((w) => !st.phrasebook.includes(w.id));
  if (!next) return null;
  st.phrasebook.push(next.id);
  return next;
}

export function pickWord(st: Pick<GameState, 'phrasebook'>, words: Word[], rng: Rng): Word | null {
  const known = st.phrasebook.filter((id) => words.some((w) => w.id === id));
  return known.length ? word(words, rng.pick(known)) : null;
}

export function wordFits(w: Word, o: { sceneId: string; target: string; afterOffend: boolean }): boolean {
  return w.fits.includes(o.sceneId) || w.fits.includes(o.target) || (o.afterOffend && w.fits.includes('after-offend'));
}
