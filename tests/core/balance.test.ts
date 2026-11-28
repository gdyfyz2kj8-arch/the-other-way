import { describe, it, expect } from 'vitest';
import { newSceneCtx, resolveMove } from '../../src/core/social';
import { gainScale, familyGainScale, weeklyDrift, proofChance, BALANCE } from '../../src/core/balance';
import { newGame } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';
import { endWeek, curtainCall } from '../../src/core/week';
import { meetFriend } from '../../src/core/friends';
import { simulate, type Policy } from '../../scripts/sim';

const ctx = () => newSceneCtx({
  pdaTolerance: 2, isPublic: false, actions: 10, playerValues: ['Honesty', 'Faith', 'Humor'], playerTraits: ['Shy', 'Patient'],
  actors: [{ id: 'partner', name: 'Selam', role: 'partner', pride: 40, traits: ['Shy', 'Patient'] }, { id: 'mother', name: 'Almaz', role: 'mother', pride: 60, traits: ['Proud', 'Stubborn'] }],
});

describe('repeating yourself', () => {
  it('the same move on the same person pays half the second time and falls flat the third', () => {
    const c = ctx();
    const a = resolveMove(c, 'defer', 'mother', 0.9);
    const b = resolveMove(c, 'defer', 'mother', 0.9);
    const z = resolveMove(c, 'defer', 'mother', 0.9);
    expect(a.deltas.standing!.mother).toBe(6);
    expect(b.deltas.standing!.mother).toBe(3);
    expect(z.outcome).toBe('flat');
    expect(z.text).toMatch(/opinions/);
  });
  it('a different person, or a different move, is fresh', () => {
    const c = ctx();
    resolveMove(c, 'defer', 'mother', 0.9);
    expect(resolveMove(c, 'defer', 'partner', 0.9).deltas.loveThem).toBe(6);
    expect(resolveMove(c, 'ask-theirs', 'mother', 0.9).deltas.standing!.mother).toBe(5);
  });
  it('costs are never discounted: a third offending move still hurts', () => {
    const c = ctx();
    for (let i = 0; i < 2; i++) resolveMove(c, 'hold-hands', 'mother', 0.5);
    expect(resolveMove(c, 'hold-hands', 'mother', 0.5).deltas.standing!.mother).toBe(-15);
  });
});

describe('diminishing returns and drift', () => {
  it('love is easy to grow from the middle and hard at the top', () => {
    expect(gainScale(40)).toBe(1);
    expect(gainScale(75)).toBeCloseTo(0.25, 2);
    expect(gainScale(100)).toBe(BALANCE.floor);
    expect(familyGainScale(40)).toBe(1);
    expect(familyGainScale(90)).toBeLessThan(0.15);
  });
  it('love fades faster from the heights, apart, and once married', () => {
    expect(weeklyDrift(60, true)).toBe(1);
    expect(weeklyDrift(90, true)).toBe(2);
    expect(weeklyDrift(60, false)).toBe(2);
    expect(weeklyDrift(60, true, true)).toBe(2);
  });
  it('a week alone costs love; a week together costs less', () => {
    const g = newGame(3, generateCharacter(3, 'f', 'us'));
    const before = g.meters.loveThem;
    endWeek(g);
    const alone = before - g.meters.loveThem;
    g.flags.togetherWeek = g.week;
    const mid = g.meters.loveThem;
    endWeek(g);
    expect(mid - g.meters.loveThem).toBeLessThan(alone);
  });
});

describe('spirit, family and suspicion over time', () => {
  it('friends lift your spirit every week', () => {
    const g = newGame(4, generateCharacter(4, 'm', 'us'));
    g.secret = { ...g.secret, active: false, revealed: true };
    g.meters.spirit = 60;
    endWeek(g);
    const lonely = g.meters.spirit;
    g.friends.push({ ...meetFriend(9, 'language exchange'), metThrough: 'language exchange', closeness: 30 });
    endWeek(g);
    expect(g.meters.spirit).toBeGreaterThan(lonely);
  });
  it('families forgive slowly; suspicion cools when nothing feeds it', () => {
    const g = newGame(5, generateCharacter(5, 'f', 'us'));
    g.standing.mother = 5;
    g.meters.suspicion = 50;
    endWeek(g);
    expect(g.standing.mother).toBe(6);
    expect(g.meters.suspicion).toBe(49);
  });
  it('an accusation needs proof', () => {
    expect(proofChance(40)).toBeLessThan(0.3);
    expect(proofChance(80)).toBeGreaterThan(0.9);
  });
  it('a secret you never confessed comes out at the Tell-All', () => {
    const g = newGame(6, generateCharacter(6, 'f', 'us'));
    expect(curtainCall(g).length).toBeGreaterThan(0);
    expect(g.secret.revealed).toBe(true);
    expect(g.log.some((l) => l.kind === 'tellall-bombshell')).toBe(true);
    expect(curtainCall(g)).toEqual([]); // only once
  });
});

describe('the year, simulated (keeps the game in its sweet spot)', () => {
  const runs = (p: Policy, n = 120) => Array.from({ length: n }, (_, i) => simulate(5000 + i, p));
  it('careful play earns True Love about half the time with a sincere partner, never by default', () => {
    const sincere = runs('thoughtful').filter((r) => r.motive === 'sincere');
    const rate = sincere.filter((r) => r.ending === 'true-love').length / sincere.length;
    expect(rate).toBeGreaterThan(0.3);
    expect(rate).toBeLessThan(0.8);
  });
  it('spamming the best move never maxes love, and never gets you married', () => {
    const rs = runs('spammer', 60);
    expect(rs.every((r) => r.maxedWeek === null)).toBe(true);
    expect(rs.every((r) => r.marriedWeek === null)).toBe(true);
  });
  it('a casual player still reaches the wedding, and a schemer can still fool them', () => {
    const rs = runs('casual');
    expect(rs.filter((r) => r.marriedWeek).length / rs.length).toBeGreaterThan(0.8);
    const schemers = rs.filter((r) => r.motive !== 'sincere');
    expect(schemers.some((r) => r.ending === 'technically-married')).toBe(true);
  });
});
