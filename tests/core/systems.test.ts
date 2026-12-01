import { describe, it, expect } from 'vitest';
import { newGame, type GameState } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';
import { makeRng } from '../../src/core/rng';
import { SceneRun } from '../../src/core/sceneRun';
import { ETHIOPIA, ETHIOPIA_SCENES } from '../../src/data/ethiopia';
import { endWeek } from '../../src/core/week';
import { answerSting, stingChallenge, startColdWar, tryBreakIce, coldWarTick, COLD_WAR_WEEKS } from '../../src/core/pride';
import { rivalsFor, rivalOf, jealousy, saboteurChallenge } from '../../src/core/family';
import { confessionalMoment, confessionalOptions, recordConfessional, airEpisode, AIR_EVERY } from '../../src/core/confessional';
import { word as wordIn, wordFits, learnWord } from '../../src/core/language';
const WORDS = ETHIOPIA.lang.words;
const word = (id: string) => wordIn(WORDS, id);
import { holidayThisWeek as hol, isFasting as fasting } from '../../src/data/pack';
import { weekNote } from '../../src/core/week';
const holidayThisWeek = (w: number) => hol(ETHIOPIA, w);
const seasonNote = (w: number) => weekNote(ETHIOPIA, w);
const isFasting = (w: number) => fasting(ETHIOPIA, w);
import { availability } from '../../src/core/calendar';
import { libraryTellAll } from '../../src/core/tellall/library';
import { load, save } from '../../src/core/save';

const game = (seed = 11): GameState => newGame(seed, generateCharacter(seed, 'f', 'us'));

describe('pride: stings, doubling down, cold wars', () => {
  const proud = { id: 'brother', name: 'Dawit', pride: 80 };
  const sting = () => stingChallenge(proud, makeRng(1));
  it('swallowing your pride warms them and costs you pride', () => {
    const a = answerSting(sting(), proud, 70, 'defer');
    expect(a.kind).toBe('swallow');
    expect(a.deltas.standing!.brother).toBeGreaterThan(0);
    expect(a.deltas.playerPride).toBeLessThan(0);
  });
  it('two proud people doubling down start a cold war; a humble player does not', () => {
    expect(answerSting(sting(), proud, 70, 'show-off').coldWar).toBe(true);
    expect(answerSting(sting(), proud, 30, 'show-off').coldWar).toBe(false);
  });
  it('a cold war costs an action in every scene they are in, until someone goes first', () => {
    const g = game();
    startColdWar(g, 'mother');
    const run = new SceneRun(g, ETHIOPIA_SCENES.dinner, 5);
    expect(run.ctx.ap).toBe(ETHIOPIA_SCENES.dinner.spec.actions - 1);
    expect(run.coldOpen.length).toBe(1);
    expect(tryBreakIce(g, 'mother', 'joke', true)).toBe(false); // a joke doesn't break the ice
    expect(tryBreakIce(g, 'mother', 'share-true', true)).toBe(true);
    expect(g.coldWars).toHaveLength(0);
  });
  it('left alone, a cold war wears out after a few weeks', () => {
    const g = game();
    startColdWar(g, 'partner');
    for (let i = 0; i < COLD_WAR_WEEKS - 1; i++) expect(coldWarTick(g)).toEqual([]);
    expect(coldWarTick(g)).toEqual(['partner']);
  });
});

describe('family rivalries and sabotage', () => {
  it('every run has two rivals, and warming to one cools the other', () => {
    const g = game(3);
    const [a, b] = rivalsFor(3);
    expect(g.rivals).toEqual([a, b]);
    expect(rivalOf(g, a)).toBe(b);
    expect(jealousy(8)).toBeLessThan(0);
    expect(jealousy(1)).toBe(0);
  });
  it('in a scene, a warm gesture to one rival lowers the other', () => {
    const g = game(3);
    const [a, b] = g.rivals;
    const run = new SceneRun(g, ETHIOPIA_SCENES.dinner, 9);
    const before = g.standing[b];
    run.applyDeltas({ standing: { [a]: 8 } });
    expect(g.standing[b]).toBeLessThan(before);
  });
  it('only a brother you have lost turns saboteur', () => {
    const g = game();
    expect(saboteurChallenge(g, makeRng(2))).toBeNull();
    g.standing.brother = 20;
    expect(saboteurChallenge(g, makeRng(2))?.id).toMatch(/^sabotage-/);
  });
});

