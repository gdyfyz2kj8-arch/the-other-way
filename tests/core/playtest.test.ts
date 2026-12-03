import { describe, it, expect } from 'vitest';
import { LOG_BOTTOM, WHEEL_TOP, exploreLine, heardBy, hiddenFor, placeBubble, plateForLines, seatSpots, separateLabels, standingPhrase, takeGloss, overlaps } from '../../src/ui/layout';
import { TABLE_PEOPLE_TIP, sceneTips } from '../../src/ui/tutorial';
import { fightIntroLine, finalePressCounts, FINALE_GUARD_MS, resolveConflict, workItOutNeed } from '../../src/core/conflict';
import { publicLog } from '../../src/core/tellall/beats';
import { OPENING_CREDITS } from '../../src/data/credits';
import { PAINTING_CAPTIONS } from '../../src/data/captions';
import { ABOUT_WVS } from '../../src/core/credits';
import { seedDebugRun } from '../../src/core/debug';
import { pack } from '../../src/data/packs';
import { libraryTellAll } from '../../src/core/tellall/library';
import { newGame } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';
import { save, load, saveBlurb, type SaveResult } from '../../src/core/save';
import { SceneRun } from '../../src/core/sceneRun';
import { ETHIOPIA_SCENES } from '../../src/data/ethiopia';
import { weekNote } from '../../src/core/week';
import { ETHIOPIA } from '../../src/data/ethiopia';

const memory = () => {
  const store = new Map<string, string>();
  return { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0 } as Storage;
};

describe('plain words', () => {
  it('names what a bar measures, in bands', () => {
    expect(standingPhrase('partner', 52)).toBe('Loves you: a fair amount');
    expect(standingPhrase('mother', 30)).toBe('Approves of you: not yet');
    expect(standingPhrase('elder', 80)).toBe('Approves of you: a lot');
    expect(standingPhrase('stranger', 10)).toBe('Warming to you: not at all');
  });
  it('says 1 week, not 1 weeks', () => {
    expect(hiddenFor(1)).toBe('Hidden for 1 week');
    expect(hiddenFor(0)).toBe('Hidden for 0 weeks');
    expect(hiddenFor(4)).toBe('Hidden for 4 weeks');
  });
  it('does not replay the week-1 landing line once the week has moved on', () => {
    const arrival = 'Week 1. You landed at Bole this morning.';
    const note = weekNote(ETHIOPIA, 2);
    const line = exploreLine({ week: 2, city: 'Addis Ababa', arrival, note, arriving: true });
    expect(line).not.toMatch(/landed at/);
    expect(line).toMatch(/Week 2/);
    expect(line).toMatch(/Pagume/);
    expect(exploreLine({ week: 1, city: 'Addis Ababa', arrival, note: null, arriving: true })).toBe(arrival);
  });
});

describe('speech bubbles stay on screen', () => {
  const voice: { x: number; y: number; w: number; h: number } = { x: 1280 - 176, y: 68, w: 168, h: 58 };
  for (const count of [3, 4]) {
    it(`a bubble for every person in a ${count}-person scene is fully on screen`, () => {
      const seats = seatSpots(count);
      for (const seat of seats) {
        const own = { x: seat.x - 48, y: seat.y - 50, w: 96, h: 110 };
        const others = seats.filter((s) => s !== seat).map((s) => ({ x: s.x - 48, y: s.y - 50, w: 96, h: 110 }));
        const obstacles = [voice, { x: 0, y: 0, w: 380, h: 130 }, { x: 760, y: 0, w: 520, h: 130 }, own, ...others];
        const short = placeBubble(seat.x, seat.y - 42, 360, 140, 1280, 720, obstacles, 8);
        const tall = placeBubble(seat.x, seat.y - 42, 360, 220, 1280, 720, obstacles, 8);
        for (const bubble of [short, tall]) {
          expect(bubble.x).toBeGreaterThanOrEqual(8);
          expect(bubble.y).toBeGreaterThanOrEqual(8);
          expect(bubble.x + bubble.w).toBeLessThanOrEqual(1272);
          expect(bubble.y + bubble.h).toBeLessThanOrEqual(712);
          expect(overlaps(bubble, voice)).toBe(false);
          expect(overlaps(bubble, own)).toBe(false);
        }
        for (const head of others) expect(overlaps(short, head)).toBe(false);
      }
    });
  }
  it('nudges labels that would sit on each other', () => {
    const moved = separateLabels([
      { x: 100, y: 40, w: 160, h: 28 },
      { x: 120, y: 48, w: 160, h: 28 },
    ]);
    expect(moved[1].y).toBeGreaterThan(moved[0].y);
  });
});

