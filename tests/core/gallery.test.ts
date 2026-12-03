import { readFileSync, readdirSync } from 'node:fs';
import { PAINTING_CAPTIONS } from '../../src/data/captions';
import { PLATE } from '../../src/ui/wallArt';
import { describe, expect, it } from 'vitest';
import { bananaFoundIds, collectArtBanana, BANANA_FLAG, BANANA_STORE } from '../../src/core/bananas';
import { generateCharacter } from '../../src/core/characters';
import { load, save, SAVE_KEY } from '../../src/core/save';
import { newGame, type GameState } from '../../src/core/state';
import {
  ART, MAP_FRAME, PLACEMENTS, SCREEN_FRAME, WALL_FACE, artById, bananaOffset, displaySpan, frameSize, placedBananaIds,
  placementsIn, visualSize, wallHangPoint, type IsoPlacement,
} from '../../src/data/gallery';
import { COUNTRIES } from '../../src/core/country';

const memory = () => {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  } as Storage;
};

describe('the gallery files', () => {
  it('every crop is present, small, and carries no EXIF', () => {
    const files = readdirSync('public/gallery').filter((f) => f.endsWith('.webp'));
    expect(files.sort()).toEqual(ART.map((a) => a.file).sort());
    let total = 0;
    for (const f of files) {
      const buf = readFileSync(`public/gallery/${f}`);
      total += buf.length;
      expect(buf.length).toBeLessThan(150_000);
      expect(buf.includes(Buffer.from('EXIF'))).toBe(false);
    }
    expect(total).toBeLessThan(1_000_000);
  });
});

describe('where the paintings hang', () => {
  it('hangs at most two in a room, and none on the outdoor compound', () => {
    const counts = new Map<string, number>();
    for (const p of PLACEMENTS) counts.set(p.room, (counts.get(p.room) ?? 0) + 1);
    for (const [room, n] of counts) {
      expect(n, room).toBeLessThanOrEqual(2);
      expect(room).not.toBe('compound');
      expect(room.startsWith('outdoor')).toBe(false);
    }
    const explore = readFileSync('src/scenes/Explore.ts', 'utf8');
    expect(explore.includes('wallArt')).toBe(false);
    expect(explore.includes('hang(')).toBe(false);
  });

  it('gives every country a home, and keeps each frame within a quarter to a half of a wall', () => {
    for (const id of COUNTRIES) {
      const n = placementsIn(`home:${id}`).length;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(2);
    }
    for (const p of PLACEMENTS) {
      expect(ART.some((a) => a.id === p.id)).toBe(true);
      if (p.kind === 'iso') {
        const box = frameSize(p);
        expect(p.w).toBeGreaterThanOrEqual(MAP_FRAME.min);
        expect(p.w).toBeLessThanOrEqual(MAP_FRAME.max);
        expect(box.h).toBeLessThanOrEqual(WALL_FACE.h);
        expect(p.tx).toBeGreaterThanOrEqual(0);
        expect(p.tx).toBeLessThan(6);
        expect(p.ty).toBeGreaterThanOrEqual(0);
        expect(p.ty).toBeLessThan(5);
        // left back wall is the up face of the x=0 blocks; right back wall is the down face of y=0
        expect(p.plane === 'up' ? p.tx : p.ty).toBe(0);
        expect(p.tx === 5 && p.ty === 0).toBe(false); // the door
      } else {
        const box = visualSize(p);
        const long = Math.max(box.w, box.h);
        expect(long).toBeGreaterThanOrEqual(SCREEN_FRAME.min);
        expect(long).toBeLessThanOrEqual(SCREEN_FRAME.max);
        expect(long).toBeLessThanOrEqual(SCREEN_FRAME.screenW * SCREEN_FRAME.maxFrac);
      }
    }
  });

  it('displays the frame, not the bake padding', () => {
    const shown = (id: string, room: string) => {
      const p = PLACEMENTS.find((x) => x.id === id && x.room === room && x.kind === 'screen')!;
      const box = frameSize(p);
      return displaySpan(box.w, box.h, artById(id).diamond, 0);
    };
    const dinner = shown('g04', 'dinner');
    const tell = shown('g04', 'tellall');
    const tea = shown('g07', 'tea');
    expect(dinner.w).toBeCloseTo(56, 0);
    expect(tell.w).toBeCloseTo(70, 0);
    expect(tea.w).toBeCloseTo(40, 0);
    expect(tea.h).toBeGreaterThan(70);
    expect(tea.h).toBeLessThan(80);
    for (const p of PLACEMENTS.filter((x) => x.kind === 'screen')) {
      const box = frameSize(p);
      const span = displaySpan(box.w, box.h, artById(p.id).diamond, 0);
      const long = Math.max(span.w, span.h);
      expect(long).toBeGreaterThanOrEqual(50);
      expect(long).toBeLessThanOrEqual(80);
      expect(span.w).toBeLessThanOrEqual(89.6);
    }
  });

  it('hangs wall art at the wall depth plus a tenth, about 25 px above the floor', () => {
    const at = wallHangPoint({ x: 100, y: 40 }, 3, 0, 'down', 1);
    expect(at.depth - at.wallDepth).toBeCloseTo(0.1);
    expect(at.wallDepth - at.y).toBeCloseTo(25);
    const rooms = new Set(PLACEMENTS.filter((p): p is IsoPlacement => p.kind === 'iso').map((p) => `${p.room}:${p.tx},${p.ty}`));
    expect(rooms.size).toBe(PLACEMENTS.filter((p) => p.kind === 'iso').length);
  });

  it('keeps a centred banana on the frame centre when the wall is flat', () => {
    const o = bananaOffset({ u: 0.5, v: 0.5, frameW: 60, frameH: 40, border: 2.2, slope: 0, rot: 0 });
    expect(o.x).toBeCloseTo(0);
    expect(o.y).toBeCloseTo(0);
    // a diamond turn moves a low banana off the centre
    const a = artById('g05');
    const turned = bananaOffset({ u: a.banana.u, v: a.banana.v, frameW: 50, frameH: 50, border: 2.2, slope: 0, rot: Math.PI / 4 });
    expect(Math.hypot(turned.x, turned.y)).toBeGreaterThan(5);
  });
});

