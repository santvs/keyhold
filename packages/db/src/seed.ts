import { loadRootEnv } from './env.js';
loadRootEnv();
// Sample data for local development: Evergreen Rentals plus a second organization,
// so the data walls are visible while you work.
import { createDatabase } from './client.js';
import { migrate } from './migrate.js';
import { addMember, createOrganization, createUser } from './provision.js';
import { withOrg } from './client.js';
import { nextDisplayId } from './displayId.js';
import { owners, properties, propertyOwners, tenants } from './schema.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL');
const db = createDatabase(url, { max: 2 });
await migrate(db.client);

const evergreen = await createOrganization(db, 'Evergreen Rentals');
const lakeview = await createOrganization(db, 'Lakeview Holdings');
const alex = await createUser(db, { email: 'alex@evergreen.test', firstName: 'Alex', lastName: 'Moreno' });
const mark = await createUser(db, { email: 'mark@owner.test', firstName: 'Mark', lastName: 'Ellison' });
const priya = await createUser(db, { email: 'priya@tenant.test', firstName: 'Priya', lastName: 'Raman' });
const lee = await createUser(db, { email: 'lee@lakeview.test', firstName: 'Lee', lastName: 'Park' });
await addMember(db, evergreen, alex, 'manager');
await addMember(db, evergreen, mark, 'owner');
await addMember(db, evergreen, priya, 'tenant');
await addMember(db, lakeview, lee, 'manager');

const homes = [
  { street: '2214 Cedar Hollow Ln', city: 'Maple Valley', zipcode: '98038', rentCents: 345000, status: 'occupied' as const, markOwns: true },
  { street: '18 Lakeview Ct', city: 'Covington', zipcode: '98042', rentCents: 287500, status: 'occupied' as const, markOwns: true },
  { street: '4410 SE 24th St', city: 'Sammamish', zipcode: '98075', rentCents: 460000, status: 'occupied' as const, markOwns: true },
  { street: '902 Pine Crest Dr', city: 'Issaquah', zipcode: '98027', rentCents: 399000, status: 'available' as const, markOwns: false },
];

await withOrg(db, { orgId: evergreen }, async (tx) => {
  const [owner] = await tx.insert(owners).values({ orgId: evergreen, displayId: await nextDisplayId(tx, evergreen, 'OWN'), firstName: 'Mark', lastName: 'Ellison', email: 'mark@owner.test', userId: mark }).returning();
  for (const h of homes) {
    const [p] = await tx.insert(properties).values({ orgId: evergreen, displayId: await nextDisplayId(tx, evergreen, 'PROP'), street: h.street, city: h.city, state: 'WA', zipcode: h.zipcode, rentCents: h.rentCents, status: h.status, bedrooms: 4, bathrooms: '2.5' }).returning();
    if (h.markOwns) await tx.insert(propertyOwners).values({ orgId: evergreen, propertyId: p!.id, ownerId: owner!.id });
    if (h.street.startsWith('2214')) await tx.insert(tenants).values({ orgId: evergreen, displayId: await nextDisplayId(tx, evergreen, 'TEN'), firstName: 'Priya', lastName: 'Raman', email: 'priya@tenant.test', propertyId: p!.id, status: 'active', userId: priya });
  }
});
await withOrg(db, { orgId: lakeview }, async (tx) => {
  await tx.insert(properties).values({ orgId: lakeview, displayId: await nextDisplayId(tx, lakeview, 'PROP'), street: '77 Ridge Rd', city: 'Kent', state: 'WA', zipcode: '98030', rentCents: 200000 });
});
console.log('Seeded. Sign in locally as alex@evergreen.test (manager), mark@owner.test (owner), priya@tenant.test (tenant) or lee@lakeview.test.');
await db.close();
