import { describe, it, expect, afterEach } from 'vitest';
import { availability } from '../../src/core/calendar';
import {
  clampWeek,
  normalizeSeed,
  parseDebugQuery,
  seedDebugRun,
} from '../../src/core/debug';
import { clearSavedRun, saveNow, session } from '../../src/game';
import { SAVE_KEY, load, save } from '../../src/core/save';
import { generateCharacter } from '../../src/core/characters';
import { newGame } from '../../src/core/state';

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

afterEach(() => {
  session.state = null;
  session.debug = false;
  session.jumpUsed = false;
  session.saveWarning = false;
});

describe('parseDebugQuery', () => {
  it('reads week, country, and seed', () => {
    expect(parseDebugQuery('?week=12&country=japan&seed=42')).toEqual({
      week: 12, country: 'japan', seed: 42, panel: false,
    });
    expect(parseDebugQuery('week=6&country=Mexico')).toMatchObject({ week: 6, country: 'mexico' });
  });

  it('defaults a missing or unknown country to ethiopia', () => {
    expect(parseDebugQuery('?week=4').country).toBe('ethiopia');
    expect(parseDebugQuery('?week=4&country=narnia').country).toBe('ethiopia');
    expect(parseDebugQuery('?week=4&country=').country).toBe('ethiopia');
  });

  it('clamps an out-of-range week and ignores a week that is not a number', () => {
    expect(parseDebugQuery('?week=0').week).toBe(1);
    expect(parseDebugQuery('?week=-3').week).toBe(1);
    expect(parseDebugQuery('?week=99').week).toBe(53);
    expect(parseDebugQuery('?week=12.6').week).toBe(13);
    expect(parseDebugQuery('?week=nope').week).toBeNull();
    expect(parseDebugQuery('?week=').week).toBeNull();
    expect(parseDebugQuery('?week=1e2').week).toBeNull();
    expect(parseDebugQuery('').week).toBeNull();
  });

  it('ignores a seed that is not a number', () => {
    expect(parseDebugQuery('?seed=abc').seed).toBeNull();
    expect(parseDebugQuery('?seed=').seed).toBeNull();
    expect(parseDebugQuery('?seed=-8').seed).toBe(8);
    expect(parseDebugQuery('?seed=0').seed).toBe(1);
  });

  it('turns the panel on only for debug=1, true, or yes', () => {
    expect(parseDebugQuery('?debug=1').panel).toBe(true);
    expect(parseDebugQuery('?debug=true').panel).toBe(true);
    expect(parseDebugQuery('?debug=YES').panel).toBe(true);
    expect(parseDebugQuery('?debug=0').panel).toBe(false);
    expect(parseDebugQuery('?debug=2').panel).toBe(false);
    expect(parseDebugQuery('').panel).toBe(false);
  });

  it('clampWeek and normalizeSeed agree with the parser', () => {
    expect(clampWeek(100)).toBe(53);
    expect(clampWeek(Number.NaN)).toBe(1);
    expect(normalizeSeed(0)).toBe(1);
    expect(normalizeSeed(3.9)).toBe(3);
  });
});

