// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const files = ['../index.html', '../app/index.html', '../src/styles/app.css'];
const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');

describe('works in older browsers', () => {
  // light-dark() needs Safari 17.5 or Chrome 123; without it every color variable is empty.
  it.each(files)('%s does not use light-dark()', (f) => {
    expect(read(f)).not.toContain('light-dark(');
  });
  it.each(['../index.html', '../src/styles/app.css'])('%s still has a dark mode', (f) => {
    expect(read(f)).toMatch(/prefers-color-scheme:\s*dark/);
  });
});
