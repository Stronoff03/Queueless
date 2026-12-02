import { z } from 'zod';

export const appointmentStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'NO_SHOW',
  'CANCELLED',
]);
export type AppointmentStatus = z.infer<typeof appointmentStatusSchema>;

export const generateSlotsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD formatında tarih girin'),
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(1).max(24),
  slotMinutes: z.number().int().min(10).max(240).default(30),
  counterId: z.string().min(1).optional(),
});
export type GenerateSlotsInput = z.infer<typeof generateSlotsSchema>;

export const createAppointmentSchema = z.object({
  businessId: z.string().min(1),
  slotId: z.string().min(1),
  productId: z.string().min(1).optional(),
  serviceName: z.string().trim().min(1).max(150).optional(),
  notes: z.string().trim().max(500).optional(),
  discountCode: z.string().trim().toUpperCase().max(50).optional(),
});
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

export const guestCreateAppointmentSchema = createAppointmentSchema.extend({
  guestName: z.string().trim().min(2).max(100),
  guestPhone: z.string().trim().max(30).optional(),
});
export type GuestCreateAppointmentInput = z.infer<typeof guestCreateAppointmentSchema>;

export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusSchema,
});
