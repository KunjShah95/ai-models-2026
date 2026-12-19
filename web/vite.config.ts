import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html. three.js stays on the CDN (window.THREE), as before,
// so the bundle only carries React, Motion and the app.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      external: ['three'],
      output: {
        format: 'iife',
        globals: { three: 'THREE' },
        inlineDynamicImports: true,
      },
    },
  },
});
