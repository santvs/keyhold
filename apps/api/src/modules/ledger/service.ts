import { and, asc, eq, inArray } from 'drizzle-orm';
import { journalEntries, journalLines, properties, nextDisplayId, withOrg, type Database, type LedgerKind, type Tx } from '@keyhold/db';
import type { RequestContext } from '../../context.js';
import { forbidden, HttpError } from '../../errors.js';
import { can } from './policy.js';
import { linesFor, ownerEffect, swap, type Line } from './templates.js';

export interface PostInput {
  kind: LedgerKind;
  amountCents: number;
  propertyId: string;
  tenantId?: string;
  entryDate: string;
  period: { year: number; month: number };
  memo?: string;
  referenceNo?: string;
  /** A payment provider's id (for example a Stripe payment intent), so a repeated webhook posts once. */
  idempotencyKey?: string;
}

type Entry = typeof journalEntries.$inferSelect;

async function insertEntry(tx: Tx, ctx: RequestContext, values: Omit<typeof journalEntries.$inferInsert, 'orgId' | 'displayId' | 'createdBy'>, lines: Line[]): Promise<Entry | undefined> {
  const displayId = await nextDisplayId(tx, ctx.orgId, 'TXN');
  const [entry] = await tx.insert(journalEntries).values({ ...values, orgId: ctx.orgId, displayId, createdBy: ctx.userId })
    .onConflictDoNothing({ target: [journalEntries.orgId, journalEntries.idempotencyKey] }).returning();
  if (!entry) return undefined;
  await tx.insert(journalLines).values(lines.map((l) => ({ ...l, orgId: ctx.orgId, entryId: entry.id })));
  return entry;
}

export function ledgerService(db: Database) {
  return {
    async post(ctx: RequestContext, input: PostInput): Promise<Entry> {
      if (!can.post(ctx)) throw forbidden('Only managers can post to the ledger');
      const lines = linesFor(input.kind, input.amountCents);
      return withOrg(db, ctx, async (tx) => {
        const [property] = await tx.select({ id: properties.id }).from(properties).where(eq(properties.id, input.propertyId));
        if (!property) throw new HttpError(404, 'Property not found');
        const entry = await insertEntry(tx, ctx, {
          kind: input.kind, entryDate: input.entryDate, periodYear: input.period.year, periodMonth: input.period.month,
          propertyId: input.propertyId, tenantId: input.tenantId, memo: input.memo, referenceNo: input.referenceNo, idempotencyKey: input.idempotencyKey,
        }, lines);
        if (entry) return entry;
        const [existing] = await tx.select().from(journalEntries).where(eq(journalEntries.idempotencyKey, input.idempotencyKey!));
        return existing!;
      });
    },

    async void(ctx: RequestContext, entryId: string, reason: string): Promise<Entry> {
      if (!can.post(ctx)) throw forbidden('Only managers can void ledger entries');
      return withOrg(db, ctx, async (tx) => {
        const [entry] = await tx.select().from(journalEntries).where(eq(journalEntries.id, entryId)).for('update');
        if (!entry) throw new HttpError(404, 'Entry not found');
        if (entry.status === 'void') throw new HttpError(409, 'This entry is already void');
        const lines = await tx.select().from(journalLines).where(eq(journalLines.entryId, entryId));
        await tx.update(journalEntries).set({ status: 'void', voidReason: reason, voidedBy: ctx.userId, voidedAt: new Date() }).where(eq(journalEntries.id, entryId));
        const reversal = await insertEntry(tx, ctx, {
          kind: entry.kind, entryDate: new Date().toISOString().slice(0, 10), periodYear: entry.periodYear, periodMonth: entry.periodMonth,
          propertyId: entry.propertyId, tenantId: entry.tenantId, memo: `Reverses ${entry.displayId}: ${reason}`, reversesEntryId: entry.id,
        }, swap(lines.map((l) => ({ account: l.account as Line['account'], debitCents: l.debitCents, creditCents: l.creditCents }))));
        return reversal!;
      });
    },

    async list(ctx: RequestContext, propertyId: string): Promise<Entry[]> {
      if (!can.read(ctx)) throw forbidden();
      return withOrg(db, ctx, (tx) => tx.select().from(journalEntries).where(eq(journalEntries.propertyId, propertyId)).orderBy(asc(journalEntries.displayId)));
    },

    /** What the owner of a property is owed from its ledger: income minus expenses minus payouts. */
    async ownerBalance(ctx: RequestContext, propertyId: string): Promise<number> {
      if (!can.read(ctx)) throw forbidden();
      return withOrg(db, ctx, async (tx) => {
        const ids = (await tx.select({ id: journalEntries.id }).from(journalEntries).where(eq(journalEntries.propertyId, propertyId))).map((r) => r.id);
        if (!ids.length) return 0;
        return ownerEffect(await tx.select().from(journalLines).where(and(inArray(journalLines.entryId, ids))));
      });
    },
  };
}
