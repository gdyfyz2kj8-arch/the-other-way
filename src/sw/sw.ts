/**
 * Production service worker. Vite stamps __OTW_CACHE_NAME__ into dist/sw.js
 * after each build (see plugin.ts). Do not put a hand-written copy in public/:
 * a fixed cache name is what stranded players on a deleted bundle.
 */

import { fulfill } from './respond';
import { precacheUrls, shellUrlsFor, swPlan } from './strategy';

declare const __OTW_CACHE_NAME__: string;

const CACHE = __OTW_CACHE_NAME__;

interface WorkerSelf {
  skipWaiting(): void;
  location: { href: string; origin: string };
  clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate' | 'fetch', listener: (event: WorkerEvent) => void): void;
}

interface WorkerEvent {
  request?: Request;
  waitUntil(work: Promise<unknown>): void;
  respondWith(work: Promise<Response>): void;
}

const sw = self as unknown as WorkerSelf;

function freshGet(url: string): Promise<Response> {
  return fetch(url, { cache: 'no-store', credentials: 'same-origin', redirect: 'follow' });
}

sw.addEventListener('install', (event) => {
  sw.skipWaiting();
  event.waitUntil(precache());
});

sw.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      await dropOldCaches();
    } catch {
      // A failed purge must not abort activation, or the old worker keeps the page.
    }
    await sw.clients.claim();
  })());
});

sw.addEventListener('fetch', (event) => {
  const request = event.request;
  if (!request) return;
  const plan = swPlan({
    method: request.method,
    url: request.url,
    origin: sw.location.origin,
    mode: request.mode,
    hasRange: request.headers.has('range'),
  });
  if (plan === 'passthrough') return;
  event.respondWith(fulfill(plan, { url: request.url, mode: request.mode }, runtime(), shellUrlsFor(sw.location.href)));
});

/** Precache with a throwaway query so a still-controlling old worker cannot hand us its stale shell. */
async function precache(): Promise<void> {
  try {
    const cache = await caches.open(CACHE);
    await Promise.all(precacheUrls(sw.location.href).map(async (clean) => {
      try {
        const bust = new URL(clean);
        bust.searchParams.set('sw-precache', CACHE);
        const res = await freshGet(bust.href);
        if (!res.ok) return;
        await cache.put(clean, res);
      } catch {
        /* Offline during install: the fetch handler fills the cache later. */
      }
    }));
  } catch {
    /* Installing must succeed even when Cache Storage is unavailable. */
  }
}

async function dropOldCaches(): Promise<void> {
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
}

function runtime() {
  return {
    fetch: (url: string) => fetch(url),
    fetchFresh: freshGet,
    async open() {
      const cache = await caches.open(CACHE);
      return {
        match: (url: string) => cache.match(url),
        put: (url: string, res: Response) => cache.put(url, res),
      };
    },
  };
}
