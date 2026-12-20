import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { brandHtml } from '@keyhold/brand';

export default defineConfig({
  plugins: [react(), { name: 'brand', transformIndexHtml: (html) => brandHtml(html) }],
  envDir: '../..',
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  test: { environment: 'jsdom', setupFiles: ['./test/setup.ts'] },
});
