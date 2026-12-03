import { build } from 'esbuild';

/** Bundle the worker to one classic script and stamp its cache bucket name. */
export async function writeServiceWorker(opts: {
  outFile: string;
  cacheName: string;
  entry: string;
  absWorkingDir: string;
}): Promise<void> {
  if (!/^otw-[a-f0-9]{12}$/.test(opts.cacheName)) {
    throw new Error(`refusing to stamp an unexpected cache name: ${opts.cacheName}`);
  }
  await build({
    absWorkingDir: opts.absWorkingDir,
    entryPoints: [opts.entry],
    outfile: opts.outFile,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    legalComments: 'none',
    logLevel: 'warning',
    banner: {
      js: `/* The Other Way — cache ${opts.cacheName}. Navigations are network-first; hashed /assets files are cache-first. */`,
    },
    define: {
      __OTW_CACHE_NAME__: JSON.stringify(opts.cacheName),
    },
  });
}
