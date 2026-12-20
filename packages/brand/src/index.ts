// The product's name and look, in one place. Change brand.json to rename the product everywhere:
// the portal, the page title, the API logs. Internal package names (@keyhold/*) are code, not branding.
import config from '../brand.json' with { type: 'json' };

export interface Brand { name: string; tagline: string; themeColor: string }

export const brand: Brand = Object.freeze({ ...config });

/** Fill %BRAND_NAME%, %BRAND_THEME% and any extra %KEY% placeholders in an HTML page. */
export function brandHtml(html: string, extra: Record<string, string> = {}): string {
  const values: Record<string, string> = { BRAND_NAME: brand.name, BRAND_THEME: brand.themeColor, ...extra };
  return Object.entries(values).reduce((out, [k, v]) => out.replaceAll(`%${k}%`, v), html);
}
