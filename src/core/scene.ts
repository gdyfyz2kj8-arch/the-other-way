/**
 * Scene length scales with stakes: 6 actions for an everyday family dinner,
 * up to 10 for the moments that define the relationship. Every player action
 * is answered by a counter-action (see counter.ts).
 */
export type Stakes = 'everyday' | 'tense' | 'high';

/**
 * Every country has the same KINDS of scenes; each country's content pack fills
 * them with its own customs. A hospitality ritual is a coffee ceremony in
 * Ethiopia (communal, chatty, three rounds) and a tea ceremony in Japan
 * (formal, quiet, about attention): same slot, different meaning.
 */
export type SceneArchetype =
  | 'family-meal' | 'hospitality-ritual' | 'market' | 'elders-negotiation'
  | 'big-fight' | 'wedding' | 'confrontation' | 'faith-day';

export interface SceneSpec {
  id: string;
  title: string;
  actions: 6 | 7 | 8 | 9 | 10;
  stakes: Stakes;
  isPublic: boolean;
}

export const SCENES = {
  dinner: { id: 'dinner', title: 'Family dinner', actions: 6, stakes: 'everyday', isPublic: true },
  coffee: { id: 'coffee', title: 'Coffee ceremony', actions: 7, stakes: 'everyday', isPublic: true },
  market: { id: 'market', title: 'A day at Merkato', actions: 7, stakes: 'everyday', isPublic: true },
  shimagle: { id: 'shimagle', title: "The elders' negotiation", actions: 8, stakes: 'tense', isPublic: true },
  bigFight: { id: 'bigFight', title: 'The big fight', actions: 9, stakes: 'tense', isPublic: false },
  wedding: { id: 'wedding', title: 'The wedding', actions: 10, stakes: 'high', isPublic: true },
  confrontation: { id: 'confrontation', title: 'The confrontation', actions: 10, stakes: 'high', isPublic: false },
  enkutatash: { id: 'enkutatash', title: 'Enkutatash, the New Year', actions: 7, stakes: 'everyday', isPublic: true },
  meskel: { id: 'meskel', title: 'Meskel bonfire', actions: 8, stakes: 'tense', isPublic: true },
  genna: { id: 'genna', title: 'Genna, Ethiopian Christmas', actions: 8, stakes: 'tense', isPublic: true },
  timkat: { id: 'timkat', title: 'Timkat at the water', actions: 7, stakes: 'everyday', isPublic: true },
  fasika: { id: 'fasika', title: 'Fasika: breaking the fast', actions: 8, stakes: 'tense', isPublic: true },
} satisfies Record<string, SceneSpec>;

/** Multiplier for every meter change in a scene. */
export const stakesScale = (s: Stakes) => (s === 'everyday' ? 1 : s === 'tense' ? 1.25 : 1.5);
