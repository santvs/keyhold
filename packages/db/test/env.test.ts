import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadRootEnv } from '../src/env.js';

const dir = mkdtempSync(join(tmpdir(), 'env-'));
afterEach(() => { delete process.env.KH_ENV_A; delete process.env.KH_ENV_B; });

describe('loadRootEnv', () => {
  it('reads variables from the .env file', () => {
    const f = join(dir, 'a.env'); writeFileSync(f, 'KH_ENV_A=from-file\n');
    loadRootEnv(f);
    expect(process.env.KH_ENV_A).toBe('from-file');
  });
  it('keeps variables already set in the environment', () => {
    const f = join(dir, 'b.env'); writeFileSync(f, 'KH_ENV_B=from-file\n');
    process.env.KH_ENV_B = 'from-shell';
    loadRootEnv(f);
    expect(process.env.KH_ENV_B).toBe('from-shell');
  });
  it('does nothing when there is no .env file (CI)', () => {
    expect(() => loadRootEnv(join(dir, 'missing.env'))).not.toThrow();
  });
});
