import { describe, it, expect } from 'vitest';
import { availablePacks } from '../../src/data/packs';
import { allScenes, holidayThisWeek } from '../../src/data/pack';
import { findPath } from '../../src/core/path';
import { MOVE_LABELS, type Move } from '../../src/core/social';
import { hasWvs } from '../../src/core/wvs';
import { CULTURES } from '../../src/data/cultures';

const MOVES = Object.keys(MOVE_LABELS) as Move[];
const CORE = ['dinner', 'coffee', 'market', 'shimagle', 'fight', 'wedding', 'confrontation'];

// Every country pack must hold together: these checks catch content mistakes before a player does.
describe.each(availablePacks().map((p) => [p.name, p] as const))('%s pack', (_, p) => {
  it('is backed by WVS Wave 7 data', () => {
    expect(hasWvs(p.id)).toBe(true);
    expect(CULTURES[p.id]).toBeDefined();
  });
  it('fills all seven core slots and at least five holidays', () => {
    expect(Object.keys(p.scenes).sort()).toEqual([...CORE].sort());
    expect(p.holidays.length).toBeGreaterThanOrEqual(5);
  });
  it('every challenge is posed by someone in the scene, and answered by real moves', () => {
    for (const def of Object.values(allScenes(p))) {
      for (const c of def.pool.challenges ?? []) {
        expect(def.cast, `${def.id}/${c.id}`).toContain(c.by);
        for (const m of c.expects) expect(MOVES, `${def.id}/${c.id}`).toContain(m);
        expect(c.goodText.length).toBeGreaterThan(10);
        expect(c.badText.length).toBeGreaterThan(10);
      }
      for (const a of def.pool.ambient ?? []) expect(def.cast, `${def.id} ambient`).toContain(a.by);
      expect(def.spec.actions).toBeGreaterThanOrEqual(6);
      expect(def.spec.actions).toBeLessThanOrEqual(10);
    }
  });
  it('holidays land on their own weeks, in order, and each opens its own scene', () => {
    const weeks = p.holidays.map((h) => h.week);
    expect([...weeks].sort((a, b) => a - b)).toEqual(weeks);
    for (const h of p.holidays) {
      expect(h.week).toBeGreaterThanOrEqual(1);
      expect(h.week).toBeLessThanOrEqual(52);
      expect(holidayThisWeek(p, h.week)?.id).toBe(h.id);
      expect(h.scene.sets).toBe(`holiday:${h.id}`);
    }
  });
  it('has a phrasebook of at least ten words, each fitting somewhere', () => {
    expect(p.lang.words.length).toBeGreaterThanOrEqual(10);
    expect(new Set(p.lang.words.map((w) => w.id)).size).toBe(p.lang.words.length);
    for (const w of p.lang.words) expect(w.fits.length).toBeGreaterThan(0);
    expect(p.lang.mistranslations.length).toBeGreaterThanOrEqual(3);
    expect(p.lang.insidePhrases.length).toBeGreaterThanOrEqual(5);
  });
  it('the partner has a cut-in line for a rescue, a pile-on, the spotlight, saving face, and each scheme', () => {
    const kinds = new Set(p.cuts.map((c) => c.kind));
    for (const k of ['rescue', 'save-face', 'pile-on', 'spotlight', 'cover']) expect(kinds, k).toContain(k);
    expect(p.cuts.filter((c) => c.kind === 'cover').map((c) => c.key).sort()).toEqual(['cover-money', 'cover-secret', 'cover-visa']);
    expect(new Set(p.cuts.map((c) => c.key)).size).toBe(p.cuts.length);
    for (const c of p.cuts) {
      expect(c.say.length, c.key).toBeGreaterThan(8);
      expect(c.say.length, c.key).toBeLessThanOrEqual(110);
      expect(c.gloss.length, c.key).toBeGreaterThan(8);
      expect(c.gloss.length, c.key).toBeLessThanOrEqual(90);
      expect(c.key).toMatch(/^[a-z0-9-]+$/);
    }
  });
  it('has big fights rooted in WVS gaps', () => {
    const fights = Object.values(p.fights);
    expect(fights.length).toBeGreaterThanOrEqual(3);
    for (const f of fights) expect(['gender', 'family', 'faith', 'children']).toContain(f.basis);
  });
  it('every place on the map can be walked to from where you start', () => {
    const { grid, hotspots, start, partnerTile } = p.map;
    for (const s of CORE) expect(hotspots.map((h) => h.scene), s).toContain(s);
    expect(hotspots.map((h) => h.scene)).toContain('holiday');
    for (const h of hotspots) {
      const path = findPath(grid, start, h.tile);
      expect(path.at(-1), `${p.id} ${h.scene}`).toEqual(h.tile);
    }
    expect(grid[partnerTile[1]][partnerTile[0]]).not.toBe(1);
  });
  it('the fasting season, if any, can earn its etiquette at a holiday', () => {
    if (!p.fast) return;
    expect(Object.values(allScenes(p)).some((d) => d.reward?.needFlag === 'fasted' && d.reward.etiquette === p.fast!.etiquette)).toBe(true);
  });
});
