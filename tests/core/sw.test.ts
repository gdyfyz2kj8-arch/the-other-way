import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { afterEach, describe, expect, it } from 'vitest';
import { onActivate } from '../../src/sw/activate';
import { cacheInputs, cacheVersion } from '../../src/sw/cacheVersion';
import { writeServiceWorker } from '../../src/sw/emit';
import { fulfill, type SwRuntime } from '../../src/sw/respond';
import { claimShellBust, clearShellBust, SHELL_BUST_KEY } from '../../src/sw/shellGuard';
import { isHashedAsset, precacheUrls, shellUrlsFor, swPlan } from '../../src/sw/strategy';

const ORIGIN = 'https://gdyfyz2kj8-arch.github.io';
const BASE = `${ORIGIN}/the-other-way`;

function plan(path: string, extra: { mode?: string; method?: string; hasRange?: boolean; origin?: string } = {}) {
  return swPlan({
    method: extra.method ?? 'GET',
    url: path.startsWith('http') ? path : `${ORIGIN}${path}`,
    origin: extra.origin ?? ORIGIN,
    mode: extra.mode,
    hasRange: extra.hasRange,
  });
}

describe('service worker strategy', () => {
  it('loads the shell from the network, including under the GitHub Pages base', () => {
    expect(plan('/the-other-way/', { mode: 'navigate' })).toBe('network-fresh');
    expect(plan('/the-other-way/index.html')).toBe('network-fresh');
    expect(plan('/the-other-way/index.html', { mode: 'navigate' })).toBe('network-fresh');
    expect(plan('/the-other-way/lab/ai.html')).toBe('network-fresh');
    expect(plan('/index.html', { mode: 'navigate' })).toBe('network-fresh');
  });

  it('cache-first only for content-hashed /assets files', () => {
    expect(plan('/the-other-way/assets/main-B1K3jbuD.js')).toBe('cache-first');
    expect(plan('/the-other-way/assets/main-RHP3oiBz.js')).toBe('cache-first');
    expect(plan('/the-other-way/assets/index-Abcdef12.css')).toBe('cache-first');
    expect(plan('/assets/young-serif-latin-400-normal-C1oD4y1k.woff2')).toBe('cache-first');
    expect(isHashedAsset('/the-other-way/assets/logo.png')).toBe(false);
    expect(plan('/the-other-way/assets/logo.png')).toBe('network-first');
  });

  it('does not cache-first the worker, the manifest, icons, or other origins', () => {
    expect(plan('/the-other-way/sw.js')).toBe('network-fresh');
    expect(plan('/the-other-way/manifest.webmanifest')).toBe('network-fresh');
    expect(plan('/the-other-way/icons/icon-180.png')).toBe('network-first');
    expect(plan('/the-other-way/gallery/painting.webp')).toBe('network-first');
    expect(plan('https://cdn.example/the-other-way/assets/main-B1K3jbuD.js', { origin: ORIGIN })).toBe('passthrough');
  });

  it('leaves non-GET and range requests to the browser', () => {
    expect(plan('/the-other-way/index.html', { method: 'POST' })).toBe('passthrough');
    expect(plan('/the-other-way/assets/main-B1K3jbuD.js', { hasRange: true })).toBe('passthrough');
    expect(plan('/the-other-way/voice/line.mp3', { hasRange: true })).toBe('passthrough');
  });

  it('resolves the shell from the worker script so the base path is kept', () => {
    expect(shellUrlsFor(`${BASE}/sw.js`)).toEqual([`${BASE}/index.html`, `${BASE}/`]);
    expect(precacheUrls(`${BASE}/sw.js`)).toEqual([
      `${BASE}/`,
      `${BASE}/index.html`,
      `${BASE}/manifest.webmanifest`,
    ]);
    expect(shellUrlsFor('https://example.com/sw.js')).toEqual([
      'https://example.com/index.html',
      'https://example.com/',
    ]);
  });
});

function fakeNet() {
  const stored = new Map<string, Response>();
  const fetches: string[] = [];
  const fresh: string[] = [];
  const fail = new Set<string>();
  const rt: SwRuntime = {
    async fetch(url) {
      fetches.push(url);
      if (fail.has('*') || fail.has(url)) throw new Error('offline');
      if (url.includes('/missing')) return new Response('missing', { status: 404 });
      return new Response(`net:${url}`, { status: 200 });
    },
    async fetchFresh(url) {
      fresh.push(url);
      if (fail.has('*') || fail.has(url)) throw new Error('offline');
      if (url.includes('/missing')) return new Response('missing', { status: 404 });
      return new Response(`fresh:${url}`, { status: 200 });
    },
    async open() {
      return {
        async match(url) {
          const hit = stored.get(url);
          return hit ? hit.clone() : undefined;
        },
        async put(url, res) {
          stored.set(url, res.clone());
        },
      };
    },
  };
  return {
    rt,
    fetches,
    fresh,
    fail,
    seed(url: string, body: string) {
      stored.set(url, new Response(body, { status: 200 }));
    },
    async stored(url: string) {
      const hit = stored.get(url);
      return hit ? hit.clone().text() : undefined;
    },
  };
}

