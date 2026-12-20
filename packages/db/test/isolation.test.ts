import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { freshDatabase } from './helpers.js';
import { addMember, createOrganization, createUser, nextDisplayId, properties, memberships, organizations, withOrg, withUser, type Database } from '../src/index.js';

let db: Database;
let orgA: string, orgB: string, userA: string, propB: string;

async function addProperty(orgId: string, street: string) {
  return withOrg(db, { orgId }, async (tx) => {
    const displayId = await nextDisplayId(tx, orgId, 'PROP');
    const [row] = await tx.insert(properties).values({ orgId, displayId, street, city: 'Maple Valley', state: 'WA', zipcode: '98038' }).returning();
    return row!;
  });
}

beforeAll(async () => {
  db = await freshDatabase();
  orgA = await createOrganization(db, 'Evergreen Rentals');
  orgB = await createOrganization(db, 'Lakeview Holdings');
  userA = await createUser(db, { email: 'alex@evergreen.test', firstName: 'Alex', lastName: 'Moreno' });
  await addMember(db, orgA, userA, 'manager');
  await addProperty(orgA, '2214 Cedar Hollow Ln');
  propB = (await addProperty(orgB, '18 Lakeview Ct')).id;
});
afterAll(async () => db.close());

describe('customer data walls', () => {
  it('shows an organization only its own properties', async () => {
    const rows = await withOrg(db, { orgId: orgA }, (tx) => tx.select().from(properties));
    expect(rows.map((r) => r.street)).toEqual(['2214 Cedar Hollow Ln']);
  });

  it('cannot change another organization\'s property', async () => {
    const changed = await withOrg(db, { orgId: orgA }, (tx) =>
      tx.update(properties).set({ street: 'hijacked' }).where(eq(properties.id, propB)).returning());
    expect(changed).toHaveLength(0);
    const [still] = await withOrg(db, { orgId: orgB }, (tx) => tx.select().from(properties));
    expect(still!.street).toBe('18 Lakeview Ct');
  });

  it('cannot write a row into another organization', async () => {
    const error = await withOrg(db, { orgId: orgA }, (tx) =>
      tx.insert(properties).values({ orgId: orgB, displayId: 'PROP-X', street: 'x', city: 'x', state: 'WA', zipcode: '1' })).catch((e: Error) => e);
    expect(String((error as Error & { cause?: Error }).cause?.message)).toMatch(/row-level security/);
  });

  it('fails closed when no organization is set', async () => {
    const rows = await withUser(db, userA, (tx) => tx.select().from(properties));
    expect(rows).toHaveLength(0);
  });

  it('lets a person list their own memberships and organizations before choosing one', async () => {
    const result = await withUser(db, userA, async (tx) => ({
      members: await tx.select().from(memberships),
      orgs: await tx.select().from(organizations),
    }));
    expect(result.members.map((m) => m.orgId)).toEqual([orgA]);
    expect(result.orgs.map((o) => o.name)).toEqual(['Evergreen Rentals']);
  });

  it('resets the organization when the transaction ends', async () => {
    await withOrg(db, { orgId: orgA }, async () => undefined);
    const [row] = await db.system.execute<{ org: string | null }>(sql`select nullif(current_setting('app.org_id', true), '') as org`);
    expect(row!.org).toBeNull();
  });
});
