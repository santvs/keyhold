import { describe, expect, it } from 'vitest';
import { brandHtml, brand } from '../src/index.js';

describe('brandHtml', () => {
  it('fills in the product name, theme color and any extra values', () => {
    const out = brandHtml('<title>%BRAND_NAME%</title><meta content="%BRAND_THEME%"><a href="%PORTAL_URL%/">', { PORTAL_URL: 'https://app.example.com' });
    expect(out).toBe(`<title>${brand.name}</title><meta content="${brand.themeColor}"><a href="https://app.example.com/">`);
  });
  it('replaces every occurrence', () => {
    expect(brandHtml('%BRAND_NAME% and %BRAND_NAME%')).toBe(`${brand.name} and ${brand.name}`);
  });
});
