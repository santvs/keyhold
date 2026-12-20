// Typed table definitions for Drizzle queries. The SQL in ../migrations is the source of truth
// for the database; keep these in step with it (test/schema.test.ts checks the columns match).
import { pgTable, pgEnum, uuid, text, integer, numeric, jsonb, timestamp, primaryKey, date } from 'drizzle-orm/pg-core';

export const memberRole = pgEnum('member_role', ['admin', 'manager', 'staff', 'owner', 'tenant', 'vendor']);
export const propertyType = pgEnum('property_type', ['house', 'apartment', 'condo', 'townhouse', 'other']);
export const propertyStatus = pgEnum('property_status', ['available', 'occupied', 'maintenance']);
export const tenantStatus = pgEnum('tenant_status', ['pending', 'active', 'inactive', 'evicted']);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull().default('America/Los_Angeles'),
  createdAt: createdAt(),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  phone: text('phone'),
  createdAt: createdAt(),
});

export const memberships = pgTable('memberships', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  role: memberRole('role').notNull(),
  createdAt: createdAt(),
});

export const idCounters = pgTable('id_counters', {
  orgId: uuid('org_id').notNull(),
  key: text('key').notNull(),
  seq: integer('seq').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.orgId, t.key] })]);

export const owners = pgTable('owners', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull(),
  displayId: text('display_id').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email'),
  phone: text('phone'),
  companyName: text('company_name'),
  userId: uuid('user_id'),
  createdAt: createdAt(),
});

export const properties = pgTable('properties', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull(),
  displayId: text('display_id').notNull(),
  street: text('street').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  zipcode: text('zipcode').notNull(),
  type: propertyType('type').notNull().default('house'),
  bedrooms: integer('bedrooms').notNull().default(1),
  bathrooms: numeric('bathrooms', { precision: 3, scale: 1 }).notNull().default('1'),
  sqft: integer('sqft'),
  rentCents: integer('rent_cents'),
  status: propertyStatus('status').notNull().default('available'),
  details: jsonb('details').notNull().default({}),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const propertyOwners = pgTable('property_owners', {
  orgId: uuid('org_id').notNull(),
  propertyId: uuid('property_id').notNull(),
  ownerId: uuid('owner_id').notNull(),
  shareBps: integer('share_bps').notNull().default(10000),
}, (t) => [primaryKey({ columns: [t.propertyId, t.ownerId] })]);

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull(),
  displayId: text('display_id').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  propertyId: uuid('property_id'),
  status: tenantStatus('status').notNull().default('pending'),
  userId: uuid('user_id'),
  createdAt: createdAt(),
});

export const dashboardLayouts = pgTable('dashboard_layouts', {
  orgId: uuid('org_id').notNull(),
  userId: uuid('user_id').notNull(),
  role: memberRole('role').notNull(),
  tiles: jsonb('tiles').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.orgId, t.userId, t.role] })]);

export type MemberRole = (typeof memberRole.enumValues)[number];

export const ledgerKind = pgEnum('ledger_kind', [
  'rent_collected', 'late_fee', 'pet_fee', 'security_deposit', 'other_income', 'fee_payment_received',
  'management_fee', 'leasing_fee', 'maintenance_bill', 'repair_cost', 'insurance', 'utilities', 'other_expense',
  'owner_draw', 'owner_disbursement', 'owner_refund',
]);
export const entryStatus = pgEnum('entry_status', ['posted', 'void']);

export const journalEntries = pgTable('journal_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull(),
  displayId: text('display_id').notNull(),
  kind: ledgerKind('kind').notNull(),
  entryDate: date('entry_date').notNull(),
  periodYear: integer('period_year').notNull(),
  periodMonth: integer('period_month').notNull(),
  propertyId: uuid('property_id').notNull(),
  tenantId: uuid('tenant_id'),
  memo: text('memo'),
  referenceNo: text('reference_no'),
  status: entryStatus('status').notNull().default('posted'),
  reversesEntryId: uuid('reverses_entry_id'),
  voidReason: text('void_reason'),
  voidedBy: uuid('voided_by'),
  voidedAt: timestamp('voided_at', { withTimezone: true }),
  idempotencyKey: text('idempotency_key'),
  createdBy: uuid('created_by').notNull(),
  createdAt: createdAt(),
});

export const journalLines = pgTable('journal_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull(),
  entryId: uuid('entry_id').notNull(),
  account: text('account').notNull(),
  debitCents: integer('debit_cents').notNull().default(0),
  creditCents: integer('credit_cents').notNull().default(0),
});

export type LedgerKind = (typeof ledgerKind.enumValues)[number];
