import type { SceneArchetype } from '../core/scene';
import { ETHIOPIA_SCENES, type SceneDef } from './ethiopia/scenes';

/**
 * Country content packs. Each fills the shared scene archetypes with its own
 * customs, cast, challenges and rewards. Adding a country = adding a pack;
 * the engine doesn't change.
 */
export interface CountryPack {
  country: string;
  scenes: Partial<Record<SceneArchetype, SceneDef>>;
  /** The country's calendar: holidays that reuse the same slots with their own meaning. */
  holidays: SceneDef[];
}
const isHoliday = (d: SceneDef) => !!d.sets?.startsWith('holiday:');

export const PACKS: Record<string, CountryPack> = {
  ethiopia: {
    country: 'ethiopia',
    scenes: Object.fromEntries(Object.values(ETHIOPIA_SCENES).filter((d) => !isHoliday(d)).map((d) => [d.archetype, d])),
    holidays: Object.values(ETHIOPIA_SCENES).filter(isHoliday),
  },
  // japan: { country: 'japan', scenes: { 'hospitality-ritual': teaCeremony, ... } }  (2027 patch)
};
