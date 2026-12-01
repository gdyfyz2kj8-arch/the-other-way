/**
 * Scene definitions shared by every country pack.
 */
import type { SceneSpec, SceneArchetype } from '../core/scene';
import type { CounterPool } from '../core/counter';
import type { Move, MoveResult } from '../core/social';

export type CastMember = 'partner' | 'mother' | 'brother' | 'elder' | 'vendor' | 'stranger' | 'advocate';
/** How a scene is drawn. Packs reuse these, with their own props (what's on the table, the vessel). */
export type Setting = 'dinner' | 'coffee' | 'market' | 'shimagle' | 'fight' | 'wedding' | 'bonfire' | 'river' | 'feast' | 'tea' | 'shrine' | 'altar' | 'street' | 'courtyard';
/** A core slot (dinner, coffee, market, shimagle, fight, wedding, confrontation) or a holiday id. */
export type SceneId = string;

export interface SceneDef {
  id: SceneId;
  archetype: SceneArchetype;
  spec: SceneSpec;
  /** Closing line: "Dinner is over." */
  endLine: string;
  setting: Setting;
  cast: CastMember[];
  intro: string;
  pool: CounterPool;
  /** Moves that make no sense here (e.g. no "Our Thing" with a fabric vendor). */
  hidden?: Move[];
  /** Moves that are out of turn here, unless aimed at these cast members. */
  forbidden?: { moves: Move[]; except: CastMember[]; text: string };
  /** The last action is a special choice instead of a move. */
  finale?: 'conflict' | 'verdict';
  /** Story flag set when the scene ends, whatever happened. */
  sets?: string;
  /** What you can earn: an etiquette, a new friend, or the family's approval. */
  /** What's drawn on the table or in the vessel, e.g. "injera · doro wat · shiro". */
  props?: { label?: string; colors?: number[] };
  reward?: { etiquette?: string; friend?: string; approval?: boolean; needHonored: number; needFamily?: number; needFlag?: string };
}

/** A move that is out of turn in this scene: an automatic offense, or null. */
export function forbiddenMove(def: SceneDef, move: Move, target: string): MoveResult | null {
  const f = def.forbidden;
  if (!f || !f.moves.includes(move) || f.except.includes(target as CastMember)) return null;
  const family = def.cast.filter((c) => !f.except.includes(c) && c !== 'partner');
  return { ok: true, outcome: 'offend', text: f.text, deltas: { standing: Object.fromEntries(family.map((c) => [c, -5])) } };
}

/** Did the scene earn its reward? familyAvg = average standing with the family. */
export function earnedReward(def: SceneDef, honored: number, already: { etiquettes: string[]; friends: number; flags?: Record<string, unknown> }, familyAvg = 50): { etiquette?: string; friend?: string; approval?: boolean } {
  const r = def.reward;
  if (!r || honored < r.needHonored) return {};
  if (r.needFlag && !already.flags?.[r.needFlag]) return {};
  if (r.needFamily && familyAvg < r.needFamily) return {};
  if (r.approval) return { approval: true };
  if (r.etiquette && !already.etiquettes.includes(r.etiquette)) return { etiquette: r.etiquette };
  if (r.friend && already.friends === 0) return { friend: r.friend };
  return {};
}
