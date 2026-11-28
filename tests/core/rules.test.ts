import { describe, it, expect } from 'vitest';
import { GAME_VERSION } from '../../src/core/version';
import { makeRng } from '../../src/core/rng';
import { faceSvg } from '../../src/core/faces';
import { generateCharacter, generatePartner } from '../../src/core/characters';
import { newGame } from '../../src/core/state';
import { save, load, SAVE_KEY } from '../../src/core/save';

describe('version', () => {
  it('is 0.1.0', () => expect(GAME_VERSION).toBe('0.1.0'));
});

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = makeRng(42), b = makeRng(42);
    expect([a.next(), a.next(), a.int(1, 6)]).toEqual([b.next(), b.next(), b.int(1, 6)]);
  });
  it('stays in [0,1) and int bounds are inclusive', () => {
    const r = makeRng(7);
    for (let i = 0; i < 2000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const n = r.int(1, 3);
      expect(n >= 1 && n <= 3).toBe(true);
    }
  });
});

describe('faces', () => {
  it('same seed gives the same svg, different seeds differ', () => {
    expect(faceSvg(1, { gender: 'f' })).toBe(faceSvg(1, { gender: 'f' }));
    expect(faceSvg(1, { gender: 'f' })).not.toBe(faceSvg(2, { gender: 'f' }));
  });
  it('is a complete svg with the agreed viewBox', () => {
    const s = faceSvg(99, { gender: 'm' });
    expect(s.startsWith('<svg')).toBe(true);
    expect(s).toContain('viewBox="0 0 200 240"');
    expect(s.trim().endsWith('</svg>')).toBe(true);
  });
});

describe('characters', () => {
  it('is deterministic and has three distinct values', () => {
    const a = generateCharacter(5, 'f', 'us');
    expect(generateCharacter(5, 'f', 'us')).toEqual(a);
    expect(new Set(a.values).size).toBe(3);
    expect(a.traits.length).toBe(2);
  });
  it('partner motives are mostly sincere (50–65%)', () => {
    let sincere = 0;
    for (let i = 0; i < 1000; i++) if (generatePartner(i, 'm', 'ethiopia').motive === 'sincere') sincere++;
    expect(sincere).toBeGreaterThanOrEqual(500);
    expect(sincere).toBeLessThanOrEqual(650);
  });
});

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

describe('new game', () => {
  it('never gives two family members the same name', () => {
    for (let i = 0; i < 300; i++) {
      const g = newGame(i, generateCharacter(i, 'f', 'us'));
      const names = [g.partner.name, ...g.relatives.map((r) => r.name)];
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe('save', () => {
  it('round-trips a game', () => {
    const st = memStorage();
    const g = newGame(11, generateCharacter(3, 'm', 'us'));
    expect(save(g, st)).toEqual({ ok: true });
    expect(load(st)).toEqual(g);
  });
  it('save survives a throwing storage', () => {
    const st = memStorage();
    st.setItem = () => { throw new Error('QuotaExceeded'); };
    expect(save(newGame(1, generateCharacter(1, 'f', 'us')), st)).toEqual({ ok: false, reason: 'storage' });
  });
  it('load rejects garbage and wrong version', () => {
    const st = memStorage();
    st.setItem(SAVE_KEY, '{not json');
    expect(load(st)).toBeNull();
    st.setItem(SAVE_KEY, JSON.stringify({ v: 0 }));
    expect(load(st)).toBeNull();
  });
});
