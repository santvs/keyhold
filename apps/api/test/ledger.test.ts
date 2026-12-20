import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { addMember, createOrganization, createUser, properties, nextDisplayId, withOrg, type Database } from '@keyhold/db';
import { freshDatabase } from '@keyhold/db/testing';
import { ledgerService } from '../src/modules/ledger/service.js';
import type { RequestContext } from '../src/context.js';

let db: Database;
let svc: ReturnType<typeof ledgerService>;
let manager: RequestContext, owner: RequestContext, otherManager: RequestContext;
let propertyId: string;
const period = { year: 2026, month: 12 };

beforeAll(async () => {
  db = await freshDatabase();
  svc = ledgerService(db);
  const evergreen = await createOrganization(db, 'Evergreen Rentals');
  const lakeview = await createOrganization(db, 'Lakeview Holdings');
  const [alex, mark, lee] = await Promise.all([
    createUser(db, { email: 'alex@evergreen.test', firstName: 'Alex', lastName: 'M' }),
    createUser(db, { email: 'mark@owner.test', firstName: 'Mark', lastName: 'E' }),
    createUser(db, { email: 'lee@lakeview.test', firstName: 'Lee', lastName: 'P' }),
  ]);
  await addMember(db, evergreen, alex, 'manager');
  await addMember(db, evergreen, mark, 'owner');
  await addMember(db, lakeview, lee, 'manager');
  manager = { orgId: evergreen, userId: alex, role: 'manager' };
  owner = { orgId: evergreen, userId: mark, role: 'owner' };
  otherManager = { orgId: lakeview, userId: lee, role: 'manager' };
  propertyId = await withOrg(db, manager, async (tx) => {
    const [p] = await tx.insert(properties).values({ orgId: evergreen, displayId: await nextDisplayId(tx, evergreen, 'PROP'), street: '2214 Cedar Hollow Ln', city: 'Maple Valley', state: 'WA', zipcode: '98038' }).returning();
    return p!.id;
  });
});
afterAll(async () => db.close());

describe('ledger', () => {
  it('posts rent with a transaction number and updates the owner balance', async () => {
    const entry = await svc.post(manager, { kind: 'rent_collected', amountCents: 345000, propertyId, entryDate: '2026-12-01', period });
    expect(entry.displayId).toMatch(/^TXN-\d{4}-\d{4}$/);
    expect(await svc.ownerBalance(manager, propertyId)).toBe(345000);
  });

  it('nets expenses and payouts the way legacy statements did', async () => {
    await svc.post(manager, { kind: 'management_fee', amountCents: 27600, propertyId, entryDate: '2026-12-05', period });
    await svc.post(manager, { kind: 'owner_disbursement', amountCents: 300000, propertyId, entryDate: '2026-12-06', period });
    expect(await svc.ownerBalance(manager, propertyId)).toBe(345000 - 27600 - 300000);
  });

  it('refuses an unbalanced entry at the database, even written directly', async () => {
    const error = await withOrg(db, manager, async (tx) => {
      const [e] = await tx.execute<{ id: string }>(sql`insert into journal_entries (org_id, display_id, kind, entry_date, period_year, period_month, property_id, created_by)
        values (${manager.orgId}, 'TXN-BAD', 'other_income', '2026-12-01', 2026, 12, ${propertyId}, ${manager.userId}) returning id`);
      await tx.execute(sql`insert into journal_lines (org_id, entry_id, account, debit_cents, credit_cents) values (${manager.orgId}, ${e!.id}, 'cash', 100, 0)`);
    }).catch((e: Error & { cause?: Error }) => e.cause?.message ?? e.message);
    expect(error).toMatch(/does not balance/);
  });

  it('posts a payment once even if it is sent twice', async () => {
    const input = { kind: 'late_fee' as const, amountCents: 7500, propertyId, entryDate: '2026-12-07', period, idempotencyKey: 'stripe:pi_123' };
    const [a, b] = await Promise.all([svc.post(manager, input), svc.post(manager, input)]);
    expect(a.id).toBe(b.id);
    expect((await svc.list(manager, propertyId)).filter((e) => e.kind === 'late_fee')).toHaveLength(1);
  });

  it('voids by adding a reversing entry, never by deleting', async () => {
    const before = await svc.ownerBalance(manager, propertyId);
    const entry = await svc.post(manager, { kind: 'repair_cost', amountCents: 14200, propertyId, entryDate: '2026-12-09', period });
    const reversal = await svc.void(manager, entry.id, 'Billed to the wrong home');
    expect(reversal.reversesEntryId).toBe(entry.id);
    expect((await svc.list(manager, propertyId)).find((e) => e.id === entry.id)!.status).toBe('void');
    expect(await svc.ownerBalance(manager, propertyId)).toBe(before);
    await expect(svc.void(manager, entry.id, 'again')).rejects.toThrow(/already void/);
  });

  it('lets only managers post or void', async () => {
    await expect(svc.post(owner, { kind: 'other_income', amountCents: 100, propertyId, entryDate: '2026-12-10', period })).rejects.toThrow(/managers/);
  });

  it('keeps each organization\'s ledger private', async () => {
    expect(await svc.list(otherManager, propertyId)).toEqual([]);
    await expect(svc.post(otherManager, { kind: 'other_income', amountCents: 100, propertyId, entryDate: '2026-12-10', period })).rejects.toThrow();
  });
});
