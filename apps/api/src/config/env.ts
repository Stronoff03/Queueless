import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1).default('postgresql://queueless:queueless_dev_pass@localhost:5432/queueless?schema=public'),
  REDIS_URL: z.string().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3000,http://127.0.0.1:3000,http://10.0.2.2:3000,http://localhost:8081'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-queueless-access-secret-key-change-in-prod'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-queueless-refresh-secret-key-change-in-prod'),
  GUEST_TOKEN_SECRET: z.string().min(16).default('dev-queueless-guest-secret-key-change-in-prod'),
  KIOSK_TOKEN_SECRET: z.string().min(16).default('dev-queueless-kiosk-secret-key-change-in-prod'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().default(30),
});

export const env = envSchema.parse(process.env);
export const corsOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
