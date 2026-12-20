import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { brand } from '../src/index.js';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\n').filter(Boolean).filter((f) => !f.endsWith('pnpm-lock.yaml'));
// The previous business's name, assembled so this file does not contain it either.
const previous = new RegExp(['har', 'vin'].join(''), 'i');
const read = (f: string) => { try { return readFileSync(join(root, f), 'utf8'); } catch { return ''; } };

describe('names', () => {
  it('reads the product name from brand.json', () => {
    const config = JSON.parse(read('packages/brand/brand.json'));
    expect(brand.name).toBe(config.name);
    expect(brand.name.length).toBeGreaterThan(0);
  });

  it('never mentions the previous business anywhere in the repository', () => {
    const offenders = tracked.filter((f) => previous.test(f) || previous.test(read(f)));
    expect(offenders).toEqual([]);
  });

  it('never hard codes the product name in app code (it comes from brand.json)', () => {
    const code = tracked.filter((f) => /^apps\/[^/]+\/(src\/.*\.(tsx?|css)|(.+\/)?index\.html)$/.test(f));
    const offenders = code.filter((f) => read(f).includes('Keyhold'));
    expect(offenders).toEqual([]);
  });
});
