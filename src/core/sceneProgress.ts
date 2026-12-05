import type { Character } from './characters';
import type { Challenge } from './counter';
import type { Move, Outcome, Topic } from './social';

/**
 * Enough of a social scene to resume it after a reload. Optional on the save:
 * old saves simply do not have it, and the game starts them on the map.
 */
export interface SceneProgress {
  sceneId: string;
  week: number;
  sceneWeek: number;
  ap: number;
  apPerRound: number;
  round: number;
  lecturing: number;
  used: Record<string, number>;
  honored: number;
  vulnerability: number;
  challenge: Challenge | null;
  /** Who asked. Missing on saves written before this field. */
  challengeBy?: string | null;
  local: [string, number][];
  nextTopic: Topic;
  nextWordId: string | null;
  lastHidden: string | null;
  last: { move: Move; target: string; outcome: Outcome } | null;
  logStart: number;
  stings: number;
  sabotaged: boolean;
  translated: boolean;
  jealousSeen: string[];
  rng: number;
  fightOutcome: string;
  coldOpen: string[];
  missedRecap: string[];
  extras: { id: string; person: Character }[];
  bubble: { by: string; say: string; voiceId: string | null } | null;
}
