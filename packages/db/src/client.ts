import postgres from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import * as schema from './schema.js';

export type Db = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export interface Database {
  /** System access: migrations, seeding, sign up. Bypasses the data walls, so never use it for a request. */
  system: Db;
  client: postgres.Sql;
  close: () => Promise<void>;
}

export function createDatabase(url: string, options: { max?: number } = {}): Database {
  const client = postgres(url, { max: options.max ?? 10, onnotice: () => {} });
  return { system: drizzle(client, { schema }), client, close: () => client.end({ timeout: 5 }) };
}

export interface OrgContext {
  orgId: string;
  userId?: string;
}

/**
 * Runs work for one organization. Everything inside is filtered by row level security:
 * the transaction switches to the limited keyhold_app role and records the organization,
 * and both reset when the transaction ends, so a pooled connection never carries them over.
 */
export function withOrg<T>(db: Database, ctx: OrgContext, work: (tx: Tx) => Promise<T>): Promise<T> {
  if (!ctx.orgId) throw new Error('withOrg needs an organization id');
  return scoped(db, ctx.orgId, ctx.userId ?? '', work);
}

/** Before an organization is chosen (signing in): sees only this person's own memberships and organizations. */
export function withUser<T>(db: Database, userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  if (!userId) throw new Error('withUser needs a user id');
  return scoped(db, '', userId, work);
}

function scoped<T>(db: Database, orgId: string, userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  return db.system.transaction(async (tx) => {
    await tx.execute(sql`set local role keyhold_app`);
    await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.user_id', ${userId}, true)`);
    return work(tx);
  });
}
