/**
 * Which fetch strategy the service worker uses.
 * Kept pure so the rules can be tested without a browser.
 *
 * Navigations and the app shell are network-fresh: always ask the network,
 * and only then fall back to Cache Storage. Hashed Vite files under /assets/
 * are cache-first. The GitHub Pages base (/the-other-way/) is just a prefix
 * on the pathname; nothing here hard-codes it.
 */

export type SwPlan = 'passthrough' | 'cache-first' | 'network-first' | 'network-fresh';

/** Vite's content hash: name-<8+ base64url chars>.ext, anywhere under /assets/. */
const HASHED_ASSET = /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/i;

export interface SwFetchInput {
  method: string;
  url: string;
  /** Origin of the page and the worker. Cross-origin requests are left alone. */
  origin: string;
  mode?: string;
  hasRange?: boolean;
}

export function isHashedAsset(pathname: string): boolean {
  return HASHED_ASSET.test(pathname);
}

/** The HTML shell. A stale copy of this is what blanks the game after a deploy. */
export function isShellPath(pathname: string): boolean {
  return pathname.endsWith('/') || pathname.endsWith('/index.html') || /\.html$/i.test(pathname);
}

export function swPlan(input: SwFetchInput): SwPlan {
  if (input.method !== 'GET') return 'passthrough';
  // Range requests (audio, some fonts) must reach the network intact.
  if (input.hasRange) return 'passthrough';
  let url: URL;
  try {
    url = new URL(input.url);
  } catch {
    return 'passthrough';
  }
  if (url.origin !== input.origin) return 'passthrough';
  // Shell, navigations, and the worker script itself: never answer from a
  // previous deploy. network-fresh also skips the browser HTTP cache.
  if (input.mode === 'navigate' || isShellPath(url.pathname) || /\/sw\.js$/i.test(url.pathname) || /\/manifest\.webmanifest$/i.test(url.pathname)) {
    return 'network-fresh';
  }
  if (isHashedAsset(url.pathname)) return 'cache-first';
  return 'network-first';
}

/** index.html and the scope URL, resolved from the worker script so the base path is kept. */
export function shellUrlsFor(workerScriptUrl: string): string[] {
  const scope = new URL('./', workerScriptUrl);
  return [new URL('index.html', scope).href, scope.href];
}

export function precacheUrls(workerScriptUrl: string): string[] {
  const scope = new URL('./', workerScriptUrl);
  return ['', 'index.html', 'manifest.webmanifest'].map((path) => new URL(path, scope).href);
}
