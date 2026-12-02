import { z } from 'zod';

export const discountTypeSchema = z.enum(['PERCENTAGE', 'FIXED']);
export type DiscountType = z.infer<typeof discountTypeSchema>;

export const createDiscountSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(50),
  type: discountTypeSchema.default('PERCENTAGE'),
  value: z.number().positive(),
  minOrderAmount: z.number().min(0).default(0),
  maxUsageCount: z.number().int().min(1).max(100_000).default(50),
  expiresAt: z.string().datetime().nullable().optional(),
});
export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;

export const validateDiscountSchema = z.object({
  code: z.string().trim().toUpperCase().min(1).max(50),
  orderAmount: z.number().min(0),
});

export const createRatingSchema = z.object({
  businessId: z.string().min(1),
  queueEntryId: z.string().min(1).optional(),
  appointmentId: z.string().min(1).optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});
export type CreateRatingInput = z.infer<typeof createRatingSchema>;

export const replyRatingSchema = z.object({
  ownerReply: z.string().trim().min(1).max(600),
});

export const sendChatMessageSchema = z.object({
  message: z.string().trim().min(1).max(1500),
});

export const banChatCustomerSchema = z.object({
  customerId: z.string().min(1),
  reason: z.string().trim().max(255).optional(),
});

export const ticketCategorySchema = z.enum(['BUG', 'COMPLAINT', 'SUGGESTION', 'ACCOUNT', 'OTHER']);
export const ticketStatusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3).max(160),
  category: ticketCategorySchema.default('OTHER'),
  message: z.string().trim().min(5).max(2000),
});
export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const replyTicketSchema = z.object({
  message: z.string().trim().min(1).max(2000),
});

export const createCategorySchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/).min(2).max(50),
  nameTr: z.string().trim().min(2).max(80),
  nameEn: z.string().trim().min(2).max(80),
  icon: z.string().trim().max(50).default('store'),
  sortOrder: z.number().int().min(0).default(0),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const adminBusinessApprovalSchema = z.object({
  approvalStatus: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED', 'PENDING']),
  reason: z.string().trim().max(500).optional(),
});
