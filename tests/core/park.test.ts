import { describe, it, expect } from 'vitest';
import { newGame, type GameState } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';
import { save, SAVE_KEY } from '../../src/core/save';
import {
  PARK_KEY, coupleKey, endingOf, finaleRoute, loadPark, parkCast, rememberCouple,
} from '../../src/core/park';
import { GAME_OVER_LINE, LEFT_OPEN, RIGHT_OPEN, SIGN_DEMENTIA, SIGN_MANIA, SLOTS, mazeWalls } from '../../src/art/finaleMap';
import { DUSK_INK, DUSK_PLATE, INK, PLATE } from '../../src/ui/ink';

const mem = () => {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
  } as Storage;
};

const game = (motive: GameState['partner']['motive'] = 'sincere') => {
  const g = newGame(7, generateCharacter(2, 'f', 'us'));
  g.partner.motive = motive;
  g.flags.married = true;
  g.week = 53;
  return g;
};

const loved = (g: GameState) => {
  Object.assign(g.meters, { loveYou: 80, loveThem: 80, spirit: 70 });
  for (const k of Object.keys(g.standing)) g.standing[k] = 60;
  return g;
};

describe('finale route', () => {
  it('sends a real marriage to the park and a breakup into separate mazes', () => {
    expect(finaleRoute('true-love')).toBe('park');
    expect(finaleRoute('good-on-paper')).toBe('park');
    expect(finaleRoute('flight-home')).toBe('split');
    expect(finaleRoute('wise-as-sheba')).toBe('split');
    expect(finaleRoute('technically-married')).toBe('lost');
    expect(finaleRoute('lost-myself')).toBe('lost');
  });
  it('trusts the ending the Tell-All already stored', () => {
    const g = game();
    g.meters.spirit = 0;
    g.flags.ending = 'true-love';
    expect(endingOf(g)).toBe('true-love');
    expect(finaleRoute(endingOf(g))).toBe('park');
  });
  it('uses the meters when the Tell-All has not chosen yet', () => {
    expect(endingOf(loved(game()))).toBe('true-love');
    const home = game();
    home.meters.spirit = 0;
    expect(endingOf(home)).toBe('flight-home');
  });
});

describe('mushroom park storage', () => {
  it('adds a couple once, and a breakup does not', () => {
    const st = mem();
    const g = loved(game());
    g.insidePhrases = ['ቆንጆ honey'];
    const first = rememberCouple(g, st);
    expect(first.fresh).toBe(true);
    expect(first.couple?.week).toBe(52);
    expect(first.couple?.line).toContain('ቆንጆ honey');
    expect(first.couple?.line).toContain('going to be okay');
    const again = rememberCouple(g, st);
    expect(again.fresh).toBe(false);
    expect(loadPark(st).couples).toHaveLength(1);
    expect(loadPark(st).couples[0].id).toBe(coupleKey(g));

    const left = game();
    left.meters.spirit = 0;
    left.flags.ending = 'flight-home';
    expect(rememberCouple(left, st).couple).toBeNull();
    expect(loadPark(st).couples).toHaveLength(1);
  });
  it('survives a new run and a wiped save', () => {
    const st = mem();
    rememberCouple(loved(game()), st);
    const before = loadPark(st);
    save(newGame(3, generateCharacter(4, 'm', 'us')), st);
    expect(loadPark(st)).toEqual(before);
    st.removeItem(SAVE_KEY);
    expect(loadPark(st).couples).toHaveLength(1);
    expect(st.getItem(PARK_KEY)).toBeTruthy();
  });
  it('ignores corrupt, wrong-version, and broken entries', () => {
    const st = mem();
    st.setItem(PARK_KEY, '{');
    expect(loadPark(st).couples).toEqual([]);
    st.setItem(PARK_KEY, JSON.stringify({ v: 9, couples: [{ id: 'x' }] }));
    expect(loadPark(st).couples).toEqual([]);
    const good = {
      id: 'ok', at: 2, week: 80, country: 'japan', ending: 'true-love',
      player: { name: 'A', gender: 'f', faceSeed: 1, region: 'any' },
      partner: { name: 'B', gender: 'm', faceSeed: 2, region: 'east-asia' },
      line: 'You stayed.',
    };
    st.setItem(PARK_KEY, JSON.stringify({
      v: 1,
      couples: [good, { id: 'bad' }, null, 'nope', { ...good, id: 'no-gender', player: { ...good.player, gender: 'x' } }],
    }));
    const loaded = loadPark(st);
    expect(loaded.couples).toHaveLength(1);
    expect(loaded.couples[0].week).toBe(52);
    expect(loaded.couples[0].country).toBe('japan');
  });
  it('seats the 12 most recent and hangs the older ones as lanterns', () => {
    const couples = Array.from({ length: 40 }, (_, i) => ({
      id: `c${i}`, at: i, week: 52, country: 'ethiopia', ending: 'true-love' as const,
      player: { name: 'A', gender: 'f' as const, faceSeed: i, region: 'any' as const },
      partner: { name: 'B', gender: 'm' as const, faceSeed: i + 100, region: 'east-africa' as const },
      line: 'ok',
    }));
    const cast = parkCast(couples);
    expect(cast.seated).toHaveLength(12);
    expect(cast.seated[0].id).toBe('c39');
    expect(cast.lanterns).toHaveLength(24);
    expect(cast.more).toBe(4);
  });
});

describe('ending copy and maze', () => {
  it('uses Ryan’s card line and the two signposts', () => {
    expect(GAME_OVER_LINE).toBe('You were both just trying to get somewhere.');
    expect(SIGN_MANIA).toBe('Mania');
    expect(SIGN_DEMENTIA).toBe('Dementia');
    expect(INK).toBe('#1d1712');
    expect(PLATE).toBe('#fbf6ea');
    expect(DUSK_INK).toBe('#f3ead4');
    expect(DUSK_PLATE).toBe('#10303a');
  });
  it('builds two 3×3 mazes that leave the map, with twelve seats', () => {
    expect(SLOTS).toHaveLength(12);
    expect(LEFT_OPEN.some((t) => t.tx === 0)).toBe(true);
    expect(RIGHT_OPEN.some((t) => t.tx === 6)).toBe(true);
    const walls = mazeWalls();
    const open = new Set(walls.map((t) => `${t.tx},${t.ty}`));
    expect(open.has('7,6')).toBe(false);
    expect(open.has('6,6')).toBe(false);
    expect(open.has('8,6')).toBe(false);
    expect(walls.some((t) => t.tx === 7 || t.tx === 8)).toBe(false);
    expect(walls.length).toBeGreaterThan(60);
  });
});
