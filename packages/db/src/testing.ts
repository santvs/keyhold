import { loadRootEnv } from './env.js';
import { createDatabase, type Database } from './client.js';
import { migrate } from './migrate.js';

/** A clean, fully migrated test database (TEST_DATABASE_URL). Tests only. */
export async function freshDatabase(): Promise<Database> {
  loadRootEnv();
  const url = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5432/keyhold_test';
  const db = createDatabase(url, { max: 10 });
  await db.client.unsafe('drop schema if exists public cascade; create schema public; grant all on schema public to public;');
  await migrate(db.client);
  return db;
}