describe('seedDebugRun', () => {
  it('week 4 opens the elders and has not approved the match', () => {
    const st = seedDebugRun({ week: 4, country: 'ethiopia', seed: 7 });
    expect(st.week).toBe(4);
    expect(st.country).toBe('ethiopia');
    expect(st.player.name).toBeTruthy();
    expect(st.partner.name).toBeTruthy();
    expect(st.flags.approved).toBeUndefined();
    expect(availability(st, 'shimagle').open).toBe(true);
    expect(availability(st, 'fight').open).toBe(false);
    expect(availability(st, 'wedding').open).toBe(false);
  });

  it('week 6 is the first fight, in the country you asked for', () => {
    const st = seedDebugRun({ week: 6, country: 'japan', seed: 3 });
    expect(st.country).toBe('japan');
    expect(st.flags.approved).toBe(true);
    expect(st.flags.fights).toBeUndefined();
    expect(st.flags.married).toBeUndefined();
    expect(availability(st, 'fight').open).toBe(true);
    expect(availability(st, 'shimagle').open).toBe(false);
    expect(availability(st, 'wedding').open).toBe(false);
  });

  it('week 12 opens the wedding in Ethiopia and Japan', () => {
    for (const country of ['ethiopia', 'japan'] as const) {
      const st = seedDebugRun({ week: 12, country, seed: 11 });
      expect(st.flags.approved).toBe(true);
      expect(Number(st.flags.fights)).toBeGreaterThan(0);
      expect(st.flags.married).toBeUndefined();
      expect(availability(st, 'wedding').open).toBe(true);
      expect(availability(st, 'fight').open).toBe(false);
      expect(st.meters.loveThem).toBeGreaterThan(50);
      expect(st.meters.spirit).toBeGreaterThan(40);
      expect(Object.values(st.standing).every((n) => n > 40)).toBe(true);
    }
  });

  it('week 13 is married life, with the confrontation reachable', () => {
    const st = seedDebugRun({ week: 13, country: 'ethiopia', seed: 5 });
    expect(st.flags.married).toBe(true);
    expect(st.meters.suspicion).toBeGreaterThanOrEqual(40);
    expect(availability(st, 'confrontation').open).toBe(true);
    expect(availability(st, 'wedding').open).toBe(false);
  });

  it('week 53 is ready for the Tell-All', () => {
    const st = seedDebugRun({ week: 53, country: 'japan', seed: 9 });
    expect(st.week).toBe(53);
    expect(st.flags.approved).toBe(true);
    expect(st.flags.married).toBe(true);
    expect(st.log.some((e) => e.kind === 'married')).toBe(true);
    expect(availability(st, 'wedding').open).toBe(false);
  });

  it('clamps a direct call and ignores an unknown country', () => {
    const st = seedDebugRun({ week: 200, country: 'atlantis', seed: 4 });
    expect(st.week).toBe(53);
    expect(st.country).toBe('ethiopia');
  });

  it('same seed is the same cast; week 1 has not skipped ahead', () => {
    const a = seedDebugRun({ week: 8, seed: 21, country: 'mexico' });
    const b = seedDebugRun({ week: 8, seed: 21, country: 'mexico' });
    const c = seedDebugRun({ week: 8, seed: 22, country: 'mexico' });
    expect(a.player.name).toBe(b.player.name);
    expect(a.partner.name).toBe(b.partner.name);
    expect(a.player.name).not.toBe(c.player.name);
    const fresh = seedDebugRun({ week: 1, seed: 21, country: 'mexico' });
    expect(fresh.flags.approved).toBeUndefined();
    expect(fresh.meters.loveYou).toBe(52);
    expect(fresh.log).toEqual([]);
  });

  it('is a save the existing loader still accepts', () => {
    const st = seedDebugRun({ week: 12, country: 'ethiopia', seed: 6 });
    const store = memStorage();
    expect(save(st, store).ok).toBe(true);
    const back = load(store);
    expect(back?.week).toBe(12);
    expect(back?.country).toBe('ethiopia');
    expect(back?.player.name).toBe(st.player.name);
    expect(back?.partner.name).toBe(st.partner.name);
  });
});

describe('debug runs leave the real save alone', () => {
  it('saveNow writes a normal run and skips a debug run', () => {
    const store = memStorage();
    const kept = newGame(4, generateCharacter(4, 'f', 'us'));
    expect(save(kept, store).ok).toBe(true);
    const before = store.getItem(SAVE_KEY);

    session.debug = true;
    session.state = seedDebugRun({ week: 12, country: 'ethiopia', seed: 2 });
    session.state.week = 99;
    expect(saveNow(store)).toEqual({ ok: true });
    expect(store.getItem(SAVE_KEY)).toBe(before);

    session.debug = false;
    session.state = kept;
    expect(saveNow(store).ok).toBe(true);
    expect(load(store)?.week).toBe(kept.week);
  });

  it('clearing the save at the Tell-All does not run during a debug jump', () => {
    const store = memStorage();
    store.setItem(SAVE_KEY, '{"v":1,"player":{"seed":1},"partner":{"seed":2},"week":2,"marker":"keep"}');
    session.debug = true;
    clearSavedRun(store);
    expect(store.getItem(SAVE_KEY)).toContain('keep');

    session.debug = false;
    clearSavedRun(store);
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it('an old save still loads', () => {
    const store = memStorage();
    store.setItem(SAVE_KEY, JSON.stringify({
      v: 1, week: 3, seed: 8,
      player: { seed: 8, name: 'Kayla' },
      partner: { seed: 9, name: 'Selam' },
    }));
    const loaded = load(store);
    expect(loaded?.week).toBe(3);
    expect(loaded?.player.name).toBe('Kayla');
    expect(loaded?.flags).toEqual({});
    expect(loaded?.phrasebook).toEqual(['selam']);
  });
});
