import type { FastifyInstance } from 'fastify';
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerPushDeviceSchema,
  registerSchema,
  updateProfileSchema,
} from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { hashPassword, randomToken, sha256, verifyPassword } from '../../lib/crypto.js';
import { signAccessToken } from '../../lib/jwt.js';
import { env } from '../../config/env.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';

function sanitizeUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  locale: string;
  notificationsEnabled: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    locale: user.locale,
    notificationsEnabled: user.notificationsEnabled,
    createdAt: user.createdAt.toISOString(),
  };
}

async function issueSessionTokens(user: { id: string; email: string; role: 'CUSTOMER' | 'BUSINESS_OWNER' | 'ADMIN' }) {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  const rawRefresh = randomToken(48);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86_400_000);
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: sha256(rawRefresh), expiresAt },
  });
  return { accessToken, refreshToken: rawRefresh, expiresAt };
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/register', async (req, reply) => {
    try {
      const input = registerSchema.parse(req.body);
      const exists = await prisma.user.findUnique({ where: { email: input.email } });
      if (exists) throw new AppError(409, 'Bu e-posta adresi zaten kayıtlı', 'EMAIL_EXISTS');

      const passwordHash = await hashPassword(input.password);
      const user = await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          phone: input.phone ?? null,
          role: input.role,
          locale: input.locale,
        },
      });

      const tokens = await issueSessionTokens(user);
      reply.setCookie('ql_refresh', tokens.refreshToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/api/auth',
        expires: tokens.expiresAt,
      });

      return reply.status(201).send({
        user: sanitizeUser(user),
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/login', async (req, reply) => {
    try {
      const input = loginSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { email: input.email } });
      if (!user || !user.isActive) {
        throw new AppError(401, 'E-posta veya parola hatalı', 'INVALID_CREDENTIALS');
      }
      const ok = await verifyPassword(input.password, user.passwordHash);
      if (!ok) {
        throw new AppError(401, 'E-posta veya parola hatalı', 'INVALID_CREDENTIALS');
      }

      const tokens = await issueSessionTokens(user);
      reply.setCookie('ql_refresh', tokens.refreshToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/api/auth',
        expires: tokens.expiresAt,
      });

      return reply.send({
        user: sanitizeUser(user),
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/refresh', async (req, reply) => {
    try {
      const body = refreshSchema.parse(req.body ?? {});
      const rawToken = body.refreshToken || req.cookies?.ql_refresh;
      if (!rawToken) throw new AppError(401, 'Yenileme anahtarı eksik', 'REFRESH_MISSING');

      const record = await prisma.refreshToken.findUnique({
        where: { tokenHash: sha256(rawToken) },
        include: { user: true },
      });

      if (!record || record.revokedAt || record.expiresAt < new Date() || !record.user.isActive) {
        throw new AppError(401, 'Oturum süresi doldu, lütfen yeniden giriş yapın', 'REFRESH_INVALID');
      }

      // Rotate refresh token atomically
      await prisma.refreshToken.update({
        where: { id: record.id },
        data: { revokedAt: new Date() },
      });

      const tokens = await issueSessionTokens(record.user);
      reply.setCookie('ql_refresh', tokens.refreshToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/api/auth',
        expires: tokens.expiresAt,
      });

      return reply.send({
        user: sanitizeUser(record.user),
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/logout', async (req, reply) => {
    try {
      const body = (req.body as { refreshToken?: string } | undefined) ?? {};
      const rawToken = body.refreshToken || req.cookies?.ql_refresh;
      if (rawToken) {
        await prisma.refreshToken.updateMany({
          where: { tokenHash: sha256(rawToken) },
          data: { revokedAt: new Date() },
        });
      }
      reply.clearCookie('ql_refresh', { path: '/api/auth' });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/me', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: req.authUser!.sub } });
      if (!user) throw new AppError(404, 'Kullanıcı bulunamadı');
      return reply.send({ user: sanitizeUser(user) });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/profile', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const input = updateProfileSchema.parse(req.body);
      const user = await prisma.user.update({
        where: { id: req.authUser!.sub },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.notificationsEnabled !== undefined ? { notificationsEnabled: input.notificationsEnabled } : {}),
          ...(input.locale !== undefined ? { locale: input.locale } : {}),
        },
      });
      return reply.send({ user: sanitizeUser(user) });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/change-password', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const input = changePasswordSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { id: req.authUser!.sub } });
      if (!user) throw new AppError(404, 'Kullanıcı bulunamadı');
      const ok = await verifyPassword(input.currentPassword, user.passwordHash);
      if (!ok) throw new AppError(400, 'Mevcut parola yanlış');

      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(input.newPassword) },
      });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/push-devices', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const input = registerPushDeviceSchema.parse(req.body);
      const device = await prisma.pushDevice.upsert({
        where: { token: input.token },
        update: { userId: req.authUser!.sub, platform: input.platform },
        create: { userId: req.authUser!.sub, token: input.token, platform: input.platform },
      });
      return reply.status(201).send({ device });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
