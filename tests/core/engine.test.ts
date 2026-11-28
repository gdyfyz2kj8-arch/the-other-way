import { describe, it, expect } from 'vitest';
import { isoToScreen, screenToIso } from '../../src/core/iso';
import { findPath } from '../../src/core/path';
import { newSceneCtx, resolveMove, type Actor } from '../../src/core/social';

describe('iso', () => {
  it('round-trips tile -> screen -> tile', () => {
    for (const [tx, ty] of [[0, 0], [3, 7], [9, 2]]) {
      const { x, y } = isoToScreen(tx, ty);
      // aim at the middle of the diamond
      expect(screenToIso(x, y + 32)).toEqual({ tx, ty });
    }
  });
});

describe('path', () => {
  const grid = [
    [0, 0, 0, 0],
    [1, 1, 1, 0],
    [0, 0, 0, 0],
  ];
  it('walks around a wall', () => {
    const p = findPath(grid, [0, 0], [0, 2]);
    expect(p[0]).toEqual([0, 0]);
    expect(p[p.length - 1]).toEqual([0, 2]);
    expect(p.every(([x, y]) => grid[y][x] !== 1)).toBe(true);
  });
  it('path to blocked tile returns nearest reachable', () => {
    const p = findPath(grid, [0, 0], [1, 1]);
    const end = p[p.length - 1];
    expect(grid[end[1]][end[0]]).not.toBe(1);
    expect(Math.abs(end[0] - 1) + Math.abs(end[1] - 1)).toBe(1);
  });
  it('returns just the start when already there', () => {
    expect(findPath(grid, [3, 0], [3, 0])).toEqual([[3, 0]]);
  });
});

const actor = (id: string, role: Actor['role'], pride = 50): Actor => ({ id, name: id, role, pride, traits: [] });

describe('social', () => {
  const actors = [actor('partner', 'partner'), actor('mother', 'mother'), actor('brother', 'brother'), actor('elder', 'elder', 80)];

  it('2 AP per round; a third move is refused', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: false, actors, playerValues: [], playerTraits: [] });
    expect(resolveMove(ctx, 'compliment', 'mother', 0.9).ok).toBe(true);
    expect(resolveMove(ctx, 'compliment', 'mother', 0.9).ok).toBe(true);
    const third = resolveMove(ctx, 'compliment', 'mother', 0.9);
    expect(third.ok).toBe(false);
    expect(third.outcome).toBe('no-ap');
  });

  it('holding hands in public at PDA tolerance 2 always fails and costs family standing', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors, playerValues: [], playerTraits: [] });
    const res = resolveMove(ctx, 'hold-hands', 'partner', 0.99);
    expect(res.outcome).toBe('offend');
    expect(res.deltas.standing?.mother).toBe(-10);
    expect(res.deltas.standing?.elder).toBe(-10);
  });

  it('show-off raises player pride by 5', () => {
    const ctx = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors, playerValues: [], playerTraits: [] });
    expect(resolveMove(ctx, 'show-off', 'brother', 0.5).deltas.playerPride).toBe(5);
  });

  it('share-true lands on a humble target, fails on a proud one at the same roll', () => {
    const humble = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors: [actor('partner', 'partner', 0)], playerValues: [], playerTraits: [] });
    const proud = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors: [actor('partner', 'partner', 100)], playerValues: [], playerTraits: [] });
    expect(resolveMove(humble, 'share-true', 'partner', 0.35).outcome).toBe('land');
    expect(resolveMove(proud, 'share-true', 'partner', 0.35).outcome).not.toBe('land');
  });

  it('deferring when you value Independence breaks a value and drains spirit', () => {
    const ctx = newSceneCtx({ pdaTolerance: 3, isPublic: false, actors, playerValues: ['Independence'], playerTraits: [] });
    const res = resolveMove(ctx, 'defer', 'elder', 0.5);
    expect(res.deltas.spirit).toBeLessThan(0);
    expect(res.valueBroken).toBe('Independence');
  });
});
