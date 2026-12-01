import { describe, it, expect } from 'vitest';
import { ETHIOPIA, ETHIOPIA_SCENES } from '../../src/data/ethiopia';
import { earnedReward, forbiddenMove } from '../../src/data/scenes';
import { availability, pickFightTopic } from '../../src/core/calendar';
import { newGame } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';

const game = () => newGame(42, generateCharacter(1, 'f', 'us'));

describe("the elders' negotiation (shimagle)", () => {
  const def = ETHIOPIA_SCENES.shimagle;
  it('is 8 actions at tense stakes', () => {
    expect(def.spec.actions).toBe(8);
    expect(def.spec.stakes).toBe('tense');
  });
  it('speaking out of turn to the family offends, but talking to your own elder is fine', () => {
    expect(forbiddenMove(def, 'joke', 'elder')?.outcome).toBe('offend');
    expect(forbiddenMove(def, 'share-yours', 'mother')?.outcome).toBe('offend');
    expect(forbiddenMove(def, 'joke', 'advocate')).toBeNull();
    expect(forbiddenMove(def, 'defer', 'elder')).toBeNull();
  });
  it('honoring three moments with the family on side wins approval', () => {
    expect(earnedReward(def, 2, { etiquettes: [], friends: 0 }, 60)).toEqual({});
    expect(earnedReward(def, 3, { etiquettes: [], friends: 0 }, 60).approval).toBe(true);
    expect(earnedReward(def, 3, { etiquettes: [], friends: 0 }, 30)).toEqual({}); // family not on side
  });
});

describe('the big fight', () => {
  const def = ETHIOPIA_SCENES.fight;
  it('is 9 private actions and ends in a conflict-style choice', () => {
    expect(def.spec.actions).toBe(9);
    expect(def.spec.isPublic).toBe(false);
    expect(def.finale).toBe('conflict');
  });
  it('fight topics each touch a core value', () => {
    for (const t of Object.values(ETHIOPIA.fights)) expect(t.value.length).toBeGreaterThan(0);
    expect(ETHIOPIA.fights[pickFightTopic(game())]).toBeDefined();
  });
});

describe('calendar', () => {
  it('dinner, coffee and Merkato are always open; the elders meet from week 4; fights start week 6 after approval', () => {
    const g = game();
    expect(availability(g, 'dinner').open).toBe(true);
    expect(availability(g, 'shimagle').open).toBe(false);
    g.week = 4;
    expect(availability(g, 'shimagle').open).toBe(true);
    expect(availability(g, 'fight').open).toBe(false);
    g.flags.approved = true;
    g.week = 6;
    expect(availability(g, 'fight').open).toBe(true);
    expect(availability(g, 'shimagle').open).toBe(false); // already approved
  });
});