describe('service worker responses', () => {
  const page = `${BASE}/`;
  const index = `${BASE}/index.html`;
  const asset = `${BASE}/assets/main-RHP3oiBz.js`;
  const shells = [index, page];

  it('fetches a navigation fresh and keeps it for offline', async () => {
    const net = fakeNet();
    const res = await fulfill('network-fresh', { url: page, mode: 'navigate' }, net.rt, shells);
    expect(await res.text()).toBe(`fresh:${page}`);
    expect(net.fresh).toEqual([page]);
    expect(net.fetches).toEqual([]);
    expect(await net.stored(page)).toBe(`fresh:${page}`);
  });

  it('falls back to the cached shell when the network is down', async () => {
    const net = fakeNet();
    net.seed(index, 'cached-shell');
    net.fail.add('*');
    const res = await fulfill('network-fresh', { url: `${page}?v=1`, mode: 'navigate' }, net.rt, shells);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('cached-shell');
  });

  it('does not serve a stale shell for an HTTP 404', async () => {
    const net = fakeNet();
    net.seed(index, 'cached-shell');
    const res = await fulfill('network-fresh', { url: `${BASE}/missing`, mode: 'navigate' }, net.rt, shells);
    expect(res.status).toBe(404);
    expect(await net.stored(`${BASE}/missing`)).toBeUndefined();
  });

  it('serves a hashed asset from cache without a second fetch', async () => {
    const net = fakeNet();
    net.seed(asset, 'cached-js');
    const res = await fulfill('cache-first', { url: asset }, net.rt, shells);
    expect(await res.text()).toBe('cached-js');
    expect(net.fetches).toEqual([]);
  });

  it('fetches a hashed asset once, and does not cache a 404 or sw.js', async () => {
    const net = fakeNet();
    const res = await fulfill('cache-first', { url: asset }, net.rt, shells);
    expect(await res.text()).toBe(`net:${asset}`);
    expect(await net.stored(asset)).toBe(`net:${asset}`);

    const missingUrl = `${BASE}/missing.js`;
    const missing = await fulfill('cache-first', { url: missingUrl }, net.rt, shells);
    expect(missing.status).toBe(404);
    expect(await net.stored(missingUrl)).toBeUndefined();

    const worker = `${BASE}/sw.js`;
    const sw = await fulfill('network-fresh', { url: worker }, net.rt, shells);
    expect(sw.status).toBe(200);
    expect(await net.stored(worker)).toBeUndefined();
  });
});

describe('cache version', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
    dirs.length = 0;
  });

  function dist(index: string, assets: string[]) {
    const dir = mkdtempSync(join(tmpdir(), 'otw-cache-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'index.html'), index);
    mkdirSync(join(dir, 'assets'));
    for (const name of assets) writeFileSync(join(dir, 'assets', name), 'x');
    return dir;
  }

  it('changes when the hashed bundle name changes and stays put when it does not', () => {
    const sources = [join(process.cwd(), 'src/sw/strategy.ts')];
    const a = cacheVersion(cacheInputs(dist('<script src="/the-other-way/assets/main-B1K3jbuD.js"></script>', ['main-B1K3jbuD.js']), sources));
    const b = cacheVersion(cacheInputs(dist('<script src="/the-other-way/assets/main-RHP3oiBz.js"></script>', ['main-RHP3oiBz.js']), sources));
    const a2 = cacheVersion(cacheInputs(dist('<script src="/the-other-way/assets/main-B1K3jbuD.js"></script>', ['main-B1K3jbuD.js']), sources));
    expect(a).toMatch(/^otw-[a-f0-9]{12}$/);
    expect(a).not.toBe(b);
    expect(a).toBe(a2);
  });
});

describe('stamped worker', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
    dirs.length = 0;
  });

  it('writes a worker whose bytes carry the cache name, skipWaiting, and claim', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'otw-sw-'));
    dirs.push(dir);
    const outFile = join(dir, 'sw.js');
    const cacheName = 'otw-abc123def456';
    await writeServiceWorker({
      outFile,
      cacheName,
      entry: join(process.cwd(), 'src/sw/sw.ts'),
      absWorkingDir: process.cwd(),
    });
    const js = readFileSync(outFile, 'utf8');
    expect(js).toContain(cacheName);
    expect(js).not.toContain('__OTW_CACHE_NAME__');
    expect(js).not.toContain('otw-v1');
    expect(js).toContain('skipWaiting');
    expect(js).toContain('claim');
    expect(js).toContain('matchAll');
    expect(js).toContain('navigate');
    expect(js).toContain('network-fresh');
    expect(js).toContain('cache-first');
  });
});

