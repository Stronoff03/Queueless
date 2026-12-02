import { z } from 'zod';

export const createProductSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.number().min(0).max(1_000_000),
  cost: z.number().min(0).max(1_000_000).default(0),
  durationMinutes: z.number().int().min(0).max(480).default(5),
  trackStock: z.boolean().default(false),
  stockQuantity: z.number().int().min(0).max(100_000).nullable().optional(),
  isAvailable: z.boolean().default(true),
  isOffSale: z.boolean().default(false),
  imageUrl: z.string().url().max(512).nullable().optional(),
  categoryTag: z.string().trim().max(60).nullable().optional(),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema.partial();
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
