import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { JAPAN } from '../../src/data/japan';
import { availablePacks } from '../../src/data/packs';
import { buildManifest, countryLines } from '../../src/core/voice/catalog';
import { lineToSpeech, normSpeech } from '../../src/core/voice/speech';
import { parseVoiceId, variantFor, voiceFile, voiceId, voiceUrl } from '../../src/core/voice/id';
import { Voice, VOICE_KEY, type VoiceAudio } from '../../src/core/voice/player';
import { COUNTRY_CLIPS, clipFor, spokenFor } from '../../src/core/voice/clips';
import { SAVE_KEY, load, save } from '../../src/core/save';
import { newGame } from '../../src/core/state';
import { generateCharacter } from '../../src/core/characters';
import manifest from '../../src/data/voice/manifest.json';
import todo from '../../docs/voice-todo-japan.json';
import clips from '../../src/data/voice/japan-clips.json';
import available from '../../src/data/voice/available.json';

const japan = countryLines(JAPAN);
const byId = Object.fromEntries(japan.map((l) => [l.id, l]));

describe('voice ids', () => {
  it('uses country.slot.speaker.key and ignores the wording', () => {
    expect(voiceId('japan', 'wedding', 'partner', 'a01')).toBe('japan.wedding.partner.a01');
    expect(parseVoiceId('japan.family.partner.translate')).toEqual({
      country: 'japan', slot: 'family', speaker: 'partner', key: 'translate',
    });
    // The id is the slot, not a hash of the sentence.
    expect(byId['japan.wedding.partner.a01'].text).toBe('We did it.');
    expect(byId['japan.wedding.partner.a01'].id).not.toContain('did');
    const rewritten = lineToSpeech('partner', 'squeezes your hand. “We really did it,” they whisper.', JAPAN);
    expect(rewritten.text).toBe('We really did it.');
    expect(voiceId('japan', 'wedding', 'partner', 'a01')).toBe(byId['japan.wedding.partner.a01'].id);
  });

  it('keeps one id per line, and a challenge id survives reordering talk', () => {
    const ids = japan.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(byId['japan.fight.partner.family-first'].text).toMatch(/In my family/);
    expect(byId['japan.family.mother.serving'].speaker).toBe('mother');
  });

  it('fills country words and flags a line that needs a rolled name', () => {
    const city = lineToSpeech('partner', 'Meet me in {city}.', JAPAN);
    expect(city).toEqual({ text: 'Meet me in Tokyo.', needsName: false });
    const named = lineToSpeech('partner', 'Meet me in {city}, {name}.', JAPAN);
    expect(named.text).toContain('Tokyo');
    expect(named.text).not.toContain('{name}');
    expect(named.needsName).toBe(true);
    expect(byId['japan.sting.partner.02'].text).toContain('Japanese');
    expect(byId['japan.sting.partner.02'].text).not.toContain('{lang}');
  });
});

describe('Japan partner pilot', () => {
  const pilot: [string, string][] = [
    ['japan.wedding.partner.a01', 'We did it.'],
    ['japan.fight.partner.a04', 'Mō ii.'],
    ['japan.mistranslation.partner.01', 'She says the weather is very nice today.'],
    ['japan.mistranslation.partner.02', 'He asks if you like sushi.'],
    ['japan.mistranslation.partner.03', 'She says please, eat more.'],
    ['japan.softening.partner.01', 'She says your Japanese is… very brave.'],
    ['japan.softening.partner.02', 'He says it is fine. Interesting.'],
    ['japan.family.partner.translate', 'She says welcome.'],
  ];

  it('matches the eight recorded lines, each with both genders', () => {
    for (const [id, text] of pilot) {
      expect(byId[id]?.text, id).toBe(text);
      expect(byId[id].variants).toEqual(['m', 'f']);
      expect(byId[id].needsName).toBe(false);
      expect(byId[id].speaker).toBe('partner');
    }
    const partners = japan.filter((l) => l.speaker === 'partner');
    expect(partners.length).toBeGreaterThanOrEqual(8);
  });

  it('maps each studio file onto that id, and the mp3s are the ones on disk', () => {
    const spoken: Record<string, string> = {
      'japan.wedding.partner.a01': 'We did it. やったね.',
      'japan.fight.partner.a04': 'もういい. Never mind.',
      'japan.mistranslation.partner.01': 'She says the weather is very nice today. いい天気ですね.',
      'japan.mistranslation.partner.02': 'He asks if you like sushi. お寿司、好き？',
      'japan.mistranslation.partner.03': 'She says please, eat more. もっと食べて.',
      'japan.softening.partner.01': 'She says your Japanese is… very brave. 頑張りましたね.',
      'japan.softening.partner.02': 'He says it is fine. 大丈夫. Interesting.',
      'japan.family.partner.translate': 'She says welcome. ようこそ.',
    };
    const byClip = Object.fromEntries(clips.lines.map((l) => [l.id, l]));
    for (const [id, text] of Object.entries(spoken)) {
      expect(byClip[id]?.spokenText, id).toBe(text);
    }
    for (const clip of clips.lines) {
      const line = byId[clip.id];
      if (line) expect(normSpeech(clip.ttsText), clip.id).toBe(normSpeech(line.text));
      else expect(clip.id, clip.id).toContain('.interrupt.partner.');
      const genders = (clip.genders ?? ['m', 'f']) as ('m' | 'f')[];
      for (const gender of genders) {
        const file = `japan/${voiceFile(clip.id, gender)}`;
        expect(available.files, file).toContain(file);
        expect(existsSync(join('public/voice', file)), file).toBe(true);
      }
    }
    const publicIndex = JSON.parse(readFileSync('public/voice/japan/index.json', 'utf8')) as { lines: { id: string; spokenText: string }[] };
    expect(publicIndex.lines.map((l) => l.id)).toEqual(clips.lines.map((l) => l.id));
  });
});

