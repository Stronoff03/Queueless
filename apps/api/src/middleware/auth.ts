import type { FastifyRequest, FastifyReply } from 'fastify';
import { verifyAccessToken, verifyGuestToken, verifyKioskToken, type AccessTokenPayload, type GuestTokenPayload, type KioskTokenPayload } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { sha256 } from '../lib/crypto.js';
import type { UserRole } from '@queueless/shared';

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AccessTokenPayload;
    guestAuth?: GuestTokenPayload;
    kioskAuth?: KioskTokenPayload;
  }
}

function extractBearer(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  const cookieToken = req.cookies?.ql_access;
  return cookieToken || null;
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  const token = extractBearer(req);
  if (!token) {
    return reply.status(401).send({ error: 'Oturum açmanız gerekiyor', code: 'UNAUTHORIZED' });
  }
  try {
    req.authUser = verifyAccessToken(token);
  } catch {
    return reply.status(401).send({ error: 'Geçersiz veya süresi dolmuş oturum', code: 'INVALID_TOKEN' });
  }
}

export async function optionalAuth(req: FastifyRequest) {
  const token = extractBearer(req);
  if (!token) return;
  try {
    req.authUser = verifyAccessToken(token);
  } catch {
    // Ignore invalid optional token
  }
}

export function requireRole(...roles: UserRole[]) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    await requireAuth(req, reply);
    if (reply.sent) return;
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      return reply.status(403).send({ error: 'Bu işlem için yetkiniz yok', code: 'FORBIDDEN' });
    }
  };
}

export async function requireGuestToken(req: FastifyRequest, reply: FastifyReply) {
  const raw = (req.headers['x-guest-token'] as string | undefined)?.trim();
  if (!raw) {
    return reply.status(401).send({ error: 'Misafir bilet anahtarı eksik', code: 'GUEST_TOKEN_MISSING' });
  }
  try {
    req.guestAuth = verifyGuestToken(raw);
  } catch {
    return reply.status(401).send({ error: 'Geçersiz misafir bilet anahtarı', code: 'INVALID_GUEST_TOKEN' });
  }
}

export async function requireKioskDevice(req: FastifyRequest, reply: FastifyReply) {
  const raw = (req.headers['x-kiosk-token'] as string | undefined)?.trim();
  if (!raw) {
    return reply.status(401).send({ error: 'Kiosk cihaz anahtarı eksik', code: 'KIOSK_TOKEN_MISSING' });
  }
  try {
    const payload = verifyKioskToken(raw);
    const device = await prisma.kioskDevice.findFirst({
      where: {
        id: payload.deviceId,
        businessId: payload.businessId,
        deviceTokenHash: sha256(raw),
        revokedAt: null,
      },
      include: { business: { include: { settings: true } } },
    });
    if (!device) {
      return reply.status(401).send({ error: 'Kiosk cihaz eşleştirmesi iptal edilmiş', code: 'KIOSK_REVOKED' });
    }
    if (!device.business.settings?.kioskEnabled) {
      return reply.status(403).send({ error: 'Bu işletme için Kiosk/TV modu kapalı', code: 'KIOSK_DISABLED' });
    }
    await prisma.kioskDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
    req.kioskAuth = payload;
  } catch {
    return reply.status(401).send({ error: 'Geçersiz kiosk cihaz anahtarı', code: 'INVALID_KIOSK_TOKEN' });
  }
}