describe('a misread is explained, not only later', () => {
  const game = () => newGame(7, generateCharacter(3, 'f', 'us'));
  it('keeps the joke, then says what really happened, and does not reuse one line for Amharic', () => {
    const g = game();
    g.meters.language = 5;
    const run = new SceneRun(g, ETHIOPIA_SCENES.dinner, 4);
    const rude = run.play('hold-hands', 'mother');
    expect(rude.outcome).toBe('offend');
    expect(rude.seen).toBe('land');
    expect(rude.text).toMatch(/pretty sure that went great/);
    expect(rude.text).not.toMatch(/[✓✗]/);
    expect(rude.missed).toMatch(/What actually happened/);
    expect(rude.missed).not.toMatch(/pretty sure/);
    expect(run.missedRecap.length).toBe(1);
    run.nextWord = { id: 'beqa', am: 'በቃ', roman: 'beqa', means: 'enough', fits: ['market'], land: 'ok', blunder: 'You told her enough.' };
    const said = run.play('speak', 'mother');
    expect(said.text).toMatch(/your Amharic worked/);
    expect(said.text).not.toMatch(/pretty sure that went great/);
    if (said.seen !== said.outcome) expect(said.missed).toMatch(/What actually happened/);
  });
  it('saves the scene in progress, and an old save without that field still loads', () => {
    const g = game();
    const run = new SceneRun(g, ETHIOPIA_SCENES.coffee, 2);
    run.play('compliment', 'mother');
    run.counter();
    g.sceneProgress = run.capture();
    const again = new SceneRun(g, ETHIOPIA_SCENES.coffee, 2);
    again.restore(g.sceneProgress);
    expect(again.ctx.ap).toBe(run.ctx.ap);
    expect(again.challenge?.id).toBe(run.challenge?.id);
    const store = memory();
    const bare = { ...g } as Record<string, unknown>;
    delete bare.sceneProgress;
    delete bare.rivals;
    expect((save(bare as unknown as typeof g, store) as SaveResult).ok).toBe(true);
    const back = load(store)!;
    expect(back.sceneProgress).toBeNull();
    expect(back.player.name).toBe(g.player.name);
  });
});

describe('save and load', () => {
  it('describes a save as week, country, and partner', () => {
    expect(saveBlurb({ week: 2, partner: { name: 'Meron' }, countryName: 'Ethiopia' })).toBe('Week 2 of 52 · Ethiopia · with Meron');
    expect(saveBlurb({ week: 1, partner: { name: 'Aya' }, countryName: 'the Philippines' })).toBe('Week 1 of 52 · Philippines · with Aya');
  });
  it('loads a save written before scene progress existed', () => {
    const g = newGame(4, generateCharacter(8, 'm', 'us'));
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    for (const k of ['sceneProgress', 'rivals', 'coldWars', 'confessionals', 'phrasebook', 'mistranslations', 'insidePhrases']) delete old[k];
    const store = memory();
    store.setItem('otw.save.v1', JSON.stringify(old));
    const back = load(store)!;
    expect(back.week).toBe(1);
    expect(back.sceneProgress).toBeNull();
    expect(back.phrasebook).toEqual(['selam']);
    expect(back.partner.name).toBe(g.partner.name);
  });
});

describe('dinner intros clear the wheel', () => {
  it('fits nine bold lines above the wheel, and Egypt has the longest dinner intro', () => {
    const plate = plateForLines(9);
    expect(plate.bottom).toBe(LOG_BOTTOM);
    expect(plate.bottom).toBeLessThanOrEqual(WHEEL_TOP);
    expect(plate.top).toBeGreaterThanOrEqual(8);
    expect(plate.height).toBeGreaterThanOrEqual(9 * 36);
    const politics = 'Family politics: The mother and the grandfather have disagreed about everything since 1998. You have just become the latest thing.';
    const scored = ['ethiopia', 'mexico', 'japan', 'egypt', 'philippines', 'vietnam'].map((id) => ({
      id,
      n: `${pack(id).scenes.dinner.intro}\n${politics}`.length,
    }));
    scored.sort((a, b) => b.n - a.n);
    expect(scored[0].id).toBe('egypt');
  });
});

