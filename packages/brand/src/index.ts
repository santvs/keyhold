// The product's name and look, in one place. Change brand.json to rename the product everywhere:
// the portal, the page title, the API logs. Internal package names (@keyhold/*) are code, not branding.
import config from '../brand.json' with { type: 'json' };

export interface Brand { name: string; tagline: string; themeColor: string }

export const brand: Brand = Object.freeze({ ...config });
