import type { RequestContext } from '../../context.js';

export const can = {
  post: (ctx: RequestContext) => ctx.role === 'admin' || ctx.role === 'manager',
  read: (ctx: RequestContext) => ['admin', 'manager', 'staff', 'owner'].includes(ctx.role),
};