describe('collecting a hidden banana', () => {
  const game = (): GameState => newGame(11, generateCharacter(11, 'f', 'us'));

  it('records the find in an optional flag, once, and an old save still loads', () => {
    const g = game();
    const store = memory();
    expect(g.flags[BANANA_FLAG('g01')]).toBeUndefined();
    expect(collectArtBanana('g01', store, g)).toBe(true);
    expect(g.flags[BANANA_FLAG('g01')]).toBe(1);
    expect(collectArtBanana('g01', store, g)).toBe(false);
    expect(JSON.parse(store.getItem(BANANA_STORE)!)).toEqual(['g01']);

    save(g, store);
    const back = load(store)!;
    expect(back.flags[BANANA_FLAG('g01')]).toBe(1);
    expect(back.week).toBe(1);

    // a save written before bananas existed has no such flag, and still loads
    const raw = JSON.parse(store.getItem(SAVE_KEY)!) as GameState;
    delete raw.flags[BANANA_FLAG('g01')];
    store.setItem(SAVE_KEY, JSON.stringify(raw));
    const old = load(store)!;
    expect(old.player.name).toBe(g.player.name);
    expect(old.flags[BANANA_FLAG('g01')]).toBeUndefined();
    expect(bananaFoundIds(store, old, placedBananaIds())).toContain('g01'); // the device key still has it
  });

  it('keeps her captions in data, and does not hang them or a signature', () => {
    expect(PAINTING_CAPTIONS.map((c) => c.id).sort()).toEqual(['g01', 'g04']);
    for (const c of PAINTING_CAPTIONS) expect(ART.some((a) => a.id === c.id)).toBe(true);
    expect(PAINTING_CAPTIONS.find((c) => c.id === 'g04')!.text).toBe('What in HELL are we going to do with ALL THIS CHEESE?!');
    const drawn = ['src/ui/wallArt.ts', 'src/scenes/Home.ts', 'src/scenes/Title.ts', 'src/scenes/Social.ts', 'src/scenes/TellAll.ts']
      .map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(drawn.includes('PAINTING_CAPTIONS')).toBe(false);
    expect(drawn.includes('Hall')).toBe(false);
    expect(drawn.includes(PAINTING_CAPTIONS[0].text.slice(0, 24))).toBe(false);
  });

  it('puts new labels in near-black on a cream plate, at 4.5:1 or better', () => {
    const rel = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const ch = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (ink: string, paper: string) => {
      const [hi, lo] = [rel(ink), rel(paper)].sort((a, b) => b - a);
      return (hi + 0.05) / (lo + 0.05);
    };
    expect(PLATE.ink).toBe('#1d1712');
    expect(ratio(PLATE.ink, PLATE.paper)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(PLATE.ink, '#f4ecda')).toBeGreaterThanOrEqual(4.5);
    const toast = readFileSync('src/ui/wallArt.ts', 'utf8');
    const home = readFileSync('src/scenes/Home.ts', 'utf8');
    expect(toast).toContain('PLATE.ink');
    expect(toast).toContain('PLATE.paper');
    expect(home).toContain('PLATE.ink');
    expect(home).not.toMatch(/Inside · \$\{pack\.city\}.*#10303a/);
  });

  it('counts a banana found on the title screen, before any run', () => {
    const store = memory();
    expect(collectArtBanana('g05', store, null)).toBe(true);
    expect(collectArtBanana('g05', store, null)).toBe(false);
    const ids = placedBananaIds();
    expect(ids).not.toContain('g03'); // the cafe piece is not hung
    expect(bananaFoundIds(store, null, ids)).toEqual(['g05']);
  });
});
