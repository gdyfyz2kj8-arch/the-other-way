/**
 * Production service worker. Vite stamps __OTW_CACHE_NAME__ into dist/sw.js
 * after each build (see plugin.ts). Do not put a hand-written copy in public/:
 * a fixed cache name is what stranded players on a deleted bundle.
 */

import { onActivate } from './activate';
import { fulfill } from './respond';
import { precacheUrls, shellUrlsFor, swPlan } from './strategy';

declare const __OTW_CACHE_NAME__: string;

const CACHE = __OTW_CACHE_NAME__;

interface RescueClient {
  url: string;
  navigate(url: string): Promise<unknown>;
}

interface WorkerSelf {
  skipWaiting(): void;
  location: { href: string; origin: string };
  clients: {
    claim(): Promise<void>;
    matchAll(options: { type: 'window' }): Promise<RescueClient[]>;
  };
  addEventListener(type: 'install' | 'activate' | 'fetch', listener: (event: WorkerEvent) => void): void;
}

interface WorkerEvent {
  request?: Request;
  waitUntil(work: Promise<unknown>): void;
  respondWith(work: Promise<Response>): void;
}

const sw = self as unknown as WorkerSelf;
sw.skipWaiting();

function freshGet(url: string): Promise<Response> {
  return fetch(url, { cache: 'no-store', credentials: 'same-origin', redirect: 'follow' });
}

sw.addEventListener('install', () => {
  // Do not fetch here. A stuck cache-first worker still controls this script, and a
  // precache request can deadlock inside that worker so this one never activates.
  sw.skipWaiting();
});

sw.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Rescue open tabs before any fetch. A stuck worker can swallow fetches and
    // would otherwise keep this activate event from finishing.
    await onActivate({
      cacheName: CACHE,
      cacheKeys: () => caches.keys(),
      deleteCache: (name) => caches.delete(name),
      claim: () => sw.clients.claim(),
      windows: () => sw.clients.matchAll({ type: 'window' }),
    });
    await precache();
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
        const res = await Promise.race([
          freshGet(bust.href),
          new Promise<Response>((_, reject) => setTimeout(() => reject(new Error('precache timeout')), 4000)),
        ]);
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
