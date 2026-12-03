import manifest from '../../data/audio/manifest.json';

export interface AudioAsset {
  key: string;
  kind: 'music' | 'sfx';
  /** Paths relative to `public/`, ogg first so the loop can be gapless. */
  files: [string, string, ...string[]];
  duration_s: number;
  loop: boolean;
  volume: number;
  scene: string;
  country: string;
}

export const AUDIO_ASSETS: AudioAsset[] = manifest.assets as unknown as AudioAsset[];

const BY_KEY = new Map(AUDIO_ASSETS.map((a) => [a.key, a]));

export const assetByKey = (key: string): AudioAsset | undefined => BY_KEY.get(key);

/**
 * Title bed and the short UI sounds. Everything else waits for its country or scene.
 * The drama sting is small and can fire on the map (a secret slipping out), so it
 * rides along instead of arriving late.
 */
export const EARLY_KEYS = [
  'music_title',
  'ui_click',
  'ui_confirm',
  'ui_back',
  'move_success',
  'move_fail',
  'hotspot_arrive',
  'week_advance',
  'rec_confessional',
  'drama_sting',
] as const;

/** Explore, wedding, and hospitality for one country. Shared scenes load on their own. */
export function countryMusicKeys(country: string): string[] {
  return [`music_explore_${country}`, `music_wedding_${country}`, `music_hospitality_${country}`].filter((k) => BY_KEY.has(k));
}

export interface MusicCue {
  place: 'title' | 'explore' | 'social' | 'confessional' | 'tellall' | 'ending' | 'pocket';
  country?: string;
  /** Scene archetype (`wedding`, `hospitality-ritual`, `big-fight`, …), not the painted setting. */
  archetype?: string;
  ending?: string;
  /**
   * Pocket-world id. `fight-smoke` is reserved: there is no track yet, so the
   * call stays silent. Drop `music_pocket_fight_smoke` into the manifest and
   * it will play without another code change.
   */
  id?: string;
}

const ENDING_KEY: Record<string, string> = {
  'true-love': 'ending_true_love',
  'good-on-paper': 'ending_good_on_paper',
  'technically-married': 'ending_technically_married',
  'lost-myself': 'ending_lost_myself',
  'wise-as-sheba': 'ending_wise_as_sheba',
  'flight-home': 'ending_flight_home',
};

function exploreKey(country: string | undefined): string {
  const own = country ? `music_explore_${country}` : '';
  return own && BY_KEY.has(own) ? own : 'music_explore_neutral';
}

/**
 * Which loop a place wants. Ordinary social scenes (dinner, market, a faith day)
 * keep that country's explore bed, ducked, so the map doesn't drop to silence.
 * A pocket with no manifest entry returns null: play nothing, and don't throw.
 */
export function musicKeyFor(cue: MusicCue): string | null {
  switch (cue.place) {
    case 'title':
      return 'music_title';
    case 'explore':
      return exploreKey(cue.country);
    case 'confessional':
      return 'music_confessional';
    case 'tellall':
      return 'music_tellall';
    case 'ending':
      return (cue.ending && ENDING_KEY[cue.ending]) || null;
    case 'pocket': {
      const key = `music_pocket_${(cue.id ?? '').replace(/-/g, '_')}`;
      return BY_KEY.has(key) ? key : null;
    }
    case 'social': {
      const country = cue.country ?? '';
      switch (cue.archetype) {
        case 'wedding':
          return BY_KEY.has(`music_wedding_${country}`) ? `music_wedding_${country}` : null;
        case 'hospitality-ritual':
          return BY_KEY.has(`music_hospitality_${country}`) ? `music_hospitality_${country}` : null;
        case 'elders-negotiation':
          return 'music_elders_negotiation';
        case 'big-fight':
          return 'music_fight_tension';
        case 'confrontation':
          return 'music_confrontation';
        default:
          return exploreKey(country);
      }
    }
    default:
      return null;
  }
}

export const endingKey = (ending: string): string | null => ENDING_KEY[ending] ?? null;

/** Title and the map play at full bed. A scene where people talk ducks. */
export function dialogueFor(cue: MusicCue): boolean {
  return cue.place === 'social' || cue.place === 'confessional' || cue.place === 'tellall';
}

export function audioUrl(base: string, file: string): string {
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}${file.replace(/^\//, '')}`;
}
