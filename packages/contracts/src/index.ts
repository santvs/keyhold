// Shapes shared by the API and the portal. The API validates input with these; the portal types its data with them.
import { z } from 'zod';

export const roles = ['admin', 'manager', 'staff', 'owner', 'tenant', 'vendor'] as const;
export type Role = (typeof roles)[number];

export const createPropertyInput = z.object({
  street: z.string().trim().min(1, 'Enter the street address'),
  city: z.string().trim().min(1, 'Enter the city'),
  state: z.string().trim().length(2, 'Use the two letter state code').toUpperCase(),
  zipcode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, 'Enter a 5 digit ZIP code'),
  type: z.enum(['house', 'apartment', 'condo', 'townhouse', 'other']).default('house'),
  bedrooms: z.number().int().min(0).max(20).default(1),
  bathrooms: z.number().min(0).max(20).multipleOf(0.5).default(1),
  sqft: z.number().int().positive().optional(),
  /** Monthly rent in dollars, as people type it; stored as cents. */
  rent: z.number().nonnegative().max(1_000_000).optional(),
});
export type CreatePropertyInput = z.input<typeof createPropertyInput>;

export interface PropertyDto {
  id: string;
  displayId: string;
  street: string;
  city: string;
  state: string;
  zipcode: string;
  type: string;
  bedrooms: number;
  bathrooms: number;
  rentCents: number | null;
  status: 'available' | 'occupied' | 'maintenance';
}

export interface MeDto {
  user: { id: string; email: string; firstName: string; lastName: string };
  memberships: { orgId: string; orgName: string; role: Role }[];
}

export const devTokenInput = z.object({ email: z.string().email(), orgId: z.string().uuid().optional() });

export interface ApiError { error: string; fields?: Record<string, string> }
