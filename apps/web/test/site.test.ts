// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { brand, brandHtml } from '@keyhold/brand';

// One app: the homepage is index.html at /, sign in and the portal live at /app/.
const PORTAL = '/app';
const raw = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function load() {
  const dom = new JSDOM(brandHtml(raw), {
    runScripts: 'dangerously', pretendToBeVisual: true,
    // jsdom has no matchMedia; report "reduce motion" so the hero numbers render at once.
    beforeParse: (w) => { (w as any).matchMedia = () => ({ matches: true }); },
  });
  return dom.window.document;
}

describe('homepage', () => {
  it('shows the product name from brand.json and leaves no placeholders', () => {
    const doc = load();
    expect(doc.title).toContain(brand.name);
    expect(doc.querySelector('.brand')?.textContent).toContain(brand.name);
    expect(doc.documentElement.outerHTML).not.toMatch(/%[A-Z_]+%/);
  });

  it('Sign in opens sign in at /app/', () => {
    const signIn = [...load().querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Sign in');
    expect(signIn?.getAttribute('href')).toBe(`${PORTAL}/`);
  });

  it('every start button is a link into the portal with the chosen plan', () => {
    const doc = load();
    const starts = [...doc.querySelectorAll('[data-start]')];
    expect(starts.length).toBeGreaterThanOrEqual(5);
    for (const s of starts) {
      expect(s.tagName).toBe('A');
      expect(s.getAttribute('href')).toBe(`${PORTAL}/?start=${(s as HTMLElement).dataset.start}`);
    }
  });

  it('the Manager plan also links into the portal', () => {
    const doc = load();
    (doc.querySelector('[data-aud="mgr"]') as HTMLButtonElement).click();
    const mgr = doc.querySelector('#plans [data-start="Manager"]');
    expect(mgr?.getAttribute('href')).toBe(`${PORTAL}/?start=Manager`);
  });
});