describe('voice manifest', () => {
  it('matches the committed manifest for every pack', () => {
    expect(manifest.scheme).toBe('<country>.<slot>.<speaker>.<key>');
    const built = buildManifest();
    for (const pack of availablePacks()) {
      expect(manifest.countries[pack.id].lines).toEqual(built.countries[pack.id].lines);
    }
    const japanManifest = manifest.countries.japan;
    const partners = japanManifest.lines.filter((l) => l.speaker === 'partner');
    expect(japanManifest.partnerLines).toBe(partners.length);
    expect(japanManifest.partnerCharacters).toBe(partners.reduce((n, l) => n + l.text.length, 0));
  });

  it('the Japan todo lists exactly the manifest lines that have no clip', () => {
    const manifestIds = new Set(japan.map((l) => l.id));
    const mapped = new Set(clips.lines.map((l) => l.id).filter((id) => manifestIds.has(id)));
    const missing = new Set(todo.unrecorded.map((l) => l.id));
    expect(mapped.size + missing.size).toBe(japanManifestLineCount(manifest));
    for (const id of mapped) expect(missing.has(id), id).toBe(false);
    for (const id of manifestIds) expect(mapped.has(id) || missing.has(id), id).toBe(true);
    for (const line of todo.unrecorded) {
      expect(line.tts_text.length).toBeGreaterThan(0);
      expect(line.variants.length).toBeGreaterThan(0);
    }
    expect(todo.unrecordedCharacters).toBe(todo.unrecorded.reduce((n, l) => n + l.tts_text.length, 0));
    expect(todo.unmatchedClips.length).toBe(todo.unmatchedClipCount);
    expect(todo.unmatchedClips.some((c) => c.studioId.startsWith('sample_'))).toBe(false);
  });
});

