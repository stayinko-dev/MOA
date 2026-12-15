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
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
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