describe('confessionals', () => {
  it('only big moments get a confessional, and not every week', () => {
    const g = game();
    g.log.push({ week: g.week, kind: 'move', text: 'small talk', weight: 2 });
    expect(confessionalMoment(g, 0)).toBeNull();
    g.log.push({ week: g.week, kind: 'cold-war', text: 'A cold war with Almaz began', weight: 8 });
    const m = confessionalMoment(g, 0)!;
    expect(m.kind).toBe('cold-war');
    g.log.push({ week: g.week, kind: 'hidden-blunder', text: 'Thought it went great. It did not.', weight: 10 });
    expect(confessionalMoment(g, 0)!.kind).toBe('cold-war'); // you can't confess what you don't know yet
    recordConfessional(g, m, 'honest', 'line');
    expect(confessionalMoment(g, 0)).toBeNull();
  });
  it('offers honest, spin and a roast of your partner', () => {
    const g = game();
    const kinds = confessionalOptions(g, { week: 1, kind: 'cold-war', text: 'x', weight: 8 }).map((o) => o.kind);
    expect(kinds).toEqual(['honest', 'spin', 'roast']);
  });
  it('episodes air every few weeks: roasts hurt, honesty helps', () => {
    const g = game();
    const m = { week: 1, kind: 'big-fight', text: 'The money for the shop', weight: 9 };
    recordConfessional(g, m, 'roast', 'roast line');
    g.week = AIR_EVERY;
    const ep = airEpisode(g);
    expect(ep.deltas.loveThem).toBeLessThan(0);
    expect(g.confessionals[0].aired).toBe(true);
    expect(airEpisode(g).lines).toEqual([]); // nothing left to air
  });
  it('the Tell-All plays the tape back', () => {
    const g = game();
    recordConfessional(g, { week: 1, kind: 'big-fight', text: 'The money for the shop', weight: 9 }, 'roast', 'Look, I love them, but…');
    const script = libraryTellAll(g, 'good-on-paper', 1).map((l) => l.text).join(' ');
    expect(script).toMatch(/Let's play your confessional/);
    expect(script).toMatch(/Look, I love them/);
  });
});

describe('the phrasebook and the translator', () => {
  it('you start knowing hello, and learn words in order', () => {
    const g = game();
    expect(g.phrasebook).toEqual(['selam']);
    expect(learnWord(g, WORDS)?.id).toBe(WORDS[1].id);
  });
  it('the right word in the right place lands; the wrong place is a blunder', () => {
    const g = game();
    g.phrasebook.push('buna', 'beqa');
    const run = new SceneRun(g, ETHIOPIA_SCENES.coffee, 4);
    run.nextWord = word('buna');
    expect(run.play('speak', 'elder').outcome).toBe('land');
    expect(wordFits(word('beqa'), { sceneId: 'dinner', target: 'mother', afterOffend: false })).toBe(false);
    run.nextWord = word('beqa');
    expect(run.play('speak', 'mother').outcome).toBe('offend'); // you told your mother-in-law ENOUGH
    expect(g.log.some((l) => l.kind === 'word-blunder')).toBe(true);
  });
  it('a language-exchange friend catches a creative translation', () => {
    const g = game(21);
    g.mistranslations.push({ week: 3, said: 'She asked when you will pay for the roof.', told: 'She says welcome.', caught: false });
    g.friends.push({ ...generateCharacter(5, 'f', 'ethiopia'), id: 'f1', metThrough: 'a language exchange at Merkato', purpose: 'task', obligation: 'unknown', closeness: 30, timesTogether: 0, disclosures: 0 });
    for (let i = 0; i < 8 && !g.mistranslations[0].caught; i++) endWeek(g);
    expect(g.mistranslations[0].caught).toBe(true);
    expect(g.log.some((l) => l.kind === 'mistranslation-caught')).toBe(true);
  });
});

describe('the Ethiopian calendar', () => {
  it('holidays land on their weeks and open their scenes only then, once', () => {
    expect(holidayThisWeek(5)?.id).toBe('meskel');
    expect(holidayThisWeek(12)).toBeNull();
    const g = game();
    g.week = 22;
    expect(availability(g, 'timkat').open).toBe(true);
    expect(availability(g, 'genna').open).toBe(false);
    g.flags['holiday:timkat'] = true;
    expect(availability(g, 'timkat').open).toBe(false);
  });
  it('Pagume, the thirteenth month, gets its joke', () => {
    expect(seasonNote(2)).toMatch(/thirteenth month/);
  });
  it('fasting with the family earns standing and, at Fasika, the Fasting etiquette', () => {
    const g = game();
    g.flags.fasting = true;
    g.secret = { ...g.secret, active: false, revealed: true }; // keep the side hustle out of it
    g.week = 29;
    const m0 = g.standing.mother;
    while (isFasting(g.week)) endWeek(g);
    expect(g.standing.mother).toBeGreaterThan(m0);
    expect(g.flags.fasted).toBe(true);
    const run = new SceneRun(g, ETHIOPIA_SCENES.fasika, 3);
    run.honored = 1;
    run.finish();
    expect(g.etiquettes).toContain('Fasting');
  });
});

describe('saves', () => {
  it('an old save without the new fields still loads', () => {
    const g = game() as unknown as Record<string, unknown>;
    for (const k of ['rivals', 'coldWars', 'confessionals', 'phrasebook', 'mistranslations']) delete g[k];
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as Storage;
    save(g as unknown as GameState, storage);
    const back = load(storage)!;
    expect(back.phrasebook).toEqual(['selam']);
    expect(back.rivals).toHaveLength(2);
  });
});
