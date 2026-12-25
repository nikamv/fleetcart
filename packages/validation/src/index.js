import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

/** Login payload shared by owner, kitchen and customer auth. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

/** Payload for an Owner creating a kitchen branch. business_id is derived from the session, never sent. */
export const createKitchenSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, 'Code must be 2-20 letters, digits or hyphens'),
  addressLine: z.string().trim().max(255).nullish(),
  city: z.string().trim().max(100).nullish(),
  phone: z.string().trim().max(30).nullish(),
  commissionPct: z.coerce.number().min(0).max(100).default(15),
  gstPercent: z.coerce.number().min(0).max(28).default(0),
  latitude: z.coerce.number({ invalid_type_error: 'Select branch location on map' }).min(-90).max(90),
  longitude: z.coerce.number({ invalid_type_error: 'Select branch location on map' }).min(-180).max(180),
  deliveryRadiusKm: z.coerce.number().min(0.5).max(100).default(10),
  supportsB2B: z.boolean().default(true),
  supportsB2C: z.boolean().default(true),
  imageUrl: z.string().trim().max(500).nullish(),
});
