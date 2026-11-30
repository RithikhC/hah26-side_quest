import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the static build works on GitHub Pages under /hah26-side_quest/
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { chunkSizeWarningLimit: 900 },
  server: { watch: { ignored: ['**/docs/**', '**/pitch/**', '**/data/**', '**/ml/**', '**/dist/**', '**/demo/**', '**/scripts/**'] } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
