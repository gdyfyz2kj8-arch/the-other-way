/** One channel of the sound control: voice, music, or effects. */
export interface ChannelPrefs {
  muted: boolean;
  /** 0–1. Kept while muted, so unmute comes back to the same level. */
  volume: number;
}

export interface AudioSettings {
  voice: ChannelPrefs;
  music: ChannelPrefs;
  sfx: ChannelPrefs;
}

export const DEFAULT_AUDIO: AudioSettings = {
  voice: { muted: false, volume: 1 },
  music: { muted: false, volume: 1 },
  sfx: { muted: false, volume: 1 },
};

export const clampVol = (n: number) => Math.min(1, Math.max(0, n));

const clone = (s: AudioSettings): AudioSettings => ({
  voice: { ...s.voice },
  music: { ...s.music },
  sfx: { ...s.sfx },
});

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

function channel(data: Record<string, unknown> | null, fallback: ChannelPrefs): ChannelPrefs {
  if (!data) return { ...fallback };
  const volume = typeof data.volume === 'number' && Number.isFinite(data.volume) ? clampVol(data.volume) : fallback.volume;
  const muted = typeof data.muted === 'boolean' ? data.muted : fallback.muted;
  return { muted, volume };
}

/**
 * Read `otw.voice.v1`. The original shape is `{ muted, volume }` for voice only.
 * Music and effects are optional fields on that same object, so an old setting
 * still loads and a game save is never touched.
 */
export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) return clone(DEFAULT_AUDIO);
  try {
    const data = JSON.parse(raw) as unknown;
    if (!isRecord(data)) return clone(DEFAULT_AUDIO);
    const legacy = channel(data, DEFAULT_AUDIO.voice);
    const voice = isRecord(data.voice) ? channel(data.voice, legacy) : legacy;
    return {
      voice,
      music: channel(isRecord(data.music) ? data.music : null, DEFAULT_AUDIO.music),
      sfx: channel(isRecord(data.sfx) ? data.sfx : null, DEFAULT_AUDIO.sfx),
    };
  } catch {
    return clone(DEFAULT_AUDIO);
  }
}

/** Write the same key. Top-level `muted` and `volume` stay the voice channel. */
export function serializeAudioSettings(s: AudioSettings): string {
  return JSON.stringify({
    muted: s.voice.muted,
    volume: s.voice.volume,
    music: s.music,
    sfx: s.sfx,
  });
}

/** Full, then quieter, then mute, then full again. Same steps as the voice button. */
export function cycleChannel(p: ChannelPrefs): ChannelPrefs {
  if (p.muted) return { muted: false, volume: p.volume > 0 ? p.volume : 1 };
  if (p.volume > 0.6) return { muted: false, volume: 0.45 };
  return { muted: true, volume: p.volume };
}
