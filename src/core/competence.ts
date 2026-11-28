import type { Outcome } from './social';

/**
 * Cultural competence ladder (Hargie's four levels, via the open textbook
 * "Intercultural Communication", ch. 7). Replaces a plain fluency number.
 * Experience = the language/etiquette meter, 0–100.
 */
export type Stage = 1 | 2 | 3 | 4;

export const STAGES: Record<Stage, { name: string; feel: string }> = {
  1: { name: 'Unconscious incompetence', feel: 'You think you are doing great. You are not.' },
  2: { name: 'Conscious incompetence', feel: 'Now you notice every mistake. The cringe stage.' },
  3: { name: 'Conscious competence', feel: 'You get it right, if you think hard first.' },
  4: { name: 'Unconscious competence', feel: 'It just flows. The aunties forget you are foreign.' },
};

export function stageFor(xp: number): Stage {
  if (xp < 25) return 1;
  if (xp < 50) return 2;
  if (xp < 80) return 3;
  return 4;
}

/**
 * What the player SEES happened. At stage 1 blunders look like wins; the real
 * outcome is still applied and logged, and the Tell-All reveals it later.
 */
export function perceive(actual: Outcome, stage: Stage): Outcome {
  if (stage === 1 && (actual === 'offend' || actual === 'flat')) return 'land';
  return actual;
}

/** From stage 3 you can read the room: moves show a hint of how they'll land. */
export const canPreview = (stage: Stage) => stage >= 3;

/** Experience gained from a social move: mistakes you notice teach the most. */
export function xpFrom(actual: Outcome, stage: Stage): number {
  if (actual === 'offend') return stage === 1 ? 1 : 4; // you only learn once you can see it
  if (actual === 'flat') return 2;
  if (actual === 'land') return 1;
  return 0;
}