describe('activate rescues open windows', () => {
  function harness(keys: string[]) {
    const deleted: string[] = [];
    const navigated: string[] = [];
    let claimed = false;
    const clients = [
      { url: 'https://gdyfyz2kj8-arch.github.io/the-other-way/', navigate: async (url: string) => { navigated.push(url); } },
      { url: 'https://gdyfyz2kj8-arch.github.io/the-other-way/?week=12', navigate: async (url: string) => { navigated.push(url); } },
    ];
    return {
      deleted,
      navigated,
      claimed: () => claimed,
      run: (cacheName: string) => onActivate({
        cacheName,
        cacheKeys: async () => keys,
        deleteCache: async (name) => { deleted.push(name); },
        claim: async () => { claimed = true; },
        windows: async () => clients,
      }),
    };
  }

  it('reloads each window once when an old bucket is purged', async () => {
    const h = harness(['otw-v1', 'otw-aaaabbbbcccc', 'otw-111122223333']);
    const purged = await h.run('otw-111122223333');
    expect(purged).toEqual(['otw-v1', 'otw-aaaabbbbcccc']);
    expect(h.deleted).toEqual(['otw-v1', 'otw-aaaabbbbcccc']);
    expect(h.claimed()).toBe(true);
    expect(h.navigated).toEqual([
      'https://gdyfyz2kj8-arch.github.io/the-other-way/',
      'https://gdyfyz2kj8-arch.github.io/the-other-way/?week=12',
    ]);
  });

  it('does not navigate when this build is the only bucket', async () => {
    const h = harness(['otw-111122223333']);
    expect(await h.run('otw-111122223333')).toEqual([]);
    expect(h.deleted).toEqual([]);
    expect(h.claimed()).toBe(true);
    expect(h.navigated).toEqual([]);
  });
});

describe('shell bust guard', () => {
  it('allows one reload per incident, and a cleared key can fire again', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
    };
    expect(claimShellBust(storage)).toBe(true);
    expect(storage.getItem(SHELL_BUST_KEY)).toBe('1');
    expect(claimShellBust(storage)).toBe(false);
    clearShellBust(storage);
    expect(storage.getItem(SHELL_BUST_KEY)).toBeNull();
    expect(claimShellBust(storage)).toBe(true);
    expect(claimShellBust(null)).toBe(false);
  });
});

describe('index.html shell guard', () => {
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  const inline = html.match(/<script>\s*([\s\S]*?)<\/script>/);
  if (!inline) throw new Error('index.html is missing the shell guard script');
  const source = inline[1]!;

  it('uses sessionStorage and never the save storage', () => {
    expect(source).toContain('otw-shell-bust');
    expect(source).toContain('sessionStorage');
    expect(source).not.toContain('localStorage');
    expect(source).toContain("searchParams.set('v'");
    expect(source).toContain(', true)');
  });

  function install(href: string, already: string | null) {
    const store = new Map<string, string>();
    if (already != null) store.set('otw-shell-bust', already);
    let replaced: string | undefined;
    let capture: boolean | undefined;
    let listener: ((event: { target: unknown }) => void) | undefined;
    const context = vm.createContext({
      window: {
        addEventListener(_type: string, fn: (event: { target: unknown }) => void, useCapture: boolean) {
          listener = fn;
          capture = useCapture;
        },
      },
      sessionStorage: {
        getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
        setItem: (key: string, value: string) => { store.set(key, String(value)); },
      },
      location: {
        href,
        replace(url: string) { replaced = url; },
      },
      URL,
      Date,
      String,
    });
    vm.runInContext(source, context);
    if (!listener || capture !== true) throw new Error('guard did not listen in the capture phase');
    return {
      store,
      get replaced() { return replaced; },
      fire(target: unknown) { listener!({ target }); },
    };
  }

  it('reloads once when the main bundle fails, and keeps the base path', () => {
    const page = install(`${BASE}/`, null);
    page.fire({ tagName: 'SCRIPT', src: `${BASE}/assets/main-B1K3jbuD.js` });
    expect(page.replaced).toMatch(new RegExp(`^${BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/\\?v=\\d+$`));
    expect(page.store.get('otw-shell-bust')).toBe('1');
    const again = install(page.replaced!, '1');
    again.fire({ tagName: 'SCRIPT', src: `${BASE}/assets/main-STILLGONE.js` });
    expect(again.replaced).toBeUndefined();
  });

  it('ignores game errors and unrelated scripts', () => {
    const page = install(`${BASE}/?week=3`, null);
    page.fire({ tagName: undefined });
    page.fire({ tagName: 'LINK', src: `${BASE}/assets/index-Abcdef12.css` });
    page.fire({ tagName: 'SCRIPT', src: `${BASE}/icons/icon-180.png` });
    page.fire({ tagName: 'SCRIPT', src: 'https://example.com/extra.js' });
    expect(page.replaced).toBeUndefined();
    expect(page.store.size).toBe(0);
  });
});
