/**
 * Write the voice-line manifest and the list of mp3s that actually exist.
 * Drop files in public/voice/<country>/, then run this so the game will play them.
 * Missing files are never requested (no 404s in the console).
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildManifest } from '../src/core/voice/catalog';

const root = join(import.meta.dirname, '..');
const voiceDir = join(root, 'public/voice');

function mp3s(dir: string): string[] {
  const out: string[] = [];
  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...mp3s(path));
    else if (name.endsWith('.mp3')) out.push(relative(voiceDir, path).split('\\').join('/'));
  }
  return out;
}

const manifest = buildManifest();
mkdirSync(join(root, 'src/data/voice'), { recursive: true });
writeFileSync(join(root, 'src/data/voice/manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

const files = mp3s(voiceDir).sort();
writeFileSync(join(root, 'src/data/voice/available.json'), `${JSON.stringify({ files }, null, 2)}\n`);

const voiceData = join(root, 'src/data/voice');
for (const name of readdirSync(voiceData)) {
  const match = /^([a-z]+)-clips\.json$/.exec(name);
  if (!match) continue;
  const raw = readFileSync(join(voiceData, name), 'utf8');
  mkdirSync(join(voiceDir, match[1]), { recursive: true });
  writeFileSync(join(voiceDir, match[1], 'index.json'), raw.endsWith('\n') ? raw : `${raw}\n`);
}

for (const [id, country] of Object.entries(manifest.countries)) {
  console.log(`${id}: ${country.lineCount} lines, ${country.partnerLines} partner lines, ${country.partnerCharacters} partner characters`);
}
console.log(`audio files: ${files.length}`);