describe('honest moments', () => {
  it('counts a landed truth, not listening or asking, and fails in the open without two', () => {
    const st = newGame(3, generateCharacter(3, 'f', 'us'), 'm', 'ethiopia');
    const run = new SceneRun(st, ETHIOPIA_SCENES.fight);
    run.play('ask-theirs', 'partner');
    run.play('check', 'partner');
    expect(run.vulnerability).toBe(0);
    const lost = resolveConflict('consensus', { roll: 0.99, vulnerability: run.vulnerability });
    expect(lost.failed).toBe(true);
    expect(lost.text).toContain('fails in front of everyone');
    expect(lost.deltas.loveThem).toBeLessThan(0);
    const won = resolveConflict('consensus', { roll: 0.2, vulnerability: 2 });
    expect(won.failed).toBeUndefined();
    expect(won.deltas.loveThem).toBeGreaterThan(0);
  });
  it('fails Work it out with 0 honest moments even on a lucky roll of 0.01', () => {
    const lucky = resolveConflict('consensus', { roll: 0.01, vulnerability: 0 });
    expect(lucky.failed).toBe(true);
    expect(lucky.text).toContain('fails in front of everyone');
    expect(lucky.deltas.loveThem ?? 0).toBeLessThanOrEqual(0);
    expect(lucky.deltas.loveYou ?? 0).toBeLessThanOrEqual(0);
    const high = resolveConflict('consensus', { roll: 0.99, vulnerability: 0 });
    expect(high.failed).toBe(true);
    expect(high.deltas.loveThem ?? 0).toBeLessThanOrEqual(0);
    const one = resolveConflict('consensus', { roll: 0.99, vulnerability: 1 });
    expect(one.failed).toBeUndefined();
    expect(one.deltas.loveThem).toBeGreaterThan(0);
    const oneLow = resolveConflict('consensus', { roll: 0.01, vulnerability: 1 });
    expect(oneLow.failed).toBe(true);
  });
  it('does not let a held pointer from "Click when you are ready" pick the ending', () => {
    const downAt = 1_000;
    const buttonsAt = 5_000;
    expect(finalePressCounts({ downAt, buttonsAt, upAt: buttonsAt + FINALE_GUARD_MS + 50 })).toBe(false);
    expect(finalePressCounts({ downAt: buttonsAt + 20, buttonsAt, upAt: buttonsAt + 200 })).toBe(false);
    expect(finalePressCounts({ downAt: buttonsAt + 20, buttonsAt, upAt: buttonsAt + FINALE_GUARD_MS })).toBe(true);
  });
  it('does not write "babies coming?." when the fight title already ends in a question', () => {
    const line = fightIntroLine(
      'When are the babies coming?',
      "Meron's mother has started knitting. She has not said what.",
      9,
    );
    expect(line).not.toContain('?.');
    expect(line.startsWith('When are the babies coming? Meron\'s mother')).toBe(true);
    expect(fightIntroLine('The money for the shop', 'He already said yes.', 9)).toMatch(/^The money for the shop\. He already said yes\./);
  });
});

describe('who can hear, and one partner name', () => {
  it('says who can hear without a hover', () => {
    expect(heardBy(['Yuki'])).toBe('Yuki can hear this.');
    expect(heardBy(['Yuki', 'Kaito'])).toBe('Yuki and Kaito can hear this.');
    expect(heardBy(['Riku-san', 'Takumi', 'Nanami', 'Kaito'])).toBe('Riku-san, Takumi, Nanami, and Kaito can hear this.');
  });
  it('keeps Japan seed 7 partner Yuki on the map, in scenes, and at the Tell-All', () => {
    const st = seedDebugRun({ week: 4, country: 'japan', seed: 7 });
    expect(st.partner.name).toBe('Yuki');
    const dinner = new SceneRun(st, pack('japan').scenes.dinner);
    expect(dinner.ctx.actors.find((a) => a.id === 'partner')?.name).toBe('Yuki');
    const yui = new SceneRun(st, pack('japan').scenes.shimagle);
    expect(yui.ctx.actors.find((a) => a.id === 'partner')?.name).toBe('Yuki');
    expect(yui.ctx.actors.map((a) => a.name)).toEqual(expect.arrayContaining(['Yuki', 'Kaito', 'Riku-san']));
    const told = libraryTellAll(st, 'true-love', st.seed).map((l) => l.text).join('\n');
    expect(told).toContain('Yuki');
    expect(st.partner.name).toBe('Yuki');
  });
});

