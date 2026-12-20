import { Router } from 'express';
import type { Database } from '@keyhold/db';
import { ctxOf } from '../../context.js';
import { portfolioService } from './service.js';

export function portfolioRoutes(db: Database) {
  const r = Router();
  const svc = portfolioService(db);
  r.get('/properties', async (req, res, next) => { try { res.json(await svc.list(ctxOf(req))); } catch (e) { next(e); } });
  r.post('/properties', async (req, res, next) => { try { res.status(201).json(await svc.create(ctxOf(req), req.body)); } catch (e) { next(e); } });
  return r;
}
