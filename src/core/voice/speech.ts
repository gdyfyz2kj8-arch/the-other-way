import type { CountryPack } from '../../data/pack';
import { fill } from '../../data/pack';

/**
 * Turn a written line into something a person can say aloud.
 * Country words ({city}, {lang}, …) are filled in. Rolled names ({name},
 * {you}, {them}, {mom}, {bro}) are taken out. `needsName` is set when what
 * remains cannot be spoken without one.
 */
export interface Speech {
  text: string;
  needsName: boolean;
}

const NAME = /\{(name|you|them|mom|bro|partner|player)\}/g;

export function tidy(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/\s+([,.;!?])/g, '$1').trim();
}

function hasLetter(s: string): boolean {
  return /[\p{L}\p{N}]/u.test(s);
}

/** A name was required, and deleting it left a line that no longer reads. */
export function needsAName(hadName: boolean, text: string): boolean {
  if (!hasLetter(text)) return true;
  if (!hadName) return false;
  if (/^[.,;:!?)…]/.test(text)) return true;
  if (/\s,/.test(text) || /,\s*[,.]/.test(text)) return true;
  if (/\band\b\s*[,.]/.test(text)) return true;
  return false;
}

export function resolvePlaceholders(raw: string, pack: CountryPack): Speech {
  const hadName = NAME.test(raw);
  NAME.lastIndex = 0;
  let text = fill(raw, pack)
    .replaceAll('{holidayLine}', pack.tellall.holiday)
    .replaceAll('{flightHome}', pack.tellall.flightHome)
    .replaceAll('{welcome}', pack.tellall.welcome);
  text = text.replace(NAME, '');
  if (/\{[a-zA-Z]+\}/.test(text)) text = text.replace(/\{[a-zA-Z]+\}/g, '');
  text = tidy(text);
  return { text, needsName: needsAName(hadName, text) };
}

/** A quoted bit is speech when it is a phrase, not a one-word scare quote. */
function isSpeech(q: string): boolean {
  const t = q.trim().replace(/[,;:\s]+$/g, '');
  if (!t) return false;
  if (/[.?!…]/.test(t)) return true;
  return /\s/.test(t);
}

function sentence(q: string): string {
  let t = q.trim().replace(/[,;:\s]+$/g, '').trim();
  if (!t) return '';
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (!/[.?!…]$/.test(t)) t += '.';
  return t;
}

export function quotesOf(raw: string): string[] {
  const out: string[] = [];
  for (const m of raw.matchAll(/[“"]([^”"]*)[”"]/g)) {
    const q = m[1].trim();
    if (!isSpeech(q)) continue;
    const bare = q.replace(/[,;:\s]+$/g, '').toLowerCase();
    if (out.some((prev) => prev.replace(/[,;:\s.?!…]+$/g, '').toLowerCase().includes(bare))) continue;
    out.push(q);
  }
  return out;
}

const SUBJECT: Record<string, (pack: CountryPack) => string> = {
  partner: () => 'Your partner',
  mother: (p) => `The ${p.roles.mother}`,
  elder: (p) => `The ${p.roles.elder}`,
  brother: (p) => `The ${p.roles.brother}`,
  vendor: () => 'The vendor',
  stranger: () => 'Someone',
  advocate: () => 'The go-between',
};

/**
 * What to record. Quoted speech is the line; a stage direction with no quote
 * is read as a sentence that names the role, never the rolled proper name.
 */
export function lineToSpeech(speaker: string, raw: string, pack: CountryPack): Speech {
  const base = resolvePlaceholders(raw, pack);
  const quotes = quotesOf(base.text);
  if (quotes.length) {
    const text = tidy(quotes.map(sentence).filter(Boolean).join(' '));
    const hadName = NAME.test(quotes.join(' '));
    NAME.lastIndex = 0;
    return { text, needsName: needsAName(hadName, text) };
  }
  let text = base.text;
  if (/^[a-z]/.test(text)) {
    const subject = (SUBJECT[speaker] ?? (() => 'They'))(pack);
    text = `${subject} ${text}`;
  }
  if (text && !/[.?!…]$/.test(text)) text += '.';
  text = tidy(text);
  return { text, needsName: needsAName(base.needsName, text) };
}

/** Compare a manifest line with a recorded script, ignoring case and punctuation. */
export function normSpeech(s: string): string {
  return s.normalize('NFC').toLowerCase().replace(/[“”"'.,!?;:…]/g, '').replace(/\s+/g, ' ').trim();
}
