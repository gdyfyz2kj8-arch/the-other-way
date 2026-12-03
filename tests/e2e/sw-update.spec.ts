import { test, expect, type Browser, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { build } from 'vite';

const OUT = resolve('test-results/sw-dist');
const BASE = '/the-other-way';
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
};

let server: Server;
let port = 0;
/** When set, the shell is served with a deleted bundle name unless the URL has ?v=. */
let lie = false;
/** Replaces sw.js or the shell outright. Used to install the old otw-v1 worker. */
let swOverride: string | null = null;
let shellOverride: string | null = null;

/** The worker that stranded returning players: cache-first, and the name never changes. */
const OLD_SW = `
const CACHE = 'otw-v1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html']).catch(() => {})));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
      return res;
    })),
  );
});
`;

function mainBundle(): string {
  const names = readdirSync(join(OUT, 'assets')).filter((name) => /^main-.*\.js$/.test(name));
  if (names.length !== 1) throw new Error(`expected one main bundle in ${OUT}, found ${names.join(', ') || 'none'}`);
  return names[0]!;
}

function stampedCache(): string {
  const js = readFileSync(join(OUT, 'sw.js'), 'utf8');
  const name = js.match(/otw-[a-f0-9]{12}/);
  if (!name) throw new Error('dist/sw.js has no stamped cache name');
  return name[0];
}

async function buildStamped(stamp: string) {
  process.env.OTW_BUILD_STAMP = stamp;
  await build({
    root: process.cwd(),
    build: { outDir: OUT, emptyOutDir: true },
    logLevel: 'warn',
  });
}

function fileFor(pathname: string): string | null {
  if (!pathname.startsWith(`${BASE}/`) && pathname !== BASE) return null;
  let rel = decodeURIComponent(pathname.slice(BASE.length)).replace(/^\/+/, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  if (rel.split('/').includes('..')) return null;
  const file = normalize(join(OUT, rel));
  const root = normalize(OUT);
  if (file !== root && !file.startsWith(root + sep)) return null;
  return file;
}

function startServer(): Promise<void> {
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === BASE) {
      res.writeHead(302, { location: `${BASE}/` });
      res.end();
      return;
    }
    const file = fileFor(url.pathname);
    if (!file) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    let body: Buffer;
    try {
      if (!statSync(file).isFile()) throw new Error('not a file');
      body = readFileSync(file);
    } catch {
      res.writeHead(404);
      res.end('missing');
      return;
    }
    const isShell = file.endsWith(`${sep}index.html`) && file === join(OUT, 'index.html');
    if (swOverride && file.endsWith(`${sep}sw.js`)) body = Buffer.from(swOverride);
    if (shellOverride && isShell) body = Buffer.from(shellOverride);
    if (lie && isShell && !url.searchParams.has('v')) {
      const text = body.toString('utf8').replace(
        /\/assets\/main-[A-Za-z0-9_-]+\.js/g,
        '/assets/main-DOESNOTEXIST.js',
      );
      body = Buffer.from(text);
    }
    const ext = extname(file);
    const fresh = ext === '.html' || file.endsWith(`${sep}sw.js`) || ext === '.webmanifest';
    res.writeHead(200, {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': fresh ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    res.end(body);
  });
  return new Promise((resolveListen) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      port = typeof addr === 'object' && addr ? addr.port : 0;
      resolveListen();
    });
  });
}

async function openGame(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('pageerror', error.message));
  return page;
}

async function waitForStamp(page: Page, stamp: string) {
  await page.waitForSelector('#game canvas', { timeout: 30_000 });
  await page.waitForFunction((expected) => {
    const w = window as unknown as { __game?: unknown; __OTW_BUILD_STAMP__?: string };
    const box = document.querySelector('#game canvas');
    return Boolean(w.__game && w.__OTW_BUILD_STAMP__ === expected && box && box.clientWidth > 100);
  }, stamp, { timeout: 30_000 });
}

test.describe.configure({ mode: 'serial', timeout: 300_000 });

test.beforeAll(async () => {
  mkdirSync('test-results', { recursive: true });
  await buildStamped('a');
  await startServer();
});

test.afterAll(async () => {
  delete process.env.OTW_BUILD_STAMP;
  if (!server) return;
  await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
});

