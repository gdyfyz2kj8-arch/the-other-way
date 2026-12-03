import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { cacheInputs, cacheVersion } from './cacheVersion.ts';
import { writeServiceWorker } from './emit.ts';

const SOURCE = ['strategy.ts', 'respond.ts', 'activate.ts', 'sw.ts', 'cacheVersion.ts', 'emit.ts', 'plugin.ts'];

/**
 * Stamps dist/sw.js with a cache name taken from this build's shell and asset
 * names, so the file bytes change whenever a deploy would change the bundle.
 * Also appends a build stamp to main.ts when OTW_BUILD_STAMP is set, which the
 * redeploy test uses to force a new bundle hash. Production builds leave it unset.
 */
export function serviceWorkerPlugin(): Plugin {
  let root = '';
  let outDir = '';
  return {
    name: 'otw-service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    transform(code, id) {
      const stamp = process.env.OTW_BUILD_STAMP;
      if (!stamp || !/^[A-Za-z0-9._-]{1,40}$/.test(stamp)) return null;
      const norm = id.split('\\').join('/');
      if (!norm.includes('/src/main.ts')) return null;
      if (code.includes('__OTW_BUILD_STAMP__')) return null;
      return `${code}\nglobalThis.__OTW_BUILD_STAMP__ = ${JSON.stringify(stamp)};\n`;
    },
    async closeBundle() {
      const indexPath = join(outDir, 'index.html');
      if (!existsSync(indexPath)) {
        throw new Error(`otw: cannot stamp sw.js, missing ${indexPath}`);
      }
      const name = cacheVersion(cacheInputs(outDir, SOURCE.map((file) => join(root, 'src/sw', file))));
      await writeServiceWorker({
        outFile: join(outDir, 'sw.js'),
        cacheName: name,
        entry: join(root, 'src/sw/sw.ts'),
        absWorkingDir: root,
      });
    },
  };
}
