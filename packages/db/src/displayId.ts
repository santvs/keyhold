import { sql } from 'drizzle-orm';
import type { Tx } from './client.js';

export type DisplayPrefix = 'OWN' | 'PROP' | 'TEN' | 'TXN';

/**
 * Next human readable number for an organization, such as PROP-2026-0001.
 * Ported from harvinproperties-app models/Counter.js, now per organization and done in one
 * atomic upsert, so two requests at once can never receive the same number.
 */
export async function nextDisplayId(tx: Tx, orgId: string, prefix: DisplayPrefix, year = new Date().getFullYear()): Promise<string> {
  const key = `${prefix}-${year}`;
  const rows = await tx.execute<{ seq: number }>(sql`
    insert into id_counters (org_id, key, seq) values (${orgId}, ${key}, 1)
    on conflict (org_id, key) do update set seq = id_counters.seq + 1
    returning seq`);
  const seq = Number(rows[0]?.seq);
  return `${key}-${String(seq).padStart(4, '0')}`;
}
