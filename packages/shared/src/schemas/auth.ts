import { z } from 'zod';

export const userRoleSchema = z.enum(['CUSTOMER', 'BUSINESS_OWNER', 'ADMIN']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Ad en az 2 karakter olmalıdır').max(100),
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta girin'),
  password: z.string().min(6, 'Parola en az 6 karakter olmalıdır').max(128),
  phone: z.string().trim().max(30).optional(),
  role: z.enum(['CUSTOMER', 'BUSINESS_OWNER']).default('CUSTOMER'),
  locale: z.enum(['tr', 'en']).default('tr'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  notificationsEnabled: z.boolean().optional(),
  locale: z.enum(['tr', 'en']).optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128),
});

export const registerPushDeviceSchema = z.object({
  token: z.string().min(10).max(512),
  platform: z.enum(['IOS', 'ANDROID', 'WEB']),
});
