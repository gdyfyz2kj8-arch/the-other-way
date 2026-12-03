import { describe, it, expect } from 'vitest';
import { generateCharacter } from '../../src/core/characters';
import { newGame } from '../../src/core/state';
import { save, load, SAVE_KEY } from '../../src/core/save';
import { findPath } from '../../src/core/path';
import { resolveConflict } from '../../src/core/conflict';
import {
  ARENAS, COMPOUND_RETURN, arenaById, consensusSucceeded, dreamShade, enterPocket,
  fightTension, isFightOrigin, pathGrid, plantSouvenir, returnTile, rollArena,
  settleInterrupted, tensionBand, tintSvg, walkAway, wobbleAmp, wobblePoints,
} from '../../src/core/fightSmoke';

const game = (seed = 11) => newGame(seed, generateCharacter(seed, 'f', 'us'));

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe('fight pocket arenas', () => {
  it('rolls a fresh arena per fight and keeps that roll until the fight is over', () => {
    expect(rollArena(() => 0)).toBe('swamp-island');
    expect(rollArena(() => 0.5)).toBe('fungal-ring');
    expect(rollArena(() => 0.99)).toBe('fog-stair');
    const g = game();
    g.pos.tile = [6, 6];
    const first = enterPocket(g, [6, 4], 'day', () => 0);
    expect(first.arena).toBe('swamp-island');
    expect(enterPocket(g, [1, 1], 'night', () => 0.99).arena).toBe('swamp-island');
    returnTile(g);
    g.pos.tile = [6, 6];
    expect(enterPocket(g, [6, 4], 'day', () => 0.99).arena).toBe('fog-stair');
  });

  it('keeps every exit on a walkable tile you can reach from where you start', () => {
    for (const id of ARENAS) {
      const arena = arenaById(id);
      const grid = pathGrid(arena.grid);
      expect(grid[arena.start[1]][arena.start[0]]).toBe(0);
      expect(grid[arena.partner[1]][arena.partner[0]]).toBe(0);
      for (const exit of arena.exits) {
        expect(grid[exit[1]][exit[0]]).toBe(0);
        const path = findPath(grid, arena.start, exit);
        expect(path[path.length - 1]).toEqual(exit);
        expect(path.length).toBeGreaterThan(1);
      }
    }
  });
});

describe('ink tension', () => {
  it('quantizes into three bands and only wobbles harder as the band rises', () => {
    expect(tensionBand(0)).toBe(0);
    expect(tensionBand(0.32)).toBe(0);
    expect(tensionBand(1 / 3)).toBe(1);
    expect(tensionBand(0.66)).toBe(1);
    expect(tensionBand(2 / 3)).toBe(2);
    expect(wobbleAmp(0)).toBeLessThan(wobbleAmp(1));
    expect(wobbleAmp(1)).toBeLessThan(wobbleAmp(2));
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 4 }];
    expect(wobblePoints(pts, 9, wobbleAmp(1))).toEqual(wobblePoints(pts, 9, wobbleAmp(1)));
    expect(wobblePoints(pts, 9, wobbleAmp(0))).not.toEqual(wobblePoints(pts, 9, wobbleAmp(2)));
  });

  it('tightens when actions and challenges are spent, and eases when someone is honest', () => {
    const calm = fightTension({ apRemaining: 9, apMax: 9, failedChallenges: 0, challengesSeen: 0, vulnerability: 3 });
    const tight = fightTension({ apRemaining: 1, apMax: 9, failedChallenges: 3, challengesSeen: 3, vulnerability: 0 });
    expect(calm).toBeLessThan(0.2);
    expect(tight).toBeGreaterThan(0.8);
    expect(tensionBand(calm)).toBe(0);
    expect(tensionBand(tight)).toBe(2);
  });
});

describe('dementia and mania color', () => {
  it('dulls a bright color for the pocket and lifts it toward gold for a makeup', () => {
    const lawn = 0x88ee66;
    const dull = dreamShade(lawn, 'dementia');
    const gold = dreamShade(lawn, 'mania');
    const max = (n: number) => Math.max((n >> 16) & 255, (n >> 8) & 255, n & 255);
    expect(max(dull)).toBeLessThan(max(lawn));
    expect(gold).not.toBe(lawn);
    expect(tintSvg('<path fill="#88ee66" stroke="#1d1712"/>', 'dementia')).toContain('stroke="#1d1712"');
    expect(tintSvg('<path fill="#88ee66"/>', 'dementia')).not.toContain('#88ee66');
  });
});

