import { describe, it, expect } from 'vitest';
import { stageFor, perceive, canPreview, STAGES } from '../../src/core/competence';
import { resolveConflict } from '../../src/core/conflict';
import { newSceneCtx, resolveMove, type Actor } from '../../src/core/social';
import { CULTURES } from '../../src/data/cultures';

describe('competence ladder (Hargie)', () => {
  it('climbs four stages with experience', () => {
    expect([0, 30, 60, 90].map(stageFor)).toEqual([1, 2, 3, 4]);
    expect(STAGES[1].name).toBe('Unconscious incompetence');
  });
  it('at stage 1 you think a blunder went fine; from stage 2 you see the truth', () => {
    expect(perceive('offend', 1)).toBe('land');
    expect(perceive('flat', 1)).toBe('land');
    expect(perceive('offend', 2)).toBe('offend');
  });
  it('only stage 3+ previews how a move will land', () => {
    expect([1, 2, 3, 4].map((s) => canPreview(s as 1 | 2 | 3 | 4))).toEqual([false, false, true, true]);
  });
});

describe('conflict styles (Romano)', () => {
  it('submission buys peace now and drains spirit for weeks after', () => {
    const r = resolveConflict('submission', { roll: 0.5, vulnerability: 0 });
    expect(r.deltas.loveThem).toBeGreaterThan(0);
    expect(r.lingering).toEqual({ spirit: -2, weeks: 6 });
  });
  it('compromise is lose-lose', () => {
    const r = resolveConflict('compromise', { roll: 0.5, vulnerability: 0 });
    expect(r.deltas.loveThem).toBeLessThan(0);
    expect(r.deltas.loveYou).toBeLessThan(0);
  });
  it('obliteration bonds the couple and costs every family relationship', () => {
    const r = resolveConflict('obliteration', { roll: 0.5, vulnerability: 0 });
    expect(r.deltas.loveThem).toBeGreaterThan(0);
    expect(r.familyStanding).toBe(-8);
  });
  it('consensus is win-win but costs two weeks, and needs vulnerability', () => {
    const won = resolveConflict('consensus', { roll: 0.4, vulnerability: 2 });
    expect(won.style).toBe('consensus');
    expect(won.weeksCost).toBe(2);
    expect(won.deltas.loveThem).toBeGreaterThan(0);
    expect(won.deltas.loveYou).toBeGreaterThan(0);
    const lost = resolveConflict('consensus', { roll: 0.4, vulnerability: 0 });
    expect(lost.style).toBe('consensus');
    expect(lost.failed).toBe(true);
    expect(lost.text).toMatch(/fails/);
    expect(lost.text.toLowerCase()).not.toMatch(/split/);
    expect(lost.deltas.loveThem).toBeLessThan(0);
    const short = resolveConflict('consensus', { roll: 0.01, vulnerability: 1 });
    expect(short.failed).toBe(true);
    expect(short.style).toBe('consensus');
    const carried = resolveConflict('consensus', { roll: 0.99, vulnerability: 1 });
    expect(carried.failed).toBeUndefined();
    expect(carried.deltas.loveThem).toBeGreaterThan(0);
  });
});

const actor = (id: string, role: Actor['role'], pride = 50): Actor => ({ id, name: id, role, pride, traits: [] });

describe('adaptation vs. changing who you are (Prokopchak)', () => {
  it('deferring to an elder is adaptation: no spirit cost, even if you value Independence', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: false, actors: [actor('elder', 'elder')], playerValues: ['Independence'], playerTraits: [], closeness: 50 });
    const r = resolveMove(ctx, 'defer', 'elder', 0.5);
    expect(r.deltas.spirit ?? 0).toBe(0);
    expect(r.valueBroken).toBeUndefined();
    expect(r.adaptation).toBe(true);
  });
});

describe('self-disclosure pacing', () => {
  it('the same honest moment lands when close and backfires when too early', () => {
    const early = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors: [actor('partner', 'partner', 40)], playerValues: [], playerTraits: [], closeness: 15 });
    const close = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors: [actor('partner', 'partner', 40)], playerValues: [], playerTraits: [], closeness: 80 });
    expect(resolveMove(early, 'share-true', 'partner', 0.45).outcome).not.toBe('land');
    expect(resolveMove(close, 'share-true', 'partner', 0.45).outcome).toBe('land');
  });
});

describe('inside phrases', () => {
  it('needs at least one shared phrase, and is the strongest love move', () => {
    const none = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors: [actor('partner', 'partner')], playerValues: [], playerTraits: [], closeness: 50 });
    expect(resolveMove(none, 'inside-joke', 'partner', 0.9).ok).toBe(false);
    const some = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors: [actor('partner', 'partner')], playerValues: [], playerTraits: [], closeness: 50, insidePhrases: ['ቆንጆ honey'] });
    const r = resolveMove(some, 'inside-joke', 'partner', 0.9);
    expect(r.outcome).toBe('land');
    expect(r.deltas.loveThem).toBeGreaterThanOrEqual(10);
  });
});

describe('culture data', () => {
  it('Ethiopia, from WVS Wave 7: PDA 2, family approval 4, and religion, marriage and family as taboo topics', () => {
    expect(CULTURES.ethiopia).toMatchObject({ pdaTolerance: 2, familyApproval: 4 });
    expect(CULTURES.ethiopia.taboos).toEqual(['religion', 'marriage', 'family']);
  });
});
