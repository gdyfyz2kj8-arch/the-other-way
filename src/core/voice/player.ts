import availableFile from '../../data/voice/available.json';
import { cycleChannel } from '../audio/prefs';
import { EITHER_GENDER, parseVoiceId, voiceFile, voiceUrl, type VoiceVariant } from './id';

export const VOICE_KEY = 'otw.voice.v1';

export interface VoicePrefs {
  muted: boolean;
  /** 0–1. Kept while muted, so unmute comes back to the same level. */
  volume: number;
}

export interface VoiceCue {
  country: string;
  id: string;
  variant: VoiceVariant;
}

export interface VoiceAudio {
  src: string;
  volume: number;
  muted: boolean;
  play: () => Promise<void> | void;
  pause: () => void;
  onended?: ((this: GlobalEventHandlers, ev: Event) => unknown) | null;
}

interface VoiceResponse {
  ok: boolean;
  blob: () => Promise<Blob>;
}

export interface VoiceOptions {
  fetch?: (url: string) => Promise<VoiceResponse>;
  createAudio?: (src: string) => VoiceAudio;
  storage?: Storage | null;
  baseUrl?: string;
  /** `country/file.mp3` paths that exist. Anything else is skipped without a request. */
  available?: ReadonlySet<string>;
  unlocked?: boolean;
}

const saved = (raw: string | null): VoicePrefs => {
  const base: VoicePrefs = { muted: false, volume: 1 };
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Partial<VoicePrefs>;
    const volume = typeof data.volume === 'number' ? Math.min(1, Math.max(0, data.volume)) : 1;
    return { muted: data.muted === true, volume };
  } catch {
    return base;
  }
};

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Plays one line at a time. A missing file is skipped: no throw, no console
 * output. The previous line is stopped when a new one starts.
 */
export class Voice {
  prefs: VoicePrefs;
  private token = 0;
  private current: VoiceAudio | null = null;
  private objectUrl: string | null = null;
  private unlocked: boolean;
  private readonly playingListeners = new Set<(on: boolean) => void>();
  private readonly available: ReadonlySet<string>;
  private readonly fetchImpl: (url: string) => Promise<VoiceResponse>;
  private readonly createAudio: (src: string) => VoiceAudio;
  private readonly storage: Storage | null;
  private readonly baseUrl: string;

  constructor(opts: VoiceOptions = {}) {
    this.storage = opts.storage === undefined ? browserStorage() : opts.storage;
    this.prefs = saved(this.storage?.getItem(VOICE_KEY) ?? null);
    this.available = opts.available ?? new Set<string>(availableFile.files);
    this.fetchImpl = opts.fetch ?? ((url) => fetch(url));
    this.createAudio = opts.createAudio ?? ((src) => new Audio(src));
    this.baseUrl = opts.baseUrl ?? (import.meta.env.BASE_URL || '/');
    this.unlocked = opts.unlocked ?? false;
  }

  /** Browsers only allow sound after a click. The title screen calls this. */
  unlock() { this.unlocked = true; }

  /** Music ducks while a line is actually playing, and comes back when it ends. */
  onPlaying(fn: (on: boolean) => void) {
    this.playingListeners.add(fn);
    return () => { this.playingListeners.delete(fn); };
  }

  private emitPlaying(on: boolean) {
    for (const fn of this.playingListeners) {
      try { fn(on); } catch { /* a listener must not stop the line */ }
    }
  }

  stop() {
    this.token += 1;
    this.halt();
  }

  private halt() {
    const had = this.current;
    if (this.current) {
      this.current.onended = null;
      this.current.pause();
      this.current.src = '';
      this.current = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (had) this.emitPlaying(false);
  }

  private persist() {
    try {
      const raw = this.storage?.getItem(VOICE_KEY);
      let data: Record<string, unknown> = {};
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
        } catch { data = {}; }
      }
      data.muted = this.prefs.muted;
      data.volume = this.prefs.volume;
      this.storage?.setItem(VOICE_KEY, JSON.stringify(data));
    } catch { /* private mode */ }
  }

  /** Full volume, then quieter, then mute, then full again. */
  cycle(): VoicePrefs {
    this.prefs = cycleChannel(this.prefs);
    this.persist();
    if (this.current) {
      this.current.muted = this.prefs.muted;
      this.current.volume = this.prefs.volume;
    }
    return this.prefs;
  }

  /** Apply a new level from outside (tests, the toggle). */
  setPrefs(prefs: VoicePrefs) {
    this.prefs = { muted: prefs.muted, volume: Math.min(1, Math.max(0, prefs.volume)) };
    this.persist();
    if (this.current) {
      this.current.muted = this.prefs.muted;
      this.current.volume = this.prefs.volume;
    }
  }

  fileOf(cue: VoiceCue): string {
    return `${cue.country}/${voiceFile(cue.id, cue.variant)}`;
  }

  /**
   * The file to play, chosen only from the available set. A path that is not
   * listed is never requested. Host, verdict, and family fall back to the
   * other gender only when that file is the one that was recorded.
   */
  resolveFile(cue: VoiceCue): { file: string; variant: VoiceVariant } | null {
    const speaker = parseVoiceId(cue.id)?.speaker;
    const order: VoiceVariant[] = [];
    if (cue.variant === 'm' || cue.variant === 'f') order.push(cue.variant);
    order.push('fixed');
    if (speaker && EITHER_GENDER.has(speaker)) order.push(cue.variant === 'm' ? 'f' : 'm');
    const seen = new Set<string>();
    for (const variant of order) {
      const file = `${cue.country}/${voiceFile(cue.id, variant)}`;
      if (seen.has(file)) continue;
      seen.add(file);
      if (this.available.has(file)) return { file, variant };
    }
    return null;
  }

  /**
   * Start this line, stopping whatever was playing. Resolves to `played` only
   * when the file was found and playback began.
   */
  async play(cue: VoiceCue): Promise<'played' | 'skipped'> {
    const mine = ++this.token;
    this.halt();
    if (!this.unlocked || this.prefs.muted || this.prefs.volume <= 0) return 'skipped';
    const resolved = this.resolveFile(cue);
    if (!resolved) return 'skipped';
    const url = voiceUrl(this.baseUrl, cue.country, cue.id, resolved.variant);
    let res: VoiceResponse;
    try {
      res = await this.fetchImpl(url);
    } catch {
      return 'skipped';
    }
    if (mine !== this.token) return 'skipped';
    if (!res.ok) return 'skipped';
    try {
      const blob = await res.blob();
      if (mine !== this.token) return 'skipped';
      const objectUrl = URL.createObjectURL(blob);
      this.objectUrl = objectUrl;
      const audio = this.createAudio(objectUrl);
      audio.volume = this.prefs.volume;
      audio.muted = false;
      audio.onended = () => {
        if (mine !== this.token) return;
        this.emitPlaying(false);
      };
      this.current = audio;
      const started = audio.play();
      if (started && typeof started.catch === 'function') started.catch(() => { /* autoplay blocked: stay quiet */ });
      this.emitPlaying(true);
      return 'played';
    } catch {
      return 'skipped';
    }
  }
}

export const voice = new Voice();
