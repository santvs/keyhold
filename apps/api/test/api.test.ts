import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { addMember, createOrganization, createUser, owners, properties, propertyOwners, tenants, nextDisplayId, withOrg, type Database } from '@keyhold/db';
import { freshDatabase } from '@keyhold/db/testing';
import { createApp } from '../src/app.js';
import { signToken } from '../src/context.js';

const secret = 'test-secret';
let db: Database;
let app: ReturnType<typeof createApp>;
let harvin: string, lakeview: string;
const users: Record<string, string> = {};

const token = async (email: string, orgId?: string) =>
  (await request(app).post('/api/auth/dev-token').send({ email, orgId }).expect(200)).body.token as string;

beforeAll(async () => {
  db = await freshDatabase();
  app = createApp({ db, jwtSecret: secret, devLogin: true });
  harvin = await createOrganization(db, 'Harvin Properties');
  lakeview = await createOrganization(db, 'Lakeview Holdings');
  for (const [k, email] of Object.entries({ alex: 'alex@harvin.test', mark: 'mark@owner.test', priya: 'priya@tenant.test', lee: 'lee@lakeview.test' })) {
    users[k] = await createUser(db, { email, firstName: k, lastName: 'Test' });
  }
  await addMember(db, harvin, users.alex!, 'manager');
  await addMember(db, harvin, users.mark!, 'owner');
  await addMember(db, harvin, users.priya!, 'tenant');
  await addMember(db, lakeview, users.lee!, 'manager');
  await withOrg(db, { orgId: harvin }, async (tx) => {
    const [owner] = await tx.insert(owners).values({ orgId: harvin, displayId: await nextDisplayId(tx, harvin, 'OWN'), firstName: 'Mark', lastName: 'E', userId: users.mark }).returning();
    for (const street of ['2214 Cedar Hollow Ln', '18 Lakeview Ct', '902 Pine Crest Dr']) {
      const [p] = await tx.insert(properties).values({ orgId: harvin, displayId: await nextDisplayId(tx, harvin, 'PROP'), street, city: 'Maple Valley', state: 'WA', zipcode: '98038' }).returning();
      if (street !== '902 Pine Crest Dr') await tx.insert(propertyOwners).values({ orgId: harvin, propertyId: p!.id, ownerId: owner!.id });
      if (street.startsWith('2214')) await tx.insert(tenants).values({ orgId: harvin, displayId: await nextDisplayId(tx, harvin, 'TEN'), firstName: 'Priya', lastName: 'R', email: 'priya@tenant.test', propertyId: p!.id, userId: users.priya });
    }
  });
  await withOrg(db, { orgId: lakeview }, async (tx) => {
    await tx.insert(properties).values({ orgId: lakeview, displayId: await nextDisplayId(tx, lakeview, 'PROP'), street: '77 Ridge Rd', city: 'Kent', state: 'WA', zipcode: '98030' });
  });
});
afterAll(async () => db.close());

describe('signing in', () => {
  it('rejects requests without a token', async () => {
    await request(app).get('/api/properties').expect(401);
  });
  it('rejects a token for an organization the person does not belong to', async () => {
    const forged = signToken(secret, users.alex!, lakeview);
    await request(app).get('/api/properties').set('Authorization', `Bearer ${forged}`).expect(403);
  });
  it('returns the person and their organizations', async () => {
    const res = await request(app).get('/api/me').set('Authorization', `Bearer ${await token('alex@harvin.test')}`).expect(200);
    expect(res.body.memberships).toEqual([{ orgId: harvin, orgName: 'Harvin Properties', role: 'manager' }]);
  });
});

describe('properties by role', () => {
  const streets = async (email: string) =>
    (await request(app).get('/api/properties').set('Authorization', `Bearer ${await token(email)}`).expect(200)).body.map((p: { street: string }) => p.street);

  it('shows a manager every property in their organization and nothing from others', async () => {
    expect(await streets('alex@harvin.test')).toEqual(['2214 Cedar Hollow Ln', '18 Lakeview Ct', '902 Pine Crest Dr']);
    expect(await streets('lee@lakeview.test')).toEqual(['77 Ridge Rd']);
  });
  it('shows an owner only the homes they own', async () => {
    expect(await streets('mark@owner.test')).toEqual(['2214 Cedar Hollow Ln', '18 Lakeview Ct']);
  });
  it('shows a tenant only the home they rent', async () => {
    expect(await streets('priya@tenant.test')).toEqual(['2214 Cedar Hollow Ln']);
  });
});

describe('adding a property', () => {
  it('lets a manager add one with the next display number and rent in cents', async () => {
    const res = await request(app).post('/api/properties').set('Authorization', `Bearer ${await token('alex@harvin.test')}`)
      .send({ street: '4410 SE 24th St', city: 'Sammamish', state: 'wa', zipcode: '98075', rent: 4600 }).expect(201);
    expect(res.body).toMatchObject({ displayId: `PROP-${new Date().getFullYear()}-0004`, state: 'WA', rentCents: 460000 });
  });
  it('refuses owners and tenants', async () => {
    await request(app).post('/api/properties').set('Authorization', `Bearer ${await token('mark@owner.test')}`)
      .send({ street: 'x', city: 'x', state: 'WA', zipcode: '98000' }).expect(403);
  });
  it('explains what is wrong with bad input', async () => {
    const res = await request(app).post('/api/properties').set('Authorization', `Bearer ${await token('alex@harvin.test')}`)
      .send({ street: '', city: 'Kent', state: 'Washington', zipcode: 'abc' }).expect(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['state', 'street', 'zipcode']);
  });
});
