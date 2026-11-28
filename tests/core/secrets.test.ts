import { describe, it, expect } from 'vitest';
import { SECRETS, drawSecret, weekOfSecret, revealSecret } from '../../src/core/secrets';
import { CULTURES } from '../../src/data/cultures';
import { makeRng } from '../../src/core/rng';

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
    let st = { id: 'feet' as const, risk: 0, active: true, revealed: false, weeksHidden: 0 };
    const a = weekOfSecret(st, { honestyValue: false });
    expect(a.income).toBe(SECRETS.feet.weeklyIncome);
    const b = weekOfSecret(a.secret, { honestyValue: false });
    expect(b.secret.risk).toBeGreaterThan(a.secret.risk);
  });
  it('going dark stops the money and lets the risk cool off', () => {
    const hot = { id: 'feet' as const, risk: 40, active: false, revealed: false, weeksHidden: 5 };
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
    const told = revealSecret('feet', { ...base, how: 'confess' });
    const caught = revealSecret('feet', { ...base, how: 'caught' });
    expect(told.deltas.loveThem!).toBeGreaterThan(caught.deltas.loveThem!);
    expect(caught.deltas.suspicionOfYou).toBeGreaterThan(0);
  });
  it('a high-taboo secret in a family-first culture can become a family crisis', () => {
    const r = revealSecret('companion', { ...base, how: 'caught', roll: 0.2 });
    expect(r.outcome).toBe('family-crisis');
    expect(r.familyStanding).toBeLessThan(0);
  });
  it('a low-taboo secret confessed to a close partner can just be funny', () => {
    const r = revealSecret('asmr', { ...base, how: 'confess', closeness: 85, roll: 0.7 });
    expect(r.outcome).toBe('embraced');
  });
  it('a money-motivated partner wants a cut (a clue for the player)', () => {
    const r = revealSecret('feet', { ...base, partnerMotive: 'money', how: 'confess' });
    expect(r.outcome).toBe('wants-in');
    expect(r.deltas.suspicion).toBeGreaterThan(0);
  });
});

describe('culture shapes the shock', () => {
  it('professional cuddling lands harder where you cannot even hold hands in public', () => {
    const o = { how: 'confess' as const, partnerMotive: 'sincere' as const, closeness: 60, roll: 0.55 };
    const brazil = revealSecret('cuddler', { ...o, culture: CULTURES.brazil });
    const ethiopia = revealSecret('cuddler', { ...o, culture: CULTURES.ethiopia });
    expect(ethiopia.deltas.loveThem!).toBeLessThan(brazil.deltas.loveThem!);
  });
});

describe('randomness', () => {
  it('draws a mix of secrets', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => drawSecret(i)));
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(makeRng(1).next()).toBeLessThan(1);
  });
});
