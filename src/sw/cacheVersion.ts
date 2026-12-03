import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Cache Storage bucket for one build. The id changes when index.html or the
 * hashed asset names change, which is what makes the browser fetch a new
 * sw.js and drop the previous bucket on activate.
 */
export function cacheVersion(parts: readonly string[]): string {
  const hash = createHash('sha256');
  for (const part of parts) {
    hash.update(String(part.length));
    hash.update('\0');
    hash.update(part);
    hash.update('\0');
  }
  return `otw-${hash.digest('hex').slice(0, 12)}`;
}

/** Bytes that must change the cache id: the shell, every hashed filename, and the worker source. */
export function cacheInputs(distDir: string, sourceFiles: readonly string[]): string[] {
  const parts: string[] = [readFileSync(join(distDir, 'index.html'), 'utf8')];
  const names = readdirSync(join(distDir, 'assets')).sort();
  for (const name of names) parts.push(name);
  for (const file of sourceFiles) parts.push(readFileSync(file, 'utf8'));
  return parts;
}