describe('late scenes', () => {
  it('states the Work it out requirement, and strips secret tags', () => {
    expect(workItOutNeed(0)).toBe('No honest moments yet. This fails in front of everyone, and love will not rise. You can still pick it.');
    expect(workItOutNeed(1)).toBe('One honest moment. The roll can still fail it. You have 1.');
    expect(workItOutNeed(2)).toBe('Needs 2 honest moments. You have 2.');
    expect(publicLog('The Romance Column: got caught (wants-in)')).toBe('The Romance Column: got caught');
    expect(publicLog('Week note wants-in still')).toBe('Week note they wanted in still');
  });
});

describe('credits', () => {
  it('uses the confirmed names, and one survey citation', () => {
    expect(OPENING_CREDITS.map((s) => s.heading)).toEqual([
      'Made by', 'Paintings', 'On the paintings', 'Voices', 'Music and sound', 'Culture research (WVS)', 'Thanks',
    ]);
    expect(OPENING_CREDITS.find((s) => s.heading === 'On the paintings')?.lines).toEqual(PAINTING_CAPTIONS.map((c) => c.text));
    expect(OPENING_CREDITS.find((s) => s.heading === 'Made by')?.lines).toEqual(['Ryan Cooper Hall']);
    expect(OPENING_CREDITS.find((s) => s.heading === 'Paintings')?.lines).toEqual(['Deanna Hart Hall']);
    expect(OPENING_CREDITS.find((s) => s.heading === 'Voices')?.lines).toEqual(['Character voices made with ElevenLabs']);
    expect(OPENING_CREDITS.find((s) => s.heading === 'Music and sound')?.lines).toEqual([
      'Original music and sound effects made with ElevenLabs, plus a few interface sounds synthesized in code',
    ]);
    expect(OPENING_CREDITS.find((s) => s.heading === 'Thanks')?.lines).toEqual([
      'Thank you to the Hall household, and in particular my beautiful and adoring wife, Deanna Hall.',
    ]);
    const culture = OPENING_CREDITS.find((s) => s.heading === 'Culture research (WVS)');
    expect(culture?.lines).toBe(ABOUT_WVS.lines);
    expect(ABOUT_WVS.citation).toBe(ABOUT_WVS.lines[1]);
    expect(ABOUT_WVS.citation).toContain('Version 5.0');
    expect(ABOUT_WVS.citation).toContain('doi:10.14281/18241.20');
    expect(ABOUT_WVS.short).toContain('doi:10.14281/18241.20');
    expect(ABOUT_WVS.lines[2]).toBe('The characters are fictional. The survey describes averages, not people.');
  });
});

describe('tip copy', () => {
  it('keeps Ryan\'s table line exactly, and does not use it away from a table', () => {
    expect(sceneTips('dinner')[0].body).toBe(TABLE_PEOPLE_TIP);
    expect(sceneTips('coffee')[0].body).toBe(TABLE_PEOPLE_TIP);
    expect(sceneTips('market')[0].body).not.toMatch(/table/);
    expect(sceneTips('bonfire')[0].body).not.toMatch(/table/);
  });
});

describe('jargon, the first time', () => {
  it('explains Gursha, the coffee rounds, and Pagume once each', () => {
    const store = memory();
    expect(takeGloss('She offers gursha.', store)).toMatch(/bite of food/);
    expect(takeGloss('Gursha again.', store)).toBeNull();
    expect(takeGloss('abol, tona, baraka', store)).toMatch(/three rounds/);
    expect(takeGloss('It is Pagume.', store)).toMatch(/thirteenth month/);
    expect(takeGloss('the Listener', store)).toMatch(/Listen tone/);
  });
});
