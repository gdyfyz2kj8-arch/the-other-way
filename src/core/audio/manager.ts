import { assetByKey, countryMusicKeys, dialogueFor, EARLY_KEYS, musicKeyFor, type MusicCue } from './catalog';
import { cycleChannel, parseAudioSettings, serializeAudioSettings, type AudioSettings, type ChannelPrefs } from './prefs';
import { VOICE_KEY, voice } from '../voice/player';

/** Music sits at half its bed level while people are talking. */
export const DIALOGUE_DUCK = 0.5;
/** A spoken line ducks further than ordinary dialogue. */
export const VOICE_DUCK = 0.22;
/** The couch bed, while an ending sting is in front of it. */
export const STINGER_DUCK = 0.35;

const FADE_MS = 600;

export interface MixFlags {
  dialogue: boolean;
  voiceLine: boolean;
  stinger: boolean;
}

/** Suggested asset level, times the player's music setting, times any duck. */
export function musicLevel(assetVolume: number, music: ChannelPrefs, flags: MixFlags): number {
  if (music.muted || music.volume <= 0) return 0;
  let duck = 1;
  if (flags.voiceLine) duck = VOICE_DUCK;
  else if (flags.dialogue) duck = DIALOGUE_DUCK;
  if (flags.stinger) duck = Math.min(duck, STINGER_DUCK);
  return assetVolume * music.volume * duck;
}

export interface SoundHandle {
  volume: number;
  setVolume(v: number): void;
  stop(): void;
  destroy(): void;
  onceEnded(cb: () => void): void;
}

export interface AudioBackend {
  has(key: string): boolean;
  /** Resolve `missing` when the file is not there. Never throw. */
  load(key: string, files: readonly string[], host?: object): Promise<'ok' | 'missing'>;
  play(key: string, opts: { loop: boolean; volume: number }): SoundHandle | null;
}

const SILENT: AudioBackend = {
  has: () => false,
  load: async () => 'missing',
  play: () => null,
};

interface Track {
  key: string;
  handle: SoundHandle;
  gain: number;
}