test('a redeploy with a new bundle hash still loads the game', async ({ browser }) => {
  const firstBundle = mainBundle();
  const firstCache = stampedCache();
  const page = await openGame(browser);
  const origin = `http://127.0.0.1:${port}${BASE}/`;
  const missed: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400) missed.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await waitForStamp(page, 'a');
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return Boolean(reg?.active && navigator.serviceWorker.controller);
  });
  const scope = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { scope: reg?.scope ?? '', script: reg?.active?.scriptURL ?? '' };
  });
  expect(scope.script).toContain(`${BASE}/sw.js`);
  expect(scope.scope).toBe(`http://127.0.0.1:${port}${BASE}/`);
  expect(await page.evaluate(() => localStorage.getItem('otw.save.v1'))).toBeNull();
  const cachesBefore = await page.evaluate(async () => caches.keys());
  expect(cachesBefore).toEqual([firstCache]);

  await buildStamped('b');
  const secondBundle = mainBundle();
  const secondCache = stampedCache();
  expect(secondBundle).not.toBe(firstBundle);
  expect(secondCache).not.toBe(firstCache);
  console.log(`redeploy ${firstBundle} -> ${secondBundle}, cache ${firstCache} -> ${secondCache}`);

  missed.length = 0;
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await waitForStamp(page, 'b');
  expect(missed, missed.join('\n')).toEqual([]);
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
  });
  await page.waitForFunction(async (previous) => {
    const keys = await caches.keys();
    return keys.length === 1 && keys[0] !== previous && keys[0].startsWith('otw-');
  }, firstCache);

  // The new worker purged the previous bucket, so load once more online and let it fill its own.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForStamp(page, 'b');
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});

  mkdirSync('/opt/cursor/artifacts', { recursive: true });
  await page.screenshot({ path: '/opt/cursor/artifacts/sw-redeploy-title.png' });

  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForStamp(page, 'b');
  await page.context().setOffline(false);
  expect(await page.evaluate(() => localStorage.getItem('otw.save.v1'))).toBeNull();
  await page.context().close();
});

test('a failed main bundle reloads once with a cache-bust query', async ({ browser }) => {
  lie = true;
  try {
    const page = await openGame(browser);
    const origin = `http://127.0.0.1:${port}${BASE}/`;
    await page.goto(origin, { waitUntil: 'commit' });
    await page.waitForFunction(() => {
      const w = window as unknown as { __game?: unknown; __OTW_BUILD_STAMP__?: string };
      return /[?&]v=/.test(location.href) && Boolean(w.__game) && w.__OTW_BUILD_STAMP__ === 'b';
    }, null, { timeout: 30_000 });
    // A successful boot clears the one-shot guard so a later stale chunk can reload again.
    expect(await page.evaluate(() => sessionStorage.getItem('otw-shell-bust'))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('otw.save.v1'))).toBeNull();
    const v = new URL(page.url()).searchParams.getAll('v');
    expect(v).toHaveLength(1);
    await page.screenshot({ path: '/opt/cursor/artifacts/sw-guard-recovered.png' });
    await page.context().close();
  } finally {
    lie = false;
  }
});

test('a stuck otw-v1 cache boots the game on the next visit without a manual reload', async ({ browser }) => {
  const real = readFileSync(join(OUT, 'index.html'), 'utf8');
  const stale = real
    .replace(/<script>\s*[\s\S]*?otw-shell-bust[\s\S]*?<\/script>/, '')
    .replace(/src="[^"]*\/assets\/main-[^"]+\.js"/, 'src="/the-other-way/assets/main-STALE.js"')
    .replace('</head>', '<script>navigator.serviceWorker.register("./sw.js").catch(function(){})</script></head>');
  expect(stale).not.toContain('otw-shell-bust');
  expect(stale).toContain('main-STALE.js');
  expect(stale).toContain('serviceWorker.register');

  swOverride = OLD_SW;
  shellOverride = stale;
  const page = await openGame(browser);
  const origin = `http://127.0.0.1:${port}${BASE}/`;
  try {
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(async () => {
      const keys = await caches.keys();
      return keys.includes('otw-v1') && !!navigator.serviceWorker.controller;
    });
    expect(await page.evaluate(() => Boolean((window as unknown as { __game?: unknown }).__game))).toBe(false);

    // The deploy is on the network now. Ask the browser to check sw.js. That is not a reload:
    // the new worker's activate navigates this blank tab to the live shell.
    swOverride = null;
    shellOverride = null;
    const stamp = process.env.OTW_BUILD_STAMP ?? 'a';
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg?.update();
    });
    await waitForStamp(page, stamp);
    expect(await page.evaluate(async () => (await caches.keys()).includes('otw-v1'))).toBe(false);
    expect(await page.evaluate(() => sessionStorage.getItem('otw-shell-bust'))).toBeNull();
  } finally {
    swOverride = null;
    shellOverride = null;
    await page.context().close();
  }
});
