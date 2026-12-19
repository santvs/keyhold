import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { and, eq } from 'drizzle-orm';
import { memberships, withOrg, type Database } from '@keyhold/db';
import type { Role } from '@keyhold/contracts';
import { HttpError } from './errors.js';

/** Who is asking, for every request. Services take this instead of reading the request. */
export interface RequestContext { userId: string; orgId: string; role: Role }

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { ctx?: RequestContext } }
}

interface TokenClaims { sub: string; org: string }

export function signToken(secret: string, userId: string, orgId: string): string {
  return jwt.sign({ sub: userId, org: orgId } satisfies TokenClaims, secret, { expiresIn: '12h' });
}

/**
 * Verifies the token, then confirms the membership still exists and reads the role from the
 * database, so a removed member or changed role takes effect on the next request.
 */
export function requireAuth(db: Database, secret: string): RequestHandler {
  return async (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return next(new HttpError(401, 'Sign in to continue'));
    let claims: TokenClaims;
    try { claims = jwt.verify(header.slice(7), secret) as TokenClaims; }
    catch { return next(new HttpError(401, 'Your session has ended. Sign in again.')); }
    try {
      const [member] = await withOrg(db, { orgId: claims.org, userId: claims.sub }, (tx) =>
        tx.select({ role: memberships.role }).from(memberships)
          .where(and(eq(memberships.userId, claims.sub), eq(memberships.orgId, claims.org))));
      if (!member) return next(new HttpError(403, 'You are not a member of this organization'));
      req.ctx = { userId: claims.sub, orgId: claims.org, role: member.role };
      next();
    } catch (e) { next(e); }
  };
}

export function ctxOf(req: { ctx?: RequestContext }): RequestContext {
  if (!req.ctx) throw new HttpError(401, 'Sign in to continue');
  return req.ctx;
}
