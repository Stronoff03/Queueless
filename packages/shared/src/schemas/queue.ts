import { z } from 'zod';

export const queuePrioritySchema = z.enum(['NORMAL', 'VIP', 'URGENT']);
export type QueuePriority = z.infer<typeof queuePrioritySchema>;

export const queueEntryStatusSchema = z.enum([
  'WAITING',
  'CALLED',
  'SERVING',
  'COMPLETED',
  'NO_SHOW',
  'CANCELLED',
]);
export type QueueEntryStatus = z.infer<typeof queueEntryStatusSchema>;

export const paymentMethodSchema = z.enum(['PAY_AT_STORE', 'PREPAID']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const queueItemInputSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
});

export const joinQueueSchema = z.object({
  items: z.array(queueItemInputSchema).max(30).default([]),
  paymentMethod: paymentMethodSchema.default('PAY_AT_STORE'),
  discountCode: z.string().trim().toUpperCase().max(50).optional(),
  notes: z.string().trim().max(300).optional(),
});
export type JoinQueueInput = z.infer<typeof joinQueueSchema>;

export const guestJoinQueueSchema = joinQueueSchema.extend({
  guestName: z.string().trim().min(2, 'Lütfen adınızı girin').max(100),
  guestPhone: z.string().trim().max(30).optional(),
});
export type GuestJoinQueueInput = z.infer<typeof guestJoinQueueSchema>;

export const callNextSchema = z.object({
  counterId: z.string().min(1).optional(),
  entryId: z.string().min(1).optional(),
});
export type CallNextInput = z.infer<typeof callNextSchema>;

export const setPrioritySchema = z.object({
  priority: queuePrioritySchema,
});

export const arrivalCheckinSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});
export type ArrivalCheckinInput = z.infer<typeof arrivalCheckinSchema>;

export const toggleQueueStateSchema = z.object({
  isOpen: z.boolean().optional(),
  isPaused: z.boolean().optional(),
});
