/**
 * What to do when a new worker takes over.
 * If an older bucket was actually deleted (the stuck otw-v1 cache, or a previous
 * build's stamp), reload open windows once so they leave the shell that has no guard.
 */

export interface RescueClient {
  url: string;
  navigate(url: string): Promise<unknown>;
}

export async function onActivate(deps: {
  cacheName: string;
  cacheKeys(): Promise<string[]>;
  deleteCache(name: string): Promise<unknown>;
  claim(): Promise<void>;
  windows(): Promise<RescueClient[]>;
}): Promise<string[]> {
  const purged: string[] = [];
  try {
    const keys = await deps.cacheKeys();
    for (const key of keys) {
      if (key === deps.cacheName) continue;
      try {
        await deps.deleteCache(key);
        purged.push(key);
      } catch {
        /* This bucket stays. Still drop the others, and still claim. */
      }
    }
  } catch {
    /* Cache Storage can throw in private mode. Claiming still retires the old worker. */
  }
  await deps.claim();
  if (purged.length) {
    const open = await deps.windows();
    // Don't await. Activate's waitUntil must finish before this worker can answer
    // the navigation it just started; waiting here aborts that load.
    for (const client of open) {
      client.navigate(client.url).catch(() => {});
    }
  }
  return purged;
}
