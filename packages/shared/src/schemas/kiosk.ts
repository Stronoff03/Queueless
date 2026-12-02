import { z } from 'zod';

export const kioskModeSchema = z.enum(['TV_DISPLAY', 'SELF_CHECKIN']);
export type KioskMode = z.infer<typeof kioskModeSchema>;

export const createKioskPairingSchema = z.object({
  label: z.string().trim().min(2).max(80).default('Bekleme Ekranı'),
  mode: kioskModeSchema.default('TV_DISPLAY'),
});
export type CreateKioskPairingInput = z.infer<typeof createKioskPairingSchema>;

export const completeKioskPairingSchema = z.object({
  pairingCode: z.string().trim().toUpperCase().length(6, 'Eşleştirme kodu 6 karakter olmalıdır'),
});
export type CompleteKioskPairingInput = z.infer<typeof completeKioskPairingSchema>;

export const kioskSelfCheckinSchema = z.object({
  guestName: z.string().trim().min(2).max(100),
  guestPhone: z.string().trim().max(30).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .max(20)
    .default([]),
});
export type KioskSelfCheckinInput = z.infer<typeof kioskSelfCheckinSchema>;
