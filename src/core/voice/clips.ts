import japan from '../../data/voice/japan-clips.json';

/** A recorded line. `spokenText` is what was actually said, Japanese phrase included. */
export interface VoiceClip {
  id: string;
  provisionalId: string;
  speaker: string;
  /** The manifest line, the words the id is tied to. */
  ttsText: string;
  /** What was actually recorded, including the Japanese phrase. Shown as the caption. */
  spokenText: string;
  gameText: string;
  genders?: ('m' | 'f')[];
  /** Voice name used for each file, as the studio labeled it. */
  voices?: Partial<Record<'m' | 'f', string>>;
}

const ALL: VoiceClip[] = japan.lines as VoiceClip[];
const BY_ID = new Map(ALL.map((c) => [c.id, c]));

export function clipFor(id: string): VoiceClip | undefined {
  return BY_ID.get(id);
}

export const JAPAN_CLIPS: VoiceClip[] = ALL;
