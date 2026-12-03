import { allScenes, type CountryPack } from '../../data/pack';
import { availablePacks } from '../../data/packs';
import { SABOTAGE } from '../family';
import { STINGS, stingPool } from '../pride';
import { tellAllRows, type TellAllRow } from '../tellall/beats';
import { variantsFor, voiceFile, voiceId, type VoiceVariant } from './id';
import { lineToSpeech } from './speech';

export type VoiceKind =
  | 'challenge' | 'ambient' | 'family' | 'mistranslation' | 'softening'
  | 'sting' | 'sabotage' | 'tellall' | 'interrupt';

export interface VoiceLine {
  id: string;
  country: string;
  slot: string;
  speaker: string;
  /** `m` and `f` when the speaker's gender is rolled; `fixed` for one file. */
  variants: ['m', 'f'] | ['fixed'];
  /** What to read aloud. Rolled names removed, country words filled in. */
  text: string;
  /** The line cannot be said without a rolled proper name. */
  needsName: boolean;
  /** The wording changes every run (it quotes the log), so there is no single file. */
  dynamic: boolean;
  kind: VoiceKind;
  /** Filenames under public/voice/<country>/. */
  files: string[];
}

function filesFor(id: string, variants: ['m', 'f'] | ['fixed']): string[] {
  return variants[0] === 'fixed' ? [voiceFile(id, 'fixed')] : (['m', 'f'] as VoiceVariant[]).map((v) => voiceFile(id, v));
}

function push(
  out: VoiceLine[],
  pack: CountryPack,
  slot: string,
  speaker: string,
  key: string,
  speech: { text: string; needsName: boolean },
  kind: VoiceKind,
  dynamic = false,
) {
  const id = voiceId(pack.id, slot, speaker, key);
  const variants = variantsFor(speaker);
  out.push({
    id, country: pack.id, slot, speaker, variants,
    text: speech.text, needsName: speech.needsName, dynamic, kind,
    files: filesFor(id, variants),
  });
}

/** Every voiceable line in one country pack, in source order. */
export function countryLines(pack: CountryPack): VoiceLine[] {
  const out: VoiceLine[] = [];
  for (const [sceneId, def] of Object.entries(allScenes(pack))) {
    for (const ch of def.pool.challenges ?? []) {
      push(out, pack, sceneId, ch.by, ch.id, lineToSpeech(ch.by, ch.text, pack), 'challenge');
    }
    const seen = new Map<string, number>();
    for (const a of def.pool.ambient ?? []) {
      const n = (seen.get(a.by) ?? 0) + 1;
      seen.set(a.by, n);
      push(out, pack, sceneId, a.by, `a${String(n).padStart(2, '0')}`, lineToSpeech(a.by, a.text, pack), 'ambient');
    }
  }

  const fam: [string, { id: string; text: string }][] = [
    ['mother', pack.family.feed],
    ['elder', pack.family.story],
    ['brother', pack.family.moneyQ],
  ];
  for (const [speaker, ch] of fam) {
    push(out, pack, 'family', speaker, ch.id, lineToSpeech(speaker, ch.text, pack), 'family');
  }
  // The partner is the one who speaks the translation buried in this narration.
  push(out, pack, 'family', 'partner', 'translate', lineToSpeech('partner', pack.family.translate, pack), 'family');

  pack.lang.mistranslations.forEach((mt, i) => {
    const key = String(i + 1).padStart(2, '0');
    push(out, pack, 'mistranslation', 'partner', key, lineToSpeech('partner', mt.told, pack), 'mistranslation');
  });
  pack.lang.softenings.forEach((s, i) => {
    const key = String(i + 1).padStart(2, '0');
    push(out, pack, 'softening', 'partner', key, lineToSpeech('partner', s, pack), 'softening');
  });

  const speakers = new Set([...Object.keys(STINGS), ...Object.keys(pack.stings ?? {})]);
  for (const speaker of [...speakers].sort()) {
    stingPool(speaker, pack.stings).forEach((text, i) => {
      const key = String(i + 1).padStart(2, '0');
      push(out, pack, 'sting', speaker, key, lineToSpeech(speaker, text, pack), 'sting');
    });
  }

  for (const ch of SABOTAGE) {
    push(out, pack, 'sabotage', 'brother', ch.id, lineToSpeech('brother', ch.text, pack), 'sabotage');
  }

  // What the partner says when they cut in. Keys are names (rescue, cover-visa), not positions.
  for (const line of pack.cuts) {
    push(out, pack, 'interrupt', 'partner', line.key, lineToSpeech('partner', line.say, pack), 'interrupt');
  }

  for (const row of tellAllRows(pack)) out.push(rowToLine(pack, row));
  return out;
}

function rowToLine(pack: CountryPack, row: TellAllRow): VoiceLine {
  const id = voiceId(pack.id, 'tellall', row.speaker, row.key);
  const variants = variantsFor(row.speaker);
  return {
    id, country: pack.id, slot: 'tellall', speaker: row.speaker, variants,
    text: row.text, needsName: row.needsName, dynamic: row.dynamic, kind: 'tellall',
    files: filesFor(id, variants),
  };
}

export interface VoiceManifest {
  scheme: string;
  countries: Record<string, {
    lineCount: number;
    partnerLines: number;
    partnerCharacters: number;
    lines: VoiceLine[];
  }>;
}

export function buildManifest(packs: CountryPack[] = availablePacks()): VoiceManifest {
  const countries: VoiceManifest['countries'] = {};
  for (const p of packs) {
    const lines = countryLines(p);
    const partner = lines.filter((l) => l.speaker === 'partner');
    countries[p.id] = {
      lineCount: lines.length,
      partnerLines: partner.length,
      partnerCharacters: partner.reduce((n, l) => n + l.text.length, 0),
      lines,
    };
  }
  return {
    scheme: '<country>.<slot>.<speaker>.<key>',
    countries,
  };
}
