import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { brand } from '@keyhold/brand';

export default defineConfig({
  plugins: [react(), { name: 'brand', transformIndexHtml: (html) => html.replaceAll('%BRAND_NAME%', brand.name).replaceAll('%BRAND_THEME%', brand.themeColor) }],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  test: { environment: 'jsdom', setupFiles: ['./test/setup.ts'] },
});
