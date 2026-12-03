import { describe, it, expect } from 'vitest';
import { newGame, type GameState } from '../../src/core/state';
import { generateCharacter, type Motive } from '../../src/core/characters';
import { makeRng } from '../../src/core/rng';
import { SceneRun } from '../../src/core/sceneRun';
import { ETHIOPIA_SCENES } from '../../src/data/ethiopia';
import { availablePacks } from '../../src/data/packs';
import { MOVE_LABELS, type Move } from '../../src/core/social';
import { startColdWar } from '../../src/core/pride';
import { load, save } from '../../src/core/save';
import {
  CUT_ASK, CUT_KINDS, answerCut, bandFor, cutChance, cutVoiceId, planCut, tryCutIn,
  type CutIn, type CutKind, type CutSituation,
} from '../../src/core/interrupt';

const MOVES = Object.keys(MOVE_LABELS) as Move[];
const game = (seed = 11): GameState => newGame(seed, generateCharacter(seed, 'f', 'us'));

const base = (over: Partial<CutSituation> = {}): CutSituation => ({
  partnerPresent: true,
  othersPresent: true,
  coldWar: false,
  finaleOrOver: false,
  loveThem: 70,
  loveYou: 60,
  partnerPride: 40,
  playerPride: 40,
  motive: 'sincere',
  last: { move: 'flirt', target: 'mother', outcome: 'offend' },
  ...over,
});

describe('when the partner cuts in', () => {
  it('a loved partner rescues you from an open offense, and stays quiet when you were talking to them', () => {
    const rescue = planCut(base());
    expect(rescue).toEqual({ kind: 'rescue', strong: true });
    expect(planCut(base({ last: { move: 'flirt', target: 'partner', outcome: 'offend' } }))).toBeNull();
    expect(planCut(base({ partnerPresent: false }))).toBeNull();
    expect(planCut(base({ othersPresent: false }))).toBeNull();
    expect(planCut(base({ coldWar: true }))).toBeNull();
    expect(planCut(base({ finaleOrOver: true }))).toBeNull();
    expect(planCut(base({ last: { move: 'excuse', target: 'mother', outcome: 'land' } }))).toBeNull();
  });

  it('pride, love and motive pick the kind', () => {
    expect(planCut(base({ motive: 'family-pressured' }))?.kind).toBe('save-face');
    expect(planCut(base({ motive: 'visa', loveThem: 40 }))?.kind).toBe('cover');
    // High love can still rescue a schemer who just watched you crash.
    expect(planCut(base({ motive: 'money', loveThem: 80 }))?.kind).toBe('rescue');
    expect(planCut(base({ loveThem: 30, loveYou: 30, motive: 'sincere' }))?.kind).toBe('pile-on');
    expect(planCut(base({
      loveThem: 30, loveYou: 30, partnerPride: 80, playerPride: 70,
      last: { move: 'show-off', target: 'mother', outcome: 'land' },
    }))?.kind).toBe('spotlight');
    // A proud partner does not stoop for a mild miss, and does not pile on someone they like.
    expect(planCut(base({
      partnerPride: 80, loveThem: 50,
      last: { move: 'joke', target: 'elder', outcome: 'flat' },
    }))).toBeNull();
  });

  it('an offense talks over a challenge already on the table; a softer moment waits', () => {
    const lines = availablePacks()[0].cuts;
    const rng = makeRng(1);
    const soft: CutSituation = base({ last: { move: 'joke', target: 'elder', outcome: 'flat' }, partnerPride: 30 });
    expect(planCut(soft)?.strong).toBe(false);
    expect(tryCutIn({ ...soft, roll: 0, hasChallenge: true, lines, country: 'ethiopia', partnerName: 'Selam', rng })).toBeNull();
    const hard = base();
    const cut = tryCutIn({ ...hard, roll: 0, hasChallenge: true, lines, country: 'ethiopia', partnerName: 'Selam', rng });
    expect(cut?.kind).toBe('rescue');
    expect(cut?.voiceId).toBe('ethiopia.interrupt.partner.rescue');
  });

  it('a miss you did not see stays unspoken', () => {
    expect(planCut(base({ last: { move: 'flirt', target: 'mother', outcome: 'offend', seen: 'land' } }))).toBeNull();
  });

  it('a failed roll stays quiet', () => {
    const lines = availablePacks()[0].cuts;
    const s = base();
    expect(tryCutIn({ ...s, roll: 0.99, hasChallenge: false, lines, country: 'ethiopia', partnerName: 'Selam', rng: makeRng(1) })).toBeNull();
    expect(cutChance('rescue', 'offend')).toBeGreaterThan(cutChance('rescue', 'flat'));
  });
});

