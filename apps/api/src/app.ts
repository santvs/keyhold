import express from 'express';
import type { Database } from '@keyhold/db';
import { requireAuth } from './context.js';
import { errorHandler } from './errors.js';
import { identityRoutes } from './modules/identity/routes.js';
import { portfolioRoutes } from './modules/portfolio/routes.js';

export interface AppOptions { db: Database; jwtSecret: string; devLogin: boolean }

export function createApp({ db, jwtSecret, devLogin }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
  app.use('/api', identityRoutes(db, jwtSecret, { devLogin }));
  app.use('/api', requireAuth(db, jwtSecret), portfolioRoutes(db));
  app.use(errorHandler);
  return app;
}