function japanManifestLineCount(doc: { countries: { japan: { lines: unknown[] } } }) {
  return doc.countries.japan.lines.length;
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

class FakeAudio implements VoiceAudio {
  static made: FakeAudio[] = [];
  src: string;
  volume = 1;
  muted = false;
  paused = true;
  constructor(src: string) { this.src = src; FakeAudio.made.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

function okBlob(): Promise<{ ok: boolean; blob: () => Promise<Blob> }> {
  return Promise.resolve({ ok: true, blob: async () => new Blob(['audio']) });
}

describe('playback skips a missing file', () => {
  it('does not fetch or construct audio when the file is not in the available set', async () => {
    const fetched: string[] = [];
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...a: unknown[]) => { errors.push(a); };
    const player = new Voice({
      unlocked: true,
      available: new Set(),
      storage: null,
      baseUrl: '/the-other-way/',
      fetch: (url) => { fetched.push(url); return okBlob(); },
      createAudio: (src) => new FakeAudio(src),
    });
    const result = await player.play({ country: 'japan', id: 'japan.wedding.partner.a01', variant: 'm' });
    console.error = orig;
    expect(result).toBe('skipped');
    expect(fetched).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('skips a listed file that 404s, and does not report it', async () => {
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...a: unknown[]) => { errors.push(a); };
    let made = 0;
    const player = new Voice({
      unlocked: true,
      available: new Set(['japan/japan.wedding.partner.a01_m.mp3']),
      storage: null,
      baseUrl: '/',
      fetch: async () => ({ ok: false, blob: async () => new Blob() }),
      createAudio: () => { made += 1; return new FakeAudio(''); },
    });
    expect(await player.play({ country: 'japan', id: 'japan.wedding.partner.a01', variant: 'm' })).toBe('skipped');
    expect(made).toBe(0);
    expect(errors).toEqual([]);
    console.error = orig;
  });

  it('stops the previous line when a new one starts, and uses the partner gender', async () => {
    FakeAudio.made = [];
    let releaseFirst: (v: { ok: boolean; blob: () => Promise<Blob> }) => void = () => {};
    const player = new Voice({
      unlocked: true,
      available: new Set([
        'japan/japan.wedding.partner.a01_f.mp3',
        'japan/japan.softening.partner.01_f.mp3',
      ]),
      storage: null,
      baseUrl: '/the-other-way/',
      fetch: (url) => {
        if (url.endsWith('a01_f.mp3')) return new Promise((res) => { releaseFirst = res; });
        return okBlob();
      },
      createAudio: (src) => new FakeAudio(src),
    });
    const first = player.play({ country: 'japan', id: 'japan.wedding.partner.a01', variant: 'f' });
    const second = player.play({ country: 'japan', id: 'japan.softening.partner.01', variant: 'f' });
    releaseFirst({ ok: true, blob: async () => new Blob(['late']) });
    expect(await first).toBe('skipped');
    expect(await second).toBe('played');
    expect(FakeAudio.made).toHaveLength(1);
    expect(voiceUrl('/the-other-way/', 'japan', 'japan.softening.partner.01', 'f')).toBe(
      '/the-other-way/voice/japan/japan.softening.partner.01_f.mp3',
    );
    expect(variantFor('partner', { partner: 'f', player: 'm' })).toBe('f');
    expect(variantFor('mother', {})).toBe('f');
    expect(variantFor('brother', {})).toBe('m');
    expect(variantFor('host', {})).toBe('f');
    expect(variantFor('vendor', { vendor: 'm' })).toBe('m');
    expect(voiceFile('japan.sting.mother.04', 'f')).toBe('japan.sting.mother.04_f.mp3');
  });

  it('plays a fixed speaker from the gendered file, and does not request a gender that was not recorded', async () => {
    const fetched: string[] = [];
    const player = new Voice({
      unlocked: true,
      available: new Set([
        'japan/japan.sting.mother.04_f.mp3',
        'japan/japan.tellall.family.sabotage-family_m.mp3',
      ]),
      storage: null,
      baseUrl: '/',
      fetch: (url) => { fetched.push(url); return okBlob(); },
      createAudio: (src) => new FakeAudio(src),
    });
    expect(await player.play({ country: 'japan', id: 'japan.sting.mother.04', variant: 'f' })).toBe('played');
    expect(fetched).toEqual(['/voice/japan/japan.sting.mother.04_f.mp3']);
    fetched.length = 0;
    // Family prefers the female voice, but this line was recorded only by the brother.
    expect(await player.play({ country: 'japan', id: 'japan.tellall.family.sabotage-family', variant: 'f' })).toBe('played');
    expect(fetched).toEqual(['/voice/japan/japan.tellall.family.sabotage-family_m.mp3']);
  });

  it('stores mute on its own key and leaves an old save loadable', () => {
    const { store, storage } = memory();
    const player = new Voice({ unlocked: true, storage, available: new Set() });
    player.cycle(); // full -> quiet
    player.cycle(); // quiet -> off
    expect(player.prefs.muted).toBe(true);
    expect(store.has(VOICE_KEY)).toBe(true);
    expect(store.has(SAVE_KEY)).toBe(false);
    const again = new Voice({ storage, available: new Set() });
    expect(again.prefs.muted).toBe(true);

    const g = newGame(4, generateCharacter(4, 'f', 'us'), 'm', 'japan');
    const raw = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete raw.coldWars;
    delete raw.confessionals;
    delete raw.phrasebook;
    save(raw as unknown as typeof g, storage);
    const back = load(storage);
    expect(back?.week).toBe(1);
    expect(back?.phrasebook).toEqual(['selam']);
    expect(back?.coldWars).toEqual([]);
  });
});

function mp3sOnDisk(): string[] {
  const root = 'public/voice';
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.mp3')) out.push(relative(root, path).split('\\').join('/'));
    }
  };
  walk(root);
  return out.sort();
}

describe('partner voice for every country', () => {
  it('points every playback file at an mp3 on disk', () => {
    expect([...available.files].sort()).toEqual(mp3sOnDisk());
    for (const file of available.files) expect(existsSync(join('public/voice', file)), file).toBe(true);
  });

  it('gives every country a male and a female take of each partner line', () => {
    for (const pack of availablePacks()) {
      const partners = manifest.countries[pack.id].lines.filter((l) => l.speaker === 'partner');
      expect(partners.length, pack.id).toBeGreaterThan(0);
      for (const line of partners) {
        expect(line.variants, line.id).toEqual(['m', 'f']);
        for (const gender of ['m', 'f'] as const) {
          const file = `${pack.id}/${voiceFile(line.id, gender)}`;
          expect(line.files, line.id).toContain(voiceFile(line.id, gender));
          expect(available.files, file).toContain(file);
          expect(existsSync(join('public/voice', file)), file).toBe(true);
        }
      }
    }
  });

  it('keeps each clip on a real file, and the caption follows the partner gender', () => {
    for (const [country, lines] of Object.entries(COUNTRY_CLIPS)) {
      const countryLines = manifest.countries[country as keyof typeof manifest.countries].lines;
      const byLine = Object.fromEntries(countryLines.map((l) => [l.id, l]));
      expect(lines.length, country).toBeGreaterThan(0);
      const seen = new Set<string>();
      for (const clip of lines) {
        expect(seen.has(clip.id), clip.id).toBe(false);
        seen.add(clip.id);
        if (clip.speaker === 'partner') expect(clip.genders, clip.id).toEqual(['m', 'f']);
        const line = byLine[clip.id];
        if (line) expect(normSpeech(clip.ttsText), clip.id).toBe(normSpeech(line.text));
        else expect(clip.id, clip.id).toContain('.interrupt.partner.');
        for (const gender of clip.genders ?? (['m', 'f'] as const)) {
          const file = `${country}/${voiceFile(clip.id, gender)}`;
          expect(available.files, file).toContain(file);
          expect(existsSync(join('public/voice', file)), file).toBe(true);
        }
      }
      const index = JSON.parse(readFileSync(`public/voice/${country}/index.json`, 'utf8')) as { lines: { id: string }[] };
      expect(index.lines.map((l) => l.id)).toEqual(lines.map((l) => l.id));
    }

    const gendered = clipFor('ethiopia.fight.partner.never-asked');
    expect(spokenFor(gendered, 'm')).toBe(gendered?.spokenByGender?.m);
    expect(spokenFor(gendered, 'f')).toBe(gendered?.spokenText);
    expect(spokenFor(gendered, 'm')).not.toBe(spokenFor(gendered, 'f'));
    const shared = clipFor('mexico.coffee.partner.a01');
    expect(shared?.spokenByGender).toBeUndefined();
    expect(spokenFor(shared, 'f')).toBe(shared?.spokenText);
    expect(spokenFor(undefined, null)).toBe('');
  });

  it('fetches the matching take only after the unlock click, including Ethiopia', async () => {
    const fetched: string[] = [];
    const player = new Voice({
      unlocked: false,
      available: new Set(available.files),
      storage: null,
      baseUrl: '/the-other-way/',
      fetch: (url) => { fetched.push(url); return okBlob(); },
      createAudio: (src) => new FakeAudio(src),
    });
    expect(await player.play({ country: 'ethiopia', id: 'ethiopia.coffee.partner.a01', variant: 'f' })).toBe('skipped');
    expect(fetched).toEqual([]);
    player.unlock();
    expect(variantFor('partner', { partner: 'f' })).toBe('f');
    expect(variantFor('partner', { partner: 'm' })).toBe('m');
    expect(await player.play({ country: 'ethiopia', id: 'ethiopia.coffee.partner.a01', variant: 'f' })).toBe('played');
    expect(await player.play({ country: 'mexico', id: 'mexico.coffee.partner.a01', variant: 'm' })).toBe('played');
    expect(fetched).toEqual([
      '/the-other-way/voice/ethiopia/ethiopia.coffee.partner.a01_f.mp3',
      '/the-other-way/voice/mexico/mexico.coffee.partner.a01_m.mp3',
    ]);
  });
});
