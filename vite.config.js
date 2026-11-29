import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  server: {
    watch: {
      ignored: ['**/work/**', '**/dist/**'],
    },
  },
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        survival: resolve(__dirname, 'survival.html'),
        pve: resolve(__dirname, 'pve.html'),
      },
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