describe('answering on the wheel', () => {
  const cut = (kind: CutKind): CutIn => tryCutIn({
    ...base({
      motive: kind === 'cover' ? 'visa' : kind === 'save-face' ? 'family-pressured' : 'sincere',
      // Cover stays a cover only while love is not high enough to rescue them instead.
      loveThem: kind === 'pile-on' ? 30 : kind === 'cover' ? 40 : 70,
      loveYou: kind === 'pile-on' || kind === 'cover' ? 30 : 60,
    }),
    roll: 0, hasChallenge: false, lines: availablePacks()[0].cuts, country: 'ethiopia', partnerName: 'Selam', rng: makeRng(2),
  })!;

  it('every move sits in one band, grace is a careful reply, and stepping out is not the win', () => {
    for (const kind of CUT_KINDS) {
      const bands = MOVES.map((m) => bandFor(kind, m));
      expect(new Set(bands).size).toBeGreaterThan(1);
      expect(bandFor(kind, 'excuse')).not.toBe('grace');
      expect(bandFor(kind, 'show-off')).toBe('ego');
      const careful = GRACE_SAFE.filter((m) => bandFor(kind, m) === 'grace');
      expect(careful.length, kind).toBeGreaterThan(0);
      expect(CUT_ASK[kind].length).toBeLessThanOrEqual(140);
    }
  });

  it('grace costs something, ego feeds your pride, and a cover noticed is not free', () => {
    const rescue = answerCut(cut('rescue'), 'defer', 'Selam');
    expect(rescue.band).toBe('grace');
    expect(rescue.deltas.playerPride).toBeLessThan(0);
    expect(rescue.deltas.loveThem).toBeGreaterThan(0);
    expect(rescue.text.length).toBeLessThanOrEqual(140);

    const ego = answerCut(cut('rescue'), 'show-off', 'Selam');
    expect(ego.band).toBe('ego');
    expect(ego.deltas.playerPride).toBeGreaterThan(0);
    expect(ego.deltas.loveThem).toBeLessThan(0);
    expect(ego.log).toMatch(/took the moment back/);

    const grey = answerCut(cut('rescue'), 'excuse', 'Selam');
    expect(grey.band).toBe('grey');
    expect(grey.deltas.playerPride ?? 0).toBe(0);

    const noticed = answerCut(cut('cover'), 'check', 'Selam');
    expect(noticed.band).toBe('grace');
    expect(noticed.deltas.suspicion).toBeGreaterThan(0);
    expect(noticed.deltas.loveThem).toBeLessThan(0);
  });
});

const GRACE_SAFE: Move[] = ['defer', 'ask-theirs', 'check', 'compliment'];

describe('in a scene', () => {
  it('flirting with the mother brings a loving partner in, once', () => {
    let found = false;
    for (let seed = 1; seed < 40 && !found; seed++) {
      const g = game(seed);
      g.partner.motive = 'sincere';
      g.partner.pride = 30;
      g.meters.loveThem = 80;
      g.meters.language = 40; // stage 2: you can see that the flirt offended
      g.standing.brother = 80;
      const run = new SceneRun(g, ETHIOPIA_SCENES.dinner, seed);
      expect(run.play('flirt', 'mother').outcome).toBe('offend');
      const c = run.counter();
      if (!c.challenge?.id.startsWith('cut:')) continue;
      found = true;
      expect(c.say).toContain(`${g.partner.name} cuts in:`);
      expect(c.say).toContain('They meant the weather.');
      expect(run.cutVoiceId).toBe('ethiopia.interrupt.partner.rescue');
      expect(c.voiceId).toBe('ethiopia.interrupt.partner.rescue');
      const pride = g.player.pride;
      const answered = run.play('defer', 'partner');
      expect(answered.text).toMatch(/let them save you/);
      expect(g.player.pride).toBeLessThan(pride);
      expect(g.log.some((l) => l.kind === 'cut-in' && /let them/.test(l.text))).toBe(true);
      // once a scene
      expect(run.play('flirt', 'mother').outcome).toBe('offend');
      expect(run.counter().challenge?.id.startsWith('cut:')).toBeFalsy();
    }
    expect(found).toBe(true);
  });

  it('a cold war keeps them quiet, and a visa scheme is a cover you can notice', () => {
    const g = game(4);
    g.partner.motive = 'sincere';
    g.meters.loveThem = 80;
    g.meters.language = 40;
    g.partner.pride = 20;
    g.standing.brother = 90;
    startColdWar(g, 'partner');
    const quiet = new SceneRun(g, ETHIOPIA_SCENES.dinner, 4);
    quiet.play('flirt', 'mother');
    expect(quiet.counter().challenge?.id ?? '').not.toMatch(/^cut:/);

    let found = false;
    for (let seed = 1; seed < 40 && !found; seed++) {
      const s = game(seed);
      s.partner.motive = 'visa' as Motive;
      s.meters.loveThem = 40;
      s.meters.loveYou = 40;
      s.meters.language = 40;
      s.partner.pride = 30;
      s.standing.brother = 90;
      const run = new SceneRun(s, ETHIOPIA_SCENES.dinner, seed);
      run.play('flirt', 'mother');
      const c = run.counter();
      if (c.challenge?.id !== 'cut:cover') continue;
      found = true;
      expect(run.cutVoiceId).toBe('ethiopia.interrupt.partner.cover-visa');
      const suspicion = s.meters.suspicion;
      run.play('check', 'partner');
      expect(s.meters.suspicion).toBeGreaterThan(suspicion);
    }
    expect(found).toBe(true);
  });
});

describe('lines and saves', () => {
  it('every country line has a stable voice id and no id collides', () => {
    const ids = availablePacks().flatMap((p) => p.cuts.map((c) => cutVoiceId(p.id, c.key)));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+\.interrupt\.partner\.[a-z0-9-]+$/);
  });

  it('an old save with none of the later fields still loads', () => {
    const g = game() as unknown as Record<string, unknown>;
    for (const k of ['rivals', 'coldWars', 'confessionals', 'phrasebook', 'mistranslations', 'flags']) delete g[k];
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as Storage;
    save(g as unknown as GameState, storage);
    const back = load(storage)!;
    expect(back.phrasebook).toEqual(['selam']);
    expect(back.flags).toEqual({});
    expect(back.partner.motive).toBeTruthy();
  });
});
