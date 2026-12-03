/**
 * Cache read/write for one fetch. The worker passes the real Cache Storage;
 * tests pass a fake. A null plan result is not used: passthrough never calls this.
 */

import { isShellPath, type SwPlan } from './strategy';

export interface CacheBucket {
  match(url: string): Promise<Response | undefined>;
  put(url: string, res: Response): Promise<void>;
}

export interface SwRuntime {
  /** Ordinary fetch (HTTP cache allowed). Used for icons, voice, and other mutable files. */
  fetch(url: string): Promise<Response>;
  /** Bypass the HTTP cache. Used for the shell and sw.js so a deploy cannot stay sticky. */
  fetchFresh(url: string): Promise<Response>;
  open(): Promise<CacheBucket>;
}

export interface SwJob {
  url: string;
  mode?: string;
}

const offline = () => new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });

function storeable(url: string, res: Response): boolean {
  if (!res.ok) return false;
  if (res.type === 'opaque' || res.type === 'opaqueredirect') return false;
  // Never keep a copy of the worker. The browser updates it on its own;
  // a cached copy here is how a worker gets stuck on itself.
  try {
    return !/\/sw\.js$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

async function remember(rt: SwRuntime, url: string, res: Response): Promise<void> {
  try {
    if (!storeable(url, res)) return;
    const cache = await rt.open();
    await cache.put(url, res.clone());
  } catch {
    // A full disk, or a browser that refuses this particular request.
  }
}

async function match(rt: SwRuntime, url: string): Promise<Response | undefined> {
  try {
    const cache = await rt.open();
    return await cache.match(url);
  } catch {
    return undefined;
  }
}

async function cacheFirst(url: string, rt: SwRuntime): Promise<Response> {
  const hit = await match(rt, url);
  if (hit) return hit;
  try {
    const res = await rt.fetch(url);
    if (res.ok) await remember(rt, url, res);
    return res;
  } catch {
    return offline();
  }
}

async function networkFirst(job: SwJob, rt: SwRuntime, shellUrls: string[], fresh: boolean): Promise<Response> {
  try {
    const res = fresh ? await rt.fetchFresh(job.url) : await rt.fetch(job.url);
    if (res.ok) await remember(rt, job.url, res);
    return res;
  } catch {
    const hit = await match(rt, job.url);
    if (hit) return hit;
    let path = '';
    try {
      path = new URL(job.url).pathname;
    } catch {
      path = '';
    }
    if (job.mode === 'navigate' || isShellPath(path)) {
      for (const shell of shellUrls) {
        const fallback = await match(rt, shell);
        if (fallback) return fallback;
      }
    }
    return offline();
  }
}

export async function fulfill(plan: Exclude<SwPlan, 'passthrough'>, job: SwJob, rt: SwRuntime, shellUrls: string[]): Promise<Response> {
  if (plan === 'cache-first') return cacheFirst(job.url, rt);
  return networkFirst(job, rt, shellUrls, plan === 'network-fresh');
}
