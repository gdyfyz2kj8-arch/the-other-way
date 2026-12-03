import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUDIO_ASSETS, EARLY_KEYS, audioUrl, countryMusicKeys, dialogueFor, endingKey, musicKeyFor } from '../../src/core/audio/catalog';
import {
  AudioManager,
  DIALOGUE_DUCK,
  VOICE_DUCK,
  type AudioBackend,
  type SoundHandle,
} from '../../src/core/audio/manager';
import { parseAudioSettings } from '../../src/core/audio/prefs';
import { SAVE_KEY, load, save } from '../../src/core/save';
import { generateCharacter } from '../../src/core/characters';
import { newGame } from '../../src/core/state';
import { VOICE_KEY, Voice } from '../../src/core/voice/player';

const OPTIONAL = new Set(['sfx_stab_a', 'sfx_stab_b', 'sfx_stab_big']);

class FakeSound implements SoundHandle {
  volume: number;
  stopped = false;
  loop: boolean;
  private ended: (() => void) | null = null;
  constructor(readonly key: string, volume: number, loop: boolean) {
    this.volume = volume;
    this.loop = loop;
  }
  setVolume(v: number) { this.volume = v; }
  stop() { this.stopped = true; }
  destroy() { this.stopped = true; }
  onceEnded(cb: () => void) { this.ended = cb; }
  end() { this.ended?.(); }
}

function rig(missing: string[] = []) {
  const gone = new Set(missing);
  const have = new Set<string>();
  const played: FakeSound[] = [];
  const backend: AudioBackend = {
    has: (key) => have.has(key),
    load: async (key) => {
      if (gone.has(key)) return 'missing';
      have.add(key);
      return 'ok';
    },
    play: (key, opts) => {
      if (!have.has(key)) return null;
      const sound = new FakeSound(key, opts.volume, opts.loop);
      played.push(sound);
      return sound;
    },
  };
  return { backend, played };
}

function memory() {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  } as Storage;
  return { store, storage };
}

describe('audio manifest', () => {
  it('lists ogg before mp3, and the shipped files are on disk', () => {
    expect(AUDIO_ASSETS.length).toBe(44);
    for (const asset of AUDIO_ASSETS) {
      expect(asset.files[0].endsWith('.ogg'), asset.key).toBe(true);
      expect(asset.files[1].endsWith('.mp3'), asset.key).toBe(true);
      if (OPTIONAL.has(asset.key)) continue;
      expect(existsSync(join('public', asset.files[0])), asset.files[0]).toBe(true);
      expect(existsSync(join('public', asset.files[1])), asset.files[1]).toBe(true);
    }
    for (const key of EARLY_KEYS) expect(AUDIO_ASSETS.some((a) => a.key === key), key).toBe(true);
    expect(audioUrl('/the-other-way/', 'audio/music/title_theme.ogg')).toBe('/the-other-way/audio/music/title_theme.ogg');
  });

  it('maps scenes, and leaves the fight-smoke pocket silent until it has a track', () => {
    expect(musicKeyFor({ place: 'title' })).toBe('music_title');
    expect(musicKeyFor({ place: 'explore', country: 'japan' })).toBe('music_explore_japan');
    expect(musicKeyFor({ place: 'explore', country: 'ethiopia' })).toBe('music_explore_ethiopia');
    expect(musicKeyFor({ place: 'explore', country: 'atlantis' })).toBe('music_explore_neutral');
    expect(musicKeyFor({ place: 'social', country: 'japan', archetype: 'wedding' })).toBe('music_wedding_japan');
    expect(musicKeyFor({ place: 'social', country: 'egypt', archetype: 'hospitality-ritual' })).toBe('music_hospitality_egypt');
    expect(musicKeyFor({ place: 'social', archetype: 'elders-negotiation' })).toBe('music_elders_negotiation');
    expect(musicKeyFor({ place: 'social', archetype: 'big-fight' })).toBe('music_fight_tension');
    expect(musicKeyFor({ place: 'social', archetype: 'confrontation' })).toBe('music_confrontation');
    expect(musicKeyFor({ place: 'social', country: 'mexico', archetype: 'family-meal' })).toBe('music_explore_mexico');
    expect(musicKeyFor({ place: 'confessional' })).toBe('music_confessional');
    expect(musicKeyFor({ place: 'tellall' })).toBe('music_tellall');
    expect(endingKey('wise-as-sheba')).toBe('ending_wise_as_sheba');
    expect(musicKeyFor({ place: 'ending', ending: 'flight-home' })).toBe('ending_flight_home');
    expect(musicKeyFor({ place: 'pocket', id: 'fight-smoke' })).toBeNull();
    expect(countryMusicKeys('vietnam')).toEqual([
      'music_explore_vietnam', 'music_wedding_vietnam', 'music_hospitality_vietnam',
    ]);
    expect(dialogueFor({ place: 'social' })).toBe(true);
    expect(dialogueFor({ place: 'explore' })).toBe(false);
    expect(DIALOGUE_DUCK).toBe(0.5);
    expect(VOICE_DUCK).toBeLessThan(DIALOGUE_DUCK);
  });
});

