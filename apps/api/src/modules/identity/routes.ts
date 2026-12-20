import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { devTokenInput, type MeDto } from '@keyhold/contracts';
import { memberships, organizations, users, withUser, type Database } from '@keyhold/db';
import { ctxOf, requireAuth, signToken } from '../../context.js';
import { HttpError } from '../../errors.js';

export function identityRoutes(db: Database, secret: string, opts: { devLogin: boolean }) {
  const r = Router();

  async function membershipsOf(userId: string) {
    return withUser(db, userId, (tx) =>
      tx.select({ orgId: memberships.orgId, orgName: organizations.name, role: memberships.role })
        .from(memberships).innerJoin(organizations, eq(organizations.id, memberships.orgId))
        .where(eq(memberships.userId, userId)));
  }

  // Development sign in until the auth provider arrives in Phase 3. Disabled in production.
  if (opts.devLogin) {
    r.post('/auth/dev-token', async (req, res, next) => {
      try {
        const { email, orgId } = devTokenInput.parse(req.body);
        const [user] = await db.system.select().from(users).where(eq(users.email, email.toLowerCase()));
        if (!user) throw new HttpError(404, 'No account with that email');
        const list = await membershipsOf(user.id);
        const chosen = orgId ? list.find((m) => m.orgId === orgId) : list[0];
        if (!chosen) throw new HttpError(403, 'That account has no access to this organization');
        res.json({ token: signToken(secret, user.id, chosen.orgId), role: chosen.role, orgId: chosen.orgId });
      } catch (e) { next(e); }
    });
  }

  r.get('/me', requireAuth(db, secret), async (req, res, next) => {
    try {
      const { userId } = ctxOf(req);
      const [user] = await db.system.select({ id: users.id, email: users.email, firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.id, userId));
      const body: MeDto = { user: user!, memberships: await membershipsOf(userId) };
      res.json(body);
    } catch (e) { next(e); }
  });

  return r;
}
