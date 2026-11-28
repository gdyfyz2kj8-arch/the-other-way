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
}

export const PACKS: Record<string, CountryPack> = {
  ethiopia: {
    country: 'ethiopia',
    scenes: Object.fromEntries(Object.values(ETHIOPIA_SCENES).map((d) => [d.archetype, d])),
  },
  // japan: { country: 'japan', scenes: { 'hospitality-ritual': teaCeremony, ... } }  (2027 patch)
};
