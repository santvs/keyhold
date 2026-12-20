import { defineConfig, loadEnv } from 'vite';
import { brandHtml } from '@keyhold/brand';

// PORTAL_URL is where Sign in and Start free go (the portal app). Set it per environment.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, '../..', ''), ...process.env };
  const portal = (env.PORTAL_URL ?? 'http://localhost:5173').replace(/\/$/, '');
  return {
    plugins: [{ name: 'brand', transformIndexHtml: (html: string) => brandHtml(html, { PORTAL_URL: portal }) }],
    server: { port: 5175, strictPort: true },
    test: { environment: 'node' },
  };
});
