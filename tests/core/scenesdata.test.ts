import { describe, it, expect } from 'vitest';
import { ETHIOPIA_SCENES } from '../../src/data/ethiopia';
import { earnedReward } from '../../src/data/scenes';
import { counterMove } from '../../src/core/counter';
import { newSceneCtx, type Actor } from '../../src/core/social';
import { makeRng } from '../../src/core/rng';
import { PACKS } from '../../src/data/packs';

const actor = (id: string, role: Actor['role']): Actor => ({ id, name: id, role, pride: 50, traits: [] });

describe('Ethiopia scenes', () => {
  it('coffee ceremony and Merkato are 7 actions; dinner is 6', () => {
    expect(ETHIOPIA_SCENES.dinner.spec.actions).toBe(6);
    expect(ETHIOPIA_SCENES.coffee.spec.actions).toBe(7);
    expect(ETHIOPIA_SCENES.market.spec.actions).toBe(7);
  });
  it('every challenge is voiced by someone in that scene\'s cast', () => {
    for (const def of Object.values(ETHIOPIA_SCENES)) {
      for (const ch of def.pool.challenges ?? []) expect(def.cast).toContain(ch.by);
      for (const a of def.pool.ambient ?? []) expect(def.cast).toContain(a.by);
    }
  });
  it('Merkato counters come from the market, not the family dinner', () => {
    const def = ETHIOPIA_SCENES.market;
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: [actor('partner', 'partner'), actor('vendor', 'vendor'), actor('stranger', 'stranger')], playerValues: [], playerTraits: [] });
    for (let s = 0; s < 30; s++) {
      const c = counterMove(ctx, { move: 'compliment', target: 'vendor', outcome: 'flat' }, makeRng(s), def.pool);
      expect(['partner', 'vendor', 'stranger']).toContain(c.actorId);
      expect(c.text).not.toMatch(/house cost/);
    }
  });
  it('honoring two coffee moments earns the Coffee Ceremony etiquette, once', () => {
    const def = ETHIOPIA_SCENES.coffee;
    expect(earnedReward(def, 1, { etiquettes: [], friends: 0 })).toEqual({});
    expect(earnedReward(def, 2, { etiquettes: [], friends: 0 })).toEqual({ etiquette: 'Coffee Ceremony' });
    expect(earnedReward(def, 3, { etiquettes: ['Coffee Ceremony'], friends: 0 })).toEqual({});
  });
  it('Merkato can give you your first friend', () => {
    expect(earnedReward(ETHIOPIA_SCENES.market, 2, { etiquettes: [], friends: 0 }).friend).toBeDefined();
  });

  it('the Ethiopia pack fills the shared archetypes with its own scenes', () => {
    const p = PACKS.ethiopia!.scenes;
    expect(p.dinner.archetype).toBe('family-meal');
    expect(p.coffee.archetype).toBe('hospitality-ritual');
    expect(p.market.archetype).toBe('market');
  });
});
