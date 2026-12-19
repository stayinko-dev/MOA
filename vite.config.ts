import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages serves this project under /MOA/; local dev stays at /.
  base: process.env.GITHUB_ACTIONS ? '/MOA/' : '/',
  plugins: [react()],
  build: {
    // Vendor chunks change rarely, so browsers keep them cached
    // across deploys while the app chunk stays small. Check sizes
    // with `npm run bundle:check` after a build (docs/performance.md).
    rollupOptions: {
      output: {
        manualChunks: (id: string) => {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'react';
          if (id.includes('node_modules/@supabase')) return 'supabase';
          // Batch unit 87: batch-unit copy is split into Early/Mid/
          // Late parts per locale; pin each part to its own chunk
          // so no dictionary chunk nears the 340 KB ceiling.
          const batchCopy = id.match(
            /src\/i18n\/(en|ko)Batch(Early|Mid|Late|Final)\.ts$/);
          if (batchCopy) {
            return `${batchCopy[1]}-batch-${batchCopy[2].toLowerCase()}`;
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    clearMocks: true,
  },
});