describe('origin, exits, and old saves', () => {
  it('saves the origin tiles and restores them, and a normal scene still goes to [5, 8]', () => {
    const g = game();
    g.pos.tile = [6, 6];
    const before = g.meters.loveThem;
    const origin = enterPocket(g, [6, 4], 'day');
    expect(origin.tile).toEqual([6, 6]);
    expect(origin.partnerTile).toEqual([6, 4]);
    expect(origin.timeOfDay).toBe('day');
    expect(ARENAS).toContain(origin.arena);
    expect(g.flags.dream).toBe('dementia');
    expect(g.pos.tile).toEqual([6, 6]);
    expect(enterPocket(g, [1, 1], 'night')).toBe(origin);

    expect(returnTile(g)).toEqual([6, 6]);
    expect(g.fightOrigin).toBeUndefined();
    expect(g.flags.dream).toBeUndefined();
    expect(g.souvenirs).toHaveLength(1);
    expect(g.souvenirs![0].tile).not.toEqual([6, 6]);
    expect(Math.abs(g.souvenirs![0].tile[0] - 6) + Math.abs(g.souvenirs![0].tile[1] - 6)).toBeLessThanOrEqual(2);
    expect(g.souvenirs![0].map).toBe('compound');
    expect(returnTile(g)).toEqual(COMPOUND_RETURN);
    expect(g.souvenirs).toHaveLength(1);
    expect(g.meters.loveThem).toBe(before);
  });

  it('walk away nicks love and spirit and does not count as working it out', () => {
    const g = game();
    g.pos.tile = [6, 6];
    enterPocket(g, [6, 4], 'day');
    const loveThem = g.meters.loveThem;
    const loveYou = g.meters.loveYou;
    const text = walkAway(g, 'Where we will live');
    expect(text.toLowerCase()).toContain('walked away');
    expect(g.meters.loveThem).toBe(loveThem - 4);
    expect(g.meters.loveYou).toBe(loveYou - 2);
    expect(g.lingering.some((l) => l.spirit < 0 && l.why.includes('walked away'))).toBe(true);
    expect(g.flags.fights).toBe(1);
    expect(g.log.some((e) => e.kind === 'big-fight' && e.text.includes('Walked away'))).toBe(true);
    expect(g.flags.dream).toBe('dementia');
    const won = resolveConflict('consensus', { roll: 0.9, vulnerability: 3 });
    const lost = resolveConflict('consensus', { roll: 0.1, vulnerability: 0 });
    expect(consensusSucceeded(won)).toBe(true);
    expect(consensusSucceeded(lost)).toBe(false);
    expect(consensusSucceeded(null)).toBe(false);
  });

  it('a reload mid-fight keeps the same pocket, and an exit leaves the mushroom', () => {
    const g = game();
    g.pos.tile = [6, 6];
    const origin = enterPocket(g, [6, 4], 'day', () => 0.5);
    settleInterrupted(g);
    expect(g.souvenirs).toBeUndefined();
    expect(g.fightOrigin?.arena).toBe(origin.arena);
    expect(g.flags.dream).toBe('dementia');
    expect(g.pos.tile).toEqual([6, 6]);

    g.fightOrigin!.exiting = true;
    plantSouvenir(g, g.fightOrigin!);
    settleInterrupted(g);
    expect(g.souvenirs).toHaveLength(1);
    expect(g.souvenirs![0].tile).not.toEqual([6, 6]);
    expect(g.pos.tile).toEqual([6, 6]);
    expect(g.fightOrigin).toBeUndefined();
  });

  it('keeps a souvenir in the save, and an old save without one still loads', () => {
    const storage = memStorage();
    const g = game(3);
    g.pos.tile = [6, 6];
    const origin = enterPocket(g, [6, 4], 'day');
    returnTile(g);
    expect(save(g, storage).ok).toBe(true);
    const back = load(storage)!;
    expect(back.souvenirs).toEqual(g.souvenirs);
    expect(back.fightOrigin).toBeUndefined();
    expect(isFightOrigin(origin)).toBe(true);

    const old = JSON.parse(JSON.stringify(game(8))) as Record<string, unknown>;
    delete old.souvenirs;
    delete old.fightOrigin;
    delete (old.flags as Record<string, unknown>).dream;
    storage.setItem(SAVE_KEY, JSON.stringify(old));
    const loaded = load(storage)!;
    expect(loaded.player).toBeTruthy();
    expect(loaded.partner).toBeTruthy();
    expect(loaded.souvenirs).toBeUndefined();
    expect(loaded.fightOrigin).toBeUndefined();
    expect(loaded.week).toBe(1);

    storage.setItem(SAVE_KEY, JSON.stringify({ ...old, souvenirs: [{ map: 'compound', tile: 'nope' }], fightOrigin: { tile: [1] } }));
    const cleaned = load(storage)!;
    expect(cleaned.souvenirs).toEqual([]);
    expect(cleaned.fightOrigin).toBeUndefined();
    expect(cleaned.v).toBe(1);
  });
});
