import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { serviceWorkerPlugin } from './src/sw/plugin.ts';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the repo at /the-other-way/
  base: command === 'build' ? '/the-other-way/' : '/',
  plugins: [serviceWorkerPlugin()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        ai: resolve(import.meta.dirname, 'lab/ai.html'),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
}));
