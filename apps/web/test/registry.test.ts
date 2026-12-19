import { describe, expect, it } from 'vitest';
import { labelFor, sections, sectionsFor, tilesFor } from '../src/registry/modules';

const section = (id: string) => sections.find((s) => s.id === id)!;

describe('registry', () => {
  it('names a section in each role\'s own words, with a sensible default', () => {
    expect(labelFor(section('properties'), 'manager')).toBe('Properties');
    expect(labelFor(section('properties'), 'owner')).toBe('My properties');
    expect(labelFor(section('properties'), 'tenant')).toBe('My home');
  });

  it('hides staff tools from tenants', () => {
    const ids = sectionsFor('tenant').map((s) => s.id);
    expect(ids).not.toContain('leases');
    expect(ids).not.toContain('pending');
    expect(tilesFor('tenant').map((t) => t.id)).not.toContain('late-rent');
  });

  it('gives every tile a section that exists', () => {
    const known = new Set(sections.map((s) => s.id));
    for (const t of tilesFor('manager')) expect(known.has(t.opens), t.id).toBe(true);
  });
});