describe('audio settings migration', () => {
  it('keeps an old voice setting and does not touch the save', () => {
    const { store, storage } = memory();
    store.set(VOICE_KEY, JSON.stringify({ muted: true, volume: 0.4 }));
    const { backend } = rig();
    const mgr = new AudioManager({ backend, storage, unlocked: true, fadeMs: 0, now: () => 0 });
    expect(mgr.snapshot().voice).toEqual({ muted: true, volume: 0.4 });
    expect(mgr.snapshot().music).toEqual({ muted: false, volume: 1 });
    expect(mgr.snapshot().sfx).toEqual({ muted: false, volume: 1 });

    mgr.cycle('music'); // full → quiet
    const player = new Voice({ storage, available: new Set(), unlocked: true });
    expect(player.prefs).toEqual({ muted: true, volume: 0.4 });
    player.cycle(); // muted → on, and must not wipe music
    const again = parseAudioSettings(store.get(VOICE_KEY) ?? null);
    expect(again.voice).toEqual({ muted: false, volume: 0.4 });
    expect(again.music).toEqual({ muted: false, volume: 0.45 });
    expect(store.has(SAVE_KEY)).toBe(false);

    const game = newGame(4, generateCharacter(4, 'f', 'us'), 'm', 'japan');
    save(game, storage);
    expect(load(storage)?.week).toBe(1);
    expect(parseAudioSettings(store.get(VOICE_KEY) ?? null).music.volume).toBe(0.45);
  });

  it('treats a corrupt setting as the defaults', () => {
    const { storage } = memory();
    storage.setItem(VOICE_KEY, '{');
    const mgr = new AudioManager({ backend: rig().backend, storage, fadeMs: 0, now: () => 0 });
    expect(mgr.snapshot().voice).toEqual({ muted: false, volume: 1 });
    expect(mgr.snapshot().sfx.muted).toBe(false);
  });
});

describe('music ducking and missing files', () => {
  it('plays nothing before the first tap, then ducks under dialogue and a voice line', async () => {
    const { backend, played } = rig();
    const mgr = new AudioManager({ backend, storage: null, fadeMs: 0, now: () => 0 });
    await mgr.playMusic('music_explore_ethiopia');
    expect(played).toHaveLength(0);

    await mgr.unlock();
    expect(played[0].key).toBe('music_explore_ethiopia');
    expect(played[0].loop).toBe(true);
    expect(played[0].volume).toBeCloseTo(0.5);

    mgr.setDialogue(true);
    expect(played[0].volume).toBeCloseTo(0.5 * DIALOGUE_DUCK);
    mgr.setVoiceLine(true);
    expect(played[0].volume).toBeCloseTo(0.5 * VOICE_DUCK);
    mgr.setVoiceLine(false);
    expect(played[0].volume).toBeCloseTo(0.25);

    mgr.cycle('music');
    mgr.cycle('music');
    expect(played[0].volume).toBe(0);
  });

  it('crossfades to the next bed and does not restart the one already playing', async () => {
    let t = 0;
    const { backend, played } = rig();
    const mgr = new AudioManager({ backend, storage: null, unlocked: true, fadeMs: 600, now: () => t });
    await mgr.playMusic('music_title');
    t = 600;
    mgr.tick();
    expect(played[0].volume).toBeCloseTo(0.5);
    expect(mgr.currentKey()).toBe('music_title');

    await mgr.playMusic('music_tellall');
    expect(played[1].volume).toBe(0);
    t = 900;
    mgr.tick();
    expect(played[0].stopped).toBe(false);
    expect(played[0].volume).toBeCloseTo(0.25);
    expect(played[1].volume).toBeCloseTo(0.55 * 0.5);
    t = 1200;
    mgr.tick();
    expect(played[0].stopped).toBe(true);
    expect(played[1].volume).toBeCloseTo(0.55);
    expect(mgr.currentKey()).toBe('music_tellall');

    await mgr.playMusic('music_tellall');
    expect(played).toHaveLength(2);
  });

  it('drops the couch under an ending sting, and a missing file stays quiet', async () => {
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...args: unknown[]) => { errors.push(args); };
    const { backend, played } = rig(['music_pocket_fight_smoke', 'sfx_stab_a']);
    const mgr = new AudioManager({ backend, storage: null, unlocked: true, fadeMs: 0, now: () => 0 });
    try {
      await mgr.playCue({ place: 'tellall' });
      expect(played[0].volume).toBeCloseTo(0.55 * DIALOGUE_DUCK);
      await mgr.playStinger('ending_true_love');
      expect(played[0].volume).toBeCloseTo(0.55 * 0.35);
      expect(played[1].key).toBe('ending_true_love');
      expect(played[1].loop).toBe(false);
      played[1].end();
      expect(played[0].volume).toBeCloseTo(0.55 * DIALOGUE_DUCK);

      await mgr.playPocket('fight-smoke');
      await mgr.sfx('sfx_stab_a');
      await mgr.playMusic('not-a-track');
      expect(errors).toEqual([]);
    } finally {
      console.error = orig;
    }
  });
});
