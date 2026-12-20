import { eq, inArray, asc } from 'drizzle-orm';
import { owners, properties, propertyOwners, tenants, nextDisplayId, withOrg, type Database } from '@keyhold/db';
import { createPropertyInput, type PropertyDto } from '@keyhold/contracts';
import type { RequestContext } from '../../context.js';
import { forbidden } from '../../errors.js';
import { can } from './policy.js';

type Row = typeof properties.$inferSelect;
const toDto = (p: Row): PropertyDto => ({
  id: p.id, displayId: p.displayId, street: p.street, city: p.city, state: p.state, zipcode: p.zipcode,
  type: p.type, bedrooms: p.bedrooms, bathrooms: Number(p.bathrooms), rentCents: p.rentCents, status: p.status,
});

export function portfolioService(db: Database) {
  return {
    async list(ctx: RequestContext): Promise<PropertyDto[]> {
      return withOrg(db, ctx, async (tx) => {
        if (can.seesAllProperties(ctx)) {
          return (await tx.select().from(properties).orderBy(asc(properties.displayId))).map(toDto);
        }
        let ids: string[] = [];
        if (ctx.role === 'owner') {
          ids = (await tx.select({ id: propertyOwners.propertyId }).from(propertyOwners)
            .innerJoin(owners, eq(owners.id, propertyOwners.ownerId)).where(eq(owners.userId, ctx.userId))).map((r) => r.id);
        } else if (ctx.role === 'tenant') {
          ids = (await tx.select({ id: tenants.propertyId }).from(tenants).where(eq(tenants.userId, ctx.userId)))
            .map((r) => r.id).filter((id): id is string => !!id);
        }
        if (!ids.length) return [];
        return (await tx.select().from(properties).where(inArray(properties.id, ids)).orderBy(asc(properties.displayId))).map(toDto);
      });
    },

    async create(ctx: RequestContext, input: unknown): Promise<PropertyDto> {
      if (!can.createProperty(ctx)) throw forbidden('Only managers can add properties');
      const data = createPropertyInput.parse(input);
      return withOrg(db, ctx, async (tx) => {
        const displayId = await nextDisplayId(tx, ctx.orgId, 'PROP');
        const [row] = await tx.insert(properties).values({
          orgId: ctx.orgId, displayId, street: data.street, city: data.city, state: data.state, zipcode: data.zipcode,
          type: data.type, bedrooms: data.bedrooms, bathrooms: String(data.bathrooms), sqft: data.sqft,
          rentCents: data.rent === undefined ? null : Math.round(data.rent * 100),
        }).returning();
        return toDto(row!);
      });
    },
  };
}
