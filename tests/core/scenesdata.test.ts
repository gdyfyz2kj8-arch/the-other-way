import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { ETHIOPIA_SCENES } from '../../src/data/ethiopia';
import { earnedReward } from '../../src/data/scenes';
import { counterMove } from '../../src/core/counter';
import { newSceneCtx, type Actor } from '../../src/core/social';
import { makeRng } from '../../src/core/rng';
import { pct } from '../../src/core/wvs';
import { rivalryReason } from '../../src/core/family';
import { allScenes } from '../../src/data/pack';
import { PACKS, availablePacks } from '../../src/data/packs';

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

  it('keeps survey question numbers out of the lines a player reads', () => {
    for (const pack of availablePacks()) {
      const scenes = allScenes(pack);
      const lines = [
        ...Object.values(scenes).flatMap((s) => [s.intro, s.endLine]),
        ...Object.values(pack.fights).map((f) => f.setup('Abebe')),
        pack.fast ? pack.fast.prompt('Abebe') : '',
      ];
      for (const line of lines) {
        expect(line, pack.id).not.toMatch(/Q\d+/);
        expect(line, pack.id).not.toMatch(/['"]/);
      }
      // Fights build their opening from title + setup. The scene intro stays blank.
      expect(scenes.fight.intro, pack.id).toBe('');
    }
  });

  it('the layout check still uses the longest name and the longest family-politics line', () => {
    const names = readFileSync(new URL('../../src/core/characters.ts', import.meta.url), 'utf8');
    const block = names.split('const NAMES')[1].split('const TOWNS')[0];
    const longest: Record<string, string> = {};
    for (const m of block.matchAll(/\n  (\w+): \{([\s\S]*?)\n  \}/g)) {
      const pool = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]);
      longest[m[1]] = pool.reduce((a, b) => (b.length > a.length ? b : a));
    }
    expect(longest).toMatchObject({
      ethiopia: 'Bethlehem', mexico: 'Juan Carlos', japan: 'Hiroshi',
      egypt: 'Shaimaa', philippines: 'Christian', vietnam: 'Phương',
    });
    const politics = ([['mother', 'brother'], ['brother', 'elder'], ['mother', 'elder']] as const).map((pair) => {
      const rivals: [string, string] = [pair[0], pair[1]];
      return `Family politics: ${rivalryReason({ rivals })}`;
    });
    const longestLine = politics.reduce((a, b) => (b.length > a.length ? b : a));
    expect(longestLine).toBe('Family politics: The mother has never forgiven the brother for selling the family car. Every kindness you show him, she files away.');
  });

  it('rounds Ethiopia Q37 to 79 percent in the children-fight note', () => {
    // 0.7854 rounds to 79, not 78. The US share 0.1021 rounds to 10.
    expect(Math.round(pct('ethiopia', 'Q37')! * 100)).toBe(79);
    expect(Math.round(pct('us', 'Q37')! * 100)).toBe(10);
    const src = readFileSync(new URL('../../src/data/ethiopia/fights.ts', import.meta.url), 'utf8');
    expect(src).toContain('79% in Ethiopia call children a duty to society, 10% in the US (Q37)');
    expect(src).not.toContain('78%');
  });
});
