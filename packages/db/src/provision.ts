import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import type { Database } from './client.js';
import { memberships, organizations, users, type MemberRole } from './schema.js';

/**
 * System paths that create people and organizations (sign up, invites, seeding).
 * They run under the same policies, with the ids set first, so they work on hosts where the
 * database owner is not a superuser and still cannot touch another organization's rows.
 */
export async function createOrganization(db: Database, name: string, timezone = 'America/Los_Angeles'): Promise<string> {
  const id = randomUUID();
  await db.system.transaction(async (tx) => {
    await tx.execute(sql`set local role keyhold_app`);
    await tx.execute(sql`select set_config('app.org_id', ${id}, true)`);
    await tx.insert(organizations).values({ id, name, timezone });
  });
  return id;
}

export async function createUser(db: Database, input: { email: string; firstName: string; lastName: string; phone?: string }): Promise<string> {
  const id = randomUUID();
  await db.system.transaction(async (tx) => {
    await tx.execute(sql`set local role keyhold_app`);
    await tx.execute(sql`select set_config('app.user_id', ${id}, true)`);
    await tx.insert(users).values({ id, ...input, email: input.email.toLowerCase() });
  });
  return id;
}

export async function addMember(db: Database, orgId: string, userId: string, role: MemberRole): Promise<void> {
  await db.system.transaction(async (tx) => {
    await tx.execute(sql`set local role keyhold_app`);
    await tx.execute(sql`select set_config('app.org_id', ${orgId}, true)`);
    await tx.insert(memberships).values({ orgId, userId, role });
  });
}
