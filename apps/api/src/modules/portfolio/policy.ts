import type { Role } from '@keyhold/contracts';
import type { RequestContext } from '../../context.js';

/** Who may do what with properties. One place, so every route asks the same question. */
const staffRoles: Role[] = ['admin', 'manager', 'staff'];

export const can = {
  createProperty: (ctx: RequestContext) => ctx.role === 'admin' || ctx.role === 'manager',
  /** Staff see every property in their organization; owners and tenants see only their own. */
  seesAllProperties: (ctx: RequestContext) => staffRoles.includes(ctx.role),
};