export interface AudioManagerOptions {
  backend?: AudioBackend;
  storage?: Storage | null;
  unlocked?: boolean;
  fadeMs?: number;
  /** When set, fades do not schedule themselves. Tests call `tick`. */
  now?: () => number;
}

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * One music bed and the sound effects. Nothing is audible until `unlock`
 * (the title screen's first click). A missing file is skipped.
 */
export class AudioManager {
  private backend: AudioBackend;
  private readonly storage: Storage | null;
  private prefs: AudioSettings;
  private unlockedFlag: boolean;
  private readonly fadeMs: number;
  private readonly now: () => number;
  private readonly manual: boolean;
  private token = 0;
  private wanted: string | null = null;
  private wantedHost?: object;
  private playing: Track | null = null;
  private fadingOut: Track | null = null;
  private fadeStart = 0;
  private fading = false;
  private pumpScheduled = false;
  private dialogue = false;
  private voiceLine = false;
  private stinger = false;
  private stingerHandle: SoundHandle | null = null;
  private bedCue: MusicCue | null = null;

  constructor(opts: AudioManagerOptions = {}) {
    this.backend = opts.backend ?? SILENT;
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.prefs = parseAudioSettings(this.storage?.getItem(VOICE_KEY) ?? null);
    this.unlockedFlag = opts.unlocked ?? false;
    this.fadeMs = opts.fadeMs ?? FADE_MS;
    this.now = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.manual = opts.now !== undefined;
  }

  /** Swap in the Phaser backend once the game exists. */
  use(backend: AudioBackend) { this.backend = backend; }

  isUnlocked() { return this.unlockedFlag; }

  currentKey() { return this.playing?.key ?? null; }

  snapshot(): AudioSettings {
    return parseAudioSettings(this.storage?.getItem(VOICE_KEY) ?? null);
  }

  /** The title screen calls this on the first click. Nothing plays before then. */
  unlock() {
    if (this.unlockedFlag) return Promise.resolve();
    this.unlockedFlag = true;
    if (this.wanted) return this.playMusic(this.wanted, this.wantedHost);
    return Promise.resolve();
  }

  /** Title theme and the short UI sounds. Safe to call before the first click. */
  prime(host?: object) {
    for (const key of EARLY_KEYS) {
      const asset = assetByKey(key);
      if (!asset) continue;
      void this.backend.load(key, asset.files, host).catch(() => { /* missing: stay quiet */ });
    }
  }

  /** Explore, wedding, and hospitality for this country, in the background. */
  warmCountry(country: string, host?: object) {
    for (const key of countryMusicKeys(country)) {
      const asset = assetByKey(key);
      if (asset) void this.backend.load(key, asset.files, host).catch(() => { /* missing: stay quiet */ });
    }
  }

  /**
   * Crossfade to the bed for this place. A pocket with no track fades to silence.
   * `fight-smoke` is that pocket today: add `music_pocket_fight_smoke` later.
   */
  async playCue(cue: MusicCue, host?: object) {
    this.dialogue = dialogueFor(cue);
    if (cue.place !== 'confessional') this.bedCue = cue;
    await this.playMusic(musicKeyFor(cue), host);
  }

  /** Back to the scene bed after the confessional booth. */
  resumeBed(host?: object) {
    if (this.bedCue) return this.playCue(this.bedCue, host);
    return Promise.resolve();
  }

  /** The fight-smoke world (and any later pocket) asks for its bed by id. */
  playPocket(id: string, host?: object) {
    return this.playCue({ place: 'pocket', id }, host);
  }

  setDialogue(on: boolean) {
    this.dialogue = on;
    this.apply();
  }

  setVoiceLine(on: boolean) {
    if (this.voiceLine === on) return;
    this.voiceLine = on;
    this.apply();
  }

  /** Full, quiet, off, then full again. Voice stays on the voice button's own cycle. */
  cycle(channel: 'music' | 'sfx'): ChannelPrefs {
    const fresh = this.storage
      ? parseAudioSettings(this.storage.getItem(VOICE_KEY))
      : { voice: { ...this.prefs.voice }, music: { ...this.prefs.music }, sfx: { ...this.prefs.sfx } };
    fresh[channel] = cycleChannel(fresh[channel]);
    this.prefs = fresh;
    this.write(fresh);
    this.apply();
    return { ...fresh[channel] };
  }

  async playMusic(key: string | null, host?: object) {
    const mine = ++this.token;
    this.wanted = key;
    this.wantedHost = host;
    if (!this.unlockedFlag) return;
    if (!key) {
      if (this.playing || this.fadingOut) this.beginCrossfade(null);
      return;
    }
    if (this.playing?.key === key) {
      this.apply();
      return;
    }
    const asset = assetByKey(key);
    if (!asset) return;
    let status: 'ok' | 'missing' = 'missing';
    try {
      status = await this.backend.load(key, asset.files, host);
    } catch {
      status = 'missing';
    }
    if (mine !== this.token || !this.unlockedFlag || status !== 'ok') return;
    this.beginCrossfade(key);
  }

  /** A one-shot music sting (the six endings). Missing files are skipped. */
  async playStinger(key: string, host?: object) {
    if (!this.unlockedFlag || !key) return;
    const asset = assetByKey(key);
    if (!asset || this.prefs.music.muted || this.prefs.music.volume <= 0) return;
    let status: 'ok' | 'missing' = 'missing';
    try {
      status = await this.backend.load(key, asset.files, host);
    } catch {
      return;
    }
    if (status !== 'ok' || !this.unlockedFlag || this.prefs.music.muted) return;
    this.stopStinger();
    let handle: SoundHandle | null = null;
    try {
      handle = this.backend.play(key, { loop: false, volume: asset.volume * this.prefs.music.volume });
    } catch {
      return;
    }
    if (!handle) return;
    this.stingerHandle = handle;
    this.stinger = true;
    this.apply();
    let cleared = false;
    const clear = () => {
      if (cleared) return;
      cleared = true;
      if (this.stingerHandle === handle) this.stingerHandle = null;
      this.stinger = false;
      try { handle?.destroy(); } catch { /* already gone */ }
      this.apply();
    };
    handle.onceEnded(clear);
    if (!this.manual) setTimeout(clear, Math.max(500, asset.duration_s * 1000 + 200));
  }

  /** A one-shot. Missing, muted, or still locked: nothing happens. */
  async sfx(key: string, host?: object) {
    try {
      if (!this.unlockedFlag) return;
      const asset = assetByKey(key);
      if (!asset || this.prefs.sfx.muted || this.prefs.sfx.volume <= 0) return;
      if (!this.backend.has(key)) {
        const status = await this.backend.load(key, asset.files, host);
        if (status !== 'ok' || !this.unlockedFlag || this.prefs.sfx.muted) return;
      }
      const handle = this.backend.play(key, { loop: false, volume: asset.volume * this.prefs.sfx.volume });
      handle?.onceEnded(() => { try { handle.destroy(); } catch { /* already gone */ } });
    } catch { /* a missing effect never breaks the scene */ }
  }

  /** Advance a crossfade. Production calls this from the animation frame. */
  tick() {
    if (!this.fading) {
      this.apply();
      return;
    }
    const p = Math.min(1, (this.now() - this.fadeStart) / this.fadeMs);
    if (this.fadingOut) this.fadingOut.gain = 1 - p;
    if (this.playing) this.playing.gain = p;
    this.apply();
    if (p >= 1) this.finishFade();
    else this.pump();
  }

  private beginCrossfade(key: string | null) {
    let handle: SoundHandle | null = null;
    if (key) {
      const asset = assetByKey(key);
      if (!asset) return;
      try {
        handle = this.backend.play(key, { loop: asset.loop, volume: 0 });
      } catch {
        return;
      }
      if (!handle) return;
    }
    if (this.fadingOut) this.dismiss(this.fadingOut);
    if (this.playing) {
      this.fadingOut = this.playing;
      this.playing = null;
    }
    if (handle && key) this.playing = { key, handle, gain: this.fadeMs <= 0 ? 1 : 0 };
    this.fadeStart = this.now();
    this.fading = this.fadeMs > 0 && (!!this.playing || !!this.fadingOut);
    this.apply();
    if (!this.fading) this.finishFade();
    else this.pump();
  }

  private finishFade() {
    if (this.fadingOut) {
      this.dismiss(this.fadingOut);
      this.fadingOut = null;
    }
    if (this.playing) this.playing.gain = 1;
    this.fading = false;
    this.apply();
  }

  private pump() {
    if (this.manual || this.fadeMs <= 0 || this.pumpScheduled) return;
    this.pumpScheduled = true;
    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (fn: () => void) => setTimeout(fn, 16) as unknown as number;
    raf(() => {
      this.pumpScheduled = false;
      this.tick();
    });
  }

  private apply() {
    const flags: MixFlags = { dialogue: this.dialogue, voiceLine: this.voiceLine, stinger: this.stinger };
    const set = (t: Track | null) => {
      if (!t) return;
      const asset = assetByKey(t.key);
      const level = asset ? musicLevel(asset.volume, this.prefs.music, flags) : 0;
      try { t.handle.setVolume(Math.max(0, t.gain) * level); } catch { /* sound already gone */ }
    };
    set(this.playing);
    set(this.fadingOut);
  }

  private dismiss(t: Track) {
    try { t.handle.stop(); t.handle.destroy(); } catch { /* already gone */ }
  }

  private stopStinger() {
    if (!this.stingerHandle) return;
    try { this.stingerHandle.stop(); this.stingerHandle.destroy(); } catch { /* already gone */ }
    this.stingerHandle = null;
  }

  private write(s: AudioSettings) {
    try { this.storage?.setItem(VOICE_KEY, serializeAudioSettings(s)); } catch { /* private mode */ }
  }
}

export const audio = new AudioManager();

voice.onPlaying((on) => audio.setVoiceLine(on));
