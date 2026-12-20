import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshDatabase } from './helpers.js';
import { createOrganization, nextDisplayId, withOrg, type Database } from '../src/index.js';

let db: Database;
let orgA: string, orgB: string;
beforeAll(async () => {
  db = await freshDatabase();
  orgA = await createOrganization(db, 'A');
  orgB = await createOrganization(db, 'B');
});
afterAll(async () => db.close());

describe('display numbers', () => {
  it('counts up per organization, prefix and year', async () => {
    const next = (org: string, prefix: 'PROP' | 'TEN') => withOrg(db, { orgId: org }, (tx) => nextDisplayId(tx, org, prefix, 2026));
    expect(await next(orgA, 'PROP')).toBe('PROP-2026-0001');
    expect(await next(orgA, 'PROP')).toBe('PROP-2026-0002');
    expect(await next(orgA, 'TEN')).toBe('TEN-2026-0001');
    expect(await next(orgB, 'PROP')).toBe('PROP-2026-0001');
  });

  it('never hands out the same number to requests at the same time', async () => {
    const ids = await Promise.all(Array.from({ length: 25 }, () =>
      withOrg(db, { orgId: orgA }, (tx) => nextDisplayId(tx, orgA, 'OWN', 2026))));
    expect(new Set(ids).size).toBe(25);
  });
});
