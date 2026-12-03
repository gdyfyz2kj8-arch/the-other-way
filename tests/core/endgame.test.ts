import { describe, it, expect } from 'vitest';
import { nextScheme, applySchemeChoice } from '../../src/core/scheme';
import { computeEnding } from '../../src/core/endings';
import { libraryTellAll } from '../../src/core/tellall/library';
import { newGame, type GameState } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';

const game = (motive: GameState['partner']['motive']): GameState => {
  const g = newGame(7, generateCharacter(2, 'f', 'us'));
  g.partner.motive = motive;
  g.flags.married = true;
  return g;
};

describe('married-life schemes', () => {
  it('a money-motivated partner escalates asks, and complying drains your savings', () => {
    const g = game('money');
    const first = nextScheme(g)!;
    expect(first).toBeDefined();
    const before = g.player.money;
    applySchemeChoice(g, first, 'comply');
    expect(g.player.money).toBeLessThan(before);
    const second = nextScheme(g)!;
    expect(second.id).not.toBe(first.id); // it escalates
  });
  it('asking questions raises suspicion; refusing a sincere partner costs love', () => {
    const shady = game('money');
    const ask = nextScheme(shady)!;
    const s0 = shady.meters.suspicion;
    applySchemeChoice(shady, ask, 'ask');
    expect(shady.meters.suspicion).toBeGreaterThan(s0);

    const kind = game('sincere');
    const innocent = nextScheme(kind)!;
    const l0 = kind.meters.loveThem;
    applySchemeChoice(kind, innocent, 'refuse');
    expect(kind.meters.loveThem).toBeLessThan(l0);
  });
  it('a sincere partner also makes asks, so asks alone prove nothing', () => {
    expect(nextScheme(game('sincere'))).toBeDefined();
  });
  it('no schemes before the wedding', () => {
    const g = game('money');
    g.flags.married = false;
    expect(nextScheme(g)).toBeNull();
  });
});

describe('endings', () => {
  it('spirit at zero is the Flight Home', () => {
    const g = game('sincere');
    g.meters.spirit = 0;
    expect(computeEnding(g)).toBe('flight-home');
  });
  it('exposing a schemer with your money intact is Wise as Sheba', () => {
    const g = game('money');
    g.flags.exposed = true;
    expect(computeEnding(g)).toBe('wise-as-sheba');
  });
  it('surviving the year married to an undetected schemer who drained you is Technically Married', () => {
    const g = game('money');
    g.week = 52;
    g.flags.drained = 30000;
    expect(computeEnding(g)).toBe('technically-married');
  });
  it('a sincere partner, mutual love, intact spirit is True Love', () => {
    const g = game('sincere');
    g.week = 52;
    Object.assign(g.meters, { loveYou: 80, loveThem: 80, spirit: 70 });
    for (const k of Object.keys(g.standing)) g.standing[k] = 60;
    expect(computeEnding(g)).toBe('true-love');
  });
  it('a sincere marriage that survived but cooled is Good on Paper', () => {
    const g = game('sincere');
    g.week = 52;
    Object.assign(g.meters, { loveYou: 50, loveThem: 55, spirit: 70 });
    expect(computeEnding(g)).toBe('good-on-paper');
  });
  it('married and loved but hollowed out is Lost Myself', () => {
    const g = game('sincere');
    g.week = 52;
    Object.assign(g.meters, { loveYou: 80, loveThem: 80, spirit: 20 });
    expect(computeEnding(g)).toBe('lost-myself');
  });
});

describe('Tell-All from the line library', () => {
  it('writes a host-led script using the real moments, the bombshell and the ending', () => {
    const g = game('money');
    g.week = 52;
    g.log.push({ week: 3, kind: 'hidden-blunder', text: 'Thought "Joke" with Saba went great. It did not.', weight: 8 });
    g.log.push({ week: 20, kind: 'secret-caught', text: 'The Dollar Sonnets: got caught (shaken)', weight: 10 });
    const lines = libraryTellAll(g, 'technically-married', 1);
    expect(lines.length).toBeGreaterThanOrEqual(8);
    expect(lines[0].speaker).toBe('HOST');
    const all = lines.map((l) => l.text).join(' ');
    expect(all).toMatch(/week 20/i);
    expect(all).toMatch(/Dollar Sonnets/);
    expect(lines[lines.length - 1].speaker).toBe('VERDICT');
  });
  it('two runs with different seeds read differently', () => {
    const g = game('sincere');
    g.log.push({ week: 5, kind: 'etiquette', text: 'Earned the Coffee Ceremony etiquette', weight: 5 });
    expect(libraryTellAll(g, 'true-love', 1).map((l) => l.text)).not.toEqual(libraryTellAll(g, 'true-love', 2).map((l) => l.text));
  });
});
