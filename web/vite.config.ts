/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflareHeaders } from './headers-plugin.ts';

export default defineConfig({
  plugins: [react(), cloudflareHeaders()],
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: true },
  test: {
    name: 'web',
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
