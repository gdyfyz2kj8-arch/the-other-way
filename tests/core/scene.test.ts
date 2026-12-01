import { ETHIOPIA_FAMILY } from '../../src/data/ethiopia/family';
import { describe, it, expect } from 'vitest';
import { SCENES, stakesScale } from '../../src/core/scene';
import { counterMove, resolveChallenge, type Challenge } from '../../src/core/counter';
import { newSceneCtx, resolveMove, type Actor } from '../../src/core/social';
import { makeRng } from '../../src/core/rng';

const actor = (id: string, role: Actor['role'], pride = 50): Actor => ({ id, name: id, role, pride, traits: [] });
const family = [actor('partner', 'partner'), actor('mother', 'mother'), actor('brother', 'brother'), actor('elder', 'elder')];

describe('scene length by stakes', () => {
  it('family dinner is 6 actions; high-stakes scenes are 10', () => {
    expect(SCENES.dinner.actions).toBe(6);
    expect(SCENES.wedding.actions).toBe(10);
    expect(SCENES.confrontation.actions).toBe(10);
    for (const s of Object.values(SCENES)) {
      expect(s.actions).toBeGreaterThanOrEqual(6);
      expect(s.actions).toBeLessThanOrEqual(10);
    }
  });
  it('higher stakes swing meters harder', () => {
    expect(stakesScale('everyday')).toBe(1);
    expect(stakesScale('high')).toBeGreaterThan(stakesScale('tense'));
  });
  it('a 6-action scene allows exactly 6 moves', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: false, actors: family, playerValues: [], playerTraits: [], actions: SCENES.dinner.actions });
    for (let i = 0; i < 6; i++) expect(resolveMove(ctx, 'compliment', 'mother', 0.9).ok).toBe(true);
    expect(resolveMove(ctx, 'compliment', 'mother', 0.9).outcome).toBe('no-ap');
  });
});

describe('counter-actions', () => {
  it('every action gets a counter from someone at the table', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: family, playerValues: [], playerTraits: [] });
    const rng = makeRng(3);
    for (const [move, outcome] of [['joke', 'land'], ['joke', 'offend'], ['compliment', 'flat']] as const) {
      const c = counterMove(ctx, { move, target: 'mother', outcome }, rng);
      expect(family.map((a) => a.id)).toContain(c.actorId);
      expect(c.text.length).toBeGreaterThan(10);
    }
  });
  it('offending the mother makes the brother step in', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: family, playerValues: [], playerTraits: [] });
    const c = counterMove(ctx, { move: 'joke', target: 'mother', outcome: 'offend' }, makeRng(1));
    expect(c.actorId).toBe('brother');
  });
  it('a warm moment with the mother can become a gursha challenge you must answer', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: family, playerValues: [], playerTraits: [] });
    let found: Challenge | undefined;
    for (let s = 0; s < 40 && !found; s++) found = counterMove(ctx, { move: 'compliment', target: 'mother', outcome: 'land' }, makeRng(s), {}, ETHIOPIA_FAMILY).challenge;
    expect(found).toBeDefined();
    expect(resolveChallenge(found!, 'defer').deltas.standing?.mother).toBeGreaterThan(0);
    expect(resolveChallenge(found!, 'excuse').deltas.standing?.mother).toBeLessThan(0);
  });
});
