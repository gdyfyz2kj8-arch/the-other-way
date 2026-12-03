import egypt from '../../data/voice/egypt-clips.json';
import ethiopia from '../../data/voice/ethiopia-clips.json';
import japan from '../../data/voice/japan-clips.json';
import mexico from '../../data/voice/mexico-clips.json';
import philippines from '../../data/voice/philippines-clips.json';
import vietnam from '../../data/voice/vietnam-clips.json';
import type { VoiceVariant } from './id';

/** A recorded line. `spokenText` is what was actually said, native phrase included. */
export interface VoiceClip {
  id: string;
  provisionalId: string;
  speaker: string;
  /** The manifest line, the words the id is tied to. */
  ttsText: string;
  /**
   * What was actually recorded, including the native phrase. Shown as the caption.
   * When the two takes differ, this is the female line, and `spokenByGender` has both.
   */
  spokenText: string;
  /** The male and female recordings, when the words themselves differ. */
  spokenByGender?: Partial<Record<'m' | 'f', string>>;
  gameText: string;
  genders?: ('m' | 'f')[];
  /** Voice name used for each file, as the studio labeled it. */
  voices?: Partial<Record<'m' | 'f', string>>;
}

export const COUNTRY_CLIPS: Record<string, VoiceClip[]> = {
  japan: japan.lines as VoiceClip[],
  mexico: mexico.lines as VoiceClip[],
  egypt: egypt.lines as VoiceClip[],
  philippines: philippines.lines as VoiceClip[],
  vietnam: vietnam.lines as VoiceClip[],
  ethiopia: ethiopia.lines as VoiceClip[],
};

const ALL: VoiceClip[] = Object.values(COUNTRY_CLIPS).flat();
const BY_ID = new Map(ALL.map((c) => [c.id, c]));

export function clipFor(id: string): VoiceClip | undefined {
  return BY_ID.get(id);
}

/**
 * The caption for this take. A line with one shared recording uses `spokenText`.
 * A line whose words change with gender uses that take, and falls back to
 * `spokenText` when the requested gender was not stored.
 */
export function spokenFor(clip: VoiceClip | undefined, variant: VoiceVariant | null): string {
  if (!clip) return '';
  if (variant === 'm' || variant === 'f') return clip.spokenByGender?.[variant] ?? clip.spokenText;
  return clip.spokenText;
}

export const JAPAN_CLIPS: VoiceClip[] = COUNTRY_CLIPS.japan;
