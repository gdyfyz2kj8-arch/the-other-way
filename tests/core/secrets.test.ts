import { describe, it, expect } from 'vitest';
import { SECRETS, drawSecret, migrateSecret, weekOfSecret, revealSecret } from '../../src/core/secrets';
import { CULTURES } from '../../src/data/cultures';
import { makeRng } from '../../src/core/rng';
import { generateCharacter } from '../../src/core/characters';
import { newGame } from '../../src/core/state';
import { SAVE_KEY, load, save } from '../../src/core/save';

describe('secret side hustles', () => {
  it('every hustle earns money and has a taboo level 1–3', () => {
    for (const s of Object.values(SECRETS)) {
      expect(s.weeklyIncome).toBeGreaterThan(0);
      expect(s.taboo).toBeGreaterThanOrEqual(1);
      expect(s.taboo).toBeLessThanOrEqual(3);
    }
  });
  it('is drawn deterministically per character seed', () => {
    expect(drawSecret(7)).toEqual(drawSecret(7));
  });
  it('keeping it running pays, but exposure risk climbs every week', () => {
    let st = { id: 'poems' as const, risk: 0, active: true, revealed: false, weeksHidden: 0 };
    const a = weekOfSecret(st, { honestyValue: false });
    expect(a.income).toBe(SECRETS.poems.weeklyIncome);
    const b = weekOfSecret(a.secret, { honestyValue: false });
    expect(b.secret.risk).toBeGreaterThan(a.secret.risk);
  });
  it('going dark stops the money and lets the risk cool off', () => {
    const hot = { id: 'poems' as const, risk: 40, active: false, revealed: false, weeksHidden: 5 };
    const r = weekOfSecret(hot, { honestyValue: false });
    expect(r.income).toBe(0);
    expect(r.secret.risk).toBeLessThan(40);
  });
  it('hiding it drains spirit when you value Honesty', () => {
    const st = { id: 'asmr' as const, risk: 0, active: true, revealed: false, weeksHidden: 0 };
    expect(weekOfSecret(st, { honestyValue: true }).spirit).toBeLessThan(0);
    expect(weekOfSecret(st, { honestyValue: false }).spirit).toBe(0);
  });
});

describe('revealing it', () => {
  const ethiopia = CULTURES.ethiopia;
  const base = { culture: ethiopia, partnerMotive: 'sincere' as const, closeness: 60, roll: 0.5 };

  it('confessing always beats getting caught', () => {
    const told = revealSecret('poems', { ...base, how: 'confess' });
    const caught = revealSecret('poems', { ...base, how: 'caught' });
    expect(told.deltas.loveThem!).toBeGreaterThan(caught.deltas.loveThem!);
    expect(caught.deltas.suspicionOfYou).toBeGreaterThan(0);
  });
  it('a high-taboo secret in a family-first culture can become a family crisis', () => {
    const r = revealSecret('advice', { ...base, how: 'caught', roll: 0.2 });
    expect(r.outcome).toBe('family-crisis');
    expect(r.familyStanding).toBeLessThan(0);
  });
  it('a low-taboo secret confessed to a close partner can just be funny', () => {
    const r = revealSecret('asmr', { ...base, how: 'confess', closeness: 85, roll: 0.7 });
    expect(r.outcome).toBe('embraced');
  });
  it('a money-motivated partner wants a cut (a clue for the player)', () => {
    const r = revealSecret('poems', { ...base, partnerMotive: 'money', how: 'confess' });
    expect(r.outcome).toBe('wants-in');
    expect(r.deltas.suspicion).toBeGreaterThan(0);
  });
});

describe('culture shapes the shock', () => {
  it('a waltz class lands harder where you cannot even hold hands in public', () => {
    const o = { how: 'confess' as const, partnerMotive: 'sincere' as const, closeness: 60, roll: 0.55 };
    const brazil = revealSecret('dance', { ...o, culture: CULTURES.brazil });
    const ethiopia = revealSecret('dance', { ...o, culture: CULTURES.ethiopia });
    expect(ethiopia.deltas.loveThem!).toBeLessThan(brazil.deltas.loveThem!);
  });
});

describe('retired secrets', () => {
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

  it('has no sexual-adjacent hustle and no emoji in the copy', () => {
    const ids = Object.keys(SECRETS);
    expect(ids).not.toContain('feet');
    expect(ids).not.toContain('companion');
    expect(ids).not.toContain('cuddler');
    const copy = Object.values(SECRETS).flatMap((s) => [s.label, s.description, ...s.exposure]).join('\n');
    expect(copy).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('maps a removed secret and drops an unknown one', () => {
    const kept = migrateSecret({ id: 'feet', risk: 40, active: false, revealed: true, weeksHidden: 8 }, 3);
    expect(kept).toEqual({ id: 'poems', risk: 40, active: false, revealed: true, weeksHidden: 8 });
    expect(migrateSecret({ id: 'companion', risk: 12, active: true, revealed: false, weeksHidden: 2 }, 3).id).toBe('advice');
    expect(migrateSecret({ id: 'cuddler', risk: 9, active: true, revealed: false, weeksHidden: 1 }, 3).id).toBe('dance');
    const dropped = migrateSecret({ id: 'not-a-hustle', risk: 90, active: true, revealed: true, weeksHidden: 4 }, 3);
    expect(SECRETS[dropped.id]).toBeDefined();
    expect(dropped).toEqual({ id: drawSecret(3), risk: 0, active: true, revealed: false, weeksHidden: 0 });
  });

  it('an old save that names a removed secret still loads', () => {
    const st = memStorage();
    const g = newGame(11, generateCharacter(3, 'm', 'us'));
    g.secret = { id: 'feet', risk: 40, active: true, revealed: false, weeksHidden: 6 } as unknown as typeof g.secret;
    expect(save(g, st)).toEqual({ ok: true });
    const back = load(st);
    expect(back).not.toBeNull();
    expect(back!.secret.id).toBe('poems');
    expect(back!.secret.risk).toBe(40);
    expect(back!.secret.weeksHidden).toBe(6);
    expect(back!.player.name).toBe(g.player.name);
    const week = weekOfSecret(back!.secret, { honestyValue: false });
    expect(week.income).toBe(SECRETS.poems.weeklyIncome);
    expect(week.secret.risk).toBeGreaterThan(40);
    expect(JSON.parse(st.getItem(SAVE_KEY)!).secret.id).toBe('feet');
  });
});

describe('randomness', () => {
  it('draws a mix of secrets', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => drawSecret(i)));
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(makeRng(1).next()).toBeLessThan(1);
  });
});
