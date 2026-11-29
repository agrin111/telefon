import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // مسیرهای نسبی لازم است تا فایل‌های build داخل Electron با file:// باز شوند.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome124',
  },
  server: {
    port: 5173,
    strictPort: true,
    host: '127.0.0.1',
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
