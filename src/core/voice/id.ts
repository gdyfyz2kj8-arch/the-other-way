/**
 * Stable ids for lines a character speaks.
 *
 *   <country>.<slot>.<speaker>.<key>
 *
 * The key is the line's existing challenge id where it has one, or a
 * source-order index (`01`, `a01`) where it does not. Editing the words does
 * not change the id. Inserting a line above an indexed one does: append
 * instead. See docs/voice.md.
 */
export type Gender = 'm' | 'f';
export type VoiceVariant = Gender | 'fixed';

/** Speakers whose gender is rolled per run, so each line needs two files. */
const ROLLED = new Set(['partner', 'stranger', 'you']);

export const pad2 = (n: number) => String(n).padStart(2, '0');

export function voiceId(country: string, slot: string, speaker: string, key: string): string {
  return `${country}.${slot}.${speaker}.${key}`;
}

export function parseVoiceId(id: string): { country: string; slot: string; speaker: string; key: string } | null {
  const [country, slot, speaker, ...rest] = id.split('.');
  if (!country || !slot || !speaker || !rest.length) return null;
  return { country, slot, speaker, key: rest.join('.') };
}

export function variantsFor(speaker: string): ['m', 'f'] | ['fixed'] {
  return ROLLED.has(speaker) ? ['m', 'f'] : ['fixed'];
}

export type VoiceWho = Partial<Record<'partner' | 'player' | 'stranger' | 'vendor' | 'mother' | 'brother' | 'elder' | 'advocate', Gender>>;

/**
 * Which recording to ask for. Rolled speakers use the person in this run.
 * Fixed roles use the gender that was recorded for them: mother, the Tell-All
 * host, the verdict, and the family voice are female; brother, elder, the
 * go-between, and the vendor are male unless this run's vendor is a woman.
 * Null only when a rolled speaker's gender is not known yet.
 */
export function variantFor(speaker: string, who: VoiceWho = {}): VoiceVariant | null {
  const direct = who[speaker as keyof VoiceWho];
  if (direct === 'm' || direct === 'f') return direct;
  if (speaker === 'partner') return who.partner ?? null;
  if (speaker === 'you') return who.player ?? null;
  if (speaker === 'stranger') return who.stranger ?? null;
  if (speaker === 'vendor') return who.vendor ?? 'm';
  if (speaker === 'mother' || speaker === 'host' || speaker === 'verdict' || speaker === 'family') return 'f';
  if (speaker === 'brother' || speaker === 'elder' || speaker === 'advocate') return 'm';
  return 'fixed';
}

/** Tell-All roles recorded in both genders. The other file is used only when it is the one on disk. */
export const EITHER_GENDER = new Set(['host', 'verdict', 'family']);

export function voiceFile(id: string, variant: VoiceVariant): string {
  return variant === 'fixed' ? `${id}.mp3` : `${id}_${variant}.mp3`;
}

/** URL under the Vite base (`/` in dev, `/the-other-way/` on GitHub Pages). */
export function voiceUrl(base: string, country: string, id: string, variant: VoiceVariant): string {
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}voice/${country}/${voiceFile(id, variant)}`;
}

/** Where a counter beat sits in the catalog. `@scene` is filled in by the scene. */
export interface VoiceSlot {
  slot: string;
  speaker: string;
  key: string;
}
