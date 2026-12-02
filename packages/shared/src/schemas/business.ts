import { z } from 'zod';

export const serviceModeSchema = z.enum(['QUEUE', 'APPOINTMENT', 'BOTH']);
export type ServiceMode = z.infer<typeof serviceModeSchema>;

export const approvalStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']);
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;

export const kioskThemeSchema = z.enum(['dark', 'light', 'high-contrast']);
export type KioskTheme = z.infer<typeof kioskThemeSchema>;

export const businessSettingsSchema = z.object({
  kioskEnabled: z.boolean(),
  kioskCheckinEnabled: z.boolean(),
  kioskVoiceEnabled: z.boolean(),
  kioskShowQr: z.boolean(),
  kioskShowEta: z.boolean(),
  kioskTheme: kioskThemeSchema,
  kioskCustomBanner: z.string().trim().max(160).nullable(),
  preorderEnabled: z.boolean(),
  chatEnabled: z.boolean(),
  vipLaneEnabled: z.boolean(),
  geofenceCheckinEnabled: z.boolean(),
  geofenceRadiusMeters: z.number().int().min(30).max(2000),
  noShowTimeoutMinutes: z.number().int().min(2).max(60),
  maxQueueCapacity: z.number().int().min(1).max(500).nullable(),
  defaultServiceMinutes: z.number().int().min(1).max(240),
});
export type BusinessSettingsDTO = z.infer<typeof businessSettingsSchema>;

export const updateBusinessSettingsSchema = businessSettingsSchema.partial();
export type UpdateBusinessSettingsInput = z.infer<typeof updateBusinessSettingsSchema>;

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Slug yalnızca küçük harf, rakam ve tire içerebilir')
    .min(2)
    .max(80)
    .optional(),
  description: z.string().trim().max(1000).optional(),
  categorySlug: z.string().trim().min(1),
  serviceMode: serviceModeSchema.default('BOTH'),
  address: z.string().trim().max(255).optional(),
  phone: z.string().trim().max(30).optional(),
  imageUrl: z.string().url().max(512).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});
export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;

export const updateBusinessSchema = createBusinessSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;

export const createCounterSchema = z.object({
  name: z.string().trim().min(1).max(80),
  staffName: z.string().trim().max(80).nullable().optional(),
  isActive: z.boolean().default(true),
});
export type CreateCounterInput = z.infer<typeof createCounterSchema>;

export const updateCounterSchema = createCounterSchema.partial();

export const businessQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().optional(),
  serviceMode: serviceModeSchema.optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).optional(),
  openOnly: z.coerce.boolean().optional(),
});
export type BusinessQueryInput = z.infer<typeof businessQuerySchema>;
