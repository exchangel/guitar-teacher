import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { alphaTab } from '@coderline/alphatab-vite';

export default defineConfig({
  plugins: [svelte(), alphaTab()],
  // alphaTab (~1.3 MB) is its own chunk, loaded only when a score is shown.
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
