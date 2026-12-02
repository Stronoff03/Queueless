import type { FastifyInstance } from 'fastify';
import {
  completeKioskPairingSchema,
  createKioskPairingSchema,
  kioskSelfCheckinSchema,
} from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { generatePairingCode, sha256 } from '../../lib/crypto.js';
import { signKioskToken } from '../../lib/jwt.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth, requireKioskDevice } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';
import { buildQueueSnapshot, joinQueueAtomic } from '../queues/service.js';

async function assertKioskEnabled(businessId: string) {
  const settings = await prisma.businessSettings.findUnique({ where: { businessId } });
  if (!settings?.kioskEnabled) {
    throw new AppError(
      403,
      'Kiosk/TV modu bu işletme için kapalı. İşletme ayarlarından isteğe bağlı olarak etkinleştirebilirsiniz.',
      'KIOSK_DISABLED',
    );
  }
  return settings;
}

export async function kioskRoutes(app: FastifyInstance) {
  // Public check whether a business slug has Kiosk/TV mode enabled (safe non-sensitive check)
  app.get('/public/:slug/status', async (req, reply) => {
    try {
      const { slug } = req.params as { slug: string };
      const business = await prisma.business.findUnique({
        where: { slug },
        include: { settings: true },
      });
      if (!business) throw new AppError(404, 'İşletme bulunamadı');
      return reply.send({
        businessId: business.id,
        slug: business.slug,
        name: business.name,
        kioskEnabled: business.settings?.kioskEnabled ?? false,
        kioskCheckinEnabled: business.settings?.kioskCheckinEnabled ?? false,
        kioskTheme: business.settings?.kioskTheme ?? 'dark',
        kioskVoiceEnabled: business.settings?.kioskVoiceEnabled ?? true,
        kioskShowQr: business.settings?.kioskShowQr ?? true,
        kioskShowEta: business.settings?.kioskShowEta ?? true,
        kioskCustomBanner: business.settings?.kioskCustomBanner ?? null,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: list paired kiosk devices
  app.get('/:businessId/devices', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const settings = await prisma.businessSettings.findUnique({ where: { businessId } });
      const devices = await prisma.kioskDevice.findMany({
        where: { businessId, revokedAt: null },
        select: {
          id: true,
          label: true,
          mode: true,
          pairingCode: true,
          pairingExpiresAt: true,
          pairedAt: true,
          lastSeenAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return reply.send({
        kioskEnabled: settings?.kioskEnabled ?? false,
        kioskCheckinEnabled: settings?.kioskCheckinEnabled ?? false,
        devices,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: generate a 6-character pairing code (only when kioskEnabled is true!)
  app.post('/:businessId/pairings', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const settings = await assertKioskEnabled(businessId);
      const input = createKioskPairingSchema.parse(req.body ?? {});

      if (input.mode === 'SELF_CHECKIN' && !settings.kioskCheckinEnabled) {
        throw new AppError(403, 'Self check-in tablet modu işletme ayarlarından kapalı', 'KIOSK_CHECKIN_DISABLED');
      }

      const pairingCode = generatePairingCode();
      const pairingExpiresAt = new Date(Date.now() + 15 * 60_000);

      const device = await prisma.kioskDevice.create({
        data: {
          businessId,
          label: input.label,
          mode: input.mode,
          pairingCode,
          pairingExpiresAt,
        },
      });

      return reply.status(201).send({
        deviceId: device.id,
        label: device.label,
        mode: device.mode,
        pairingCode,
        expiresAt: pairingExpiresAt.toISOString(),
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: revoke paired device
  app.delete('/:businessId/devices/:deviceId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId, deviceId } = req.params as { businessId: string; deviceId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      await prisma.kioskDevice.updateMany({
        where: { id: deviceId, businessId },
        data: { revokedAt: new Date(), pairingCode: null },
      });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // TV/Tablet device: complete pairing using 6-character code -> receives signed kioskToken
  app.post('/pair', async (req, reply) => {
    try {
      const input = completeKioskPairingSchema.parse(req.body);
      const device = await prisma.kioskDevice.findUnique({
        where: { pairingCode: input.pairingCode },
        include: { business: { include: { settings: true } } },
      });

      if (!device || device.revokedAt || !device.pairingExpiresAt || device.pairingExpiresAt < new Date()) {
        throw new AppError(400, 'Eşleştirme kodu geçersiz veya süresi dolmuş', 'INVALID_PAIRING_CODE');
      }
      if (!device.business.settings?.kioskEnabled) {
        throw new AppError(403, 'Bu işletme için Kiosk/TV modu kapalı', 'KIOSK_DISABLED');
      }

      const kioskToken = signKioskToken({
        kind: 'kiosk',
        deviceId: device.id,
        businessId: device.businessId,
        mode: device.mode,
      });

      await prisma.kioskDevice.update({
        where: { id: device.id },
        data: {
          pairingCode: null,
          pairingExpiresAt: null,
          deviceTokenHash: sha256(kioskToken),
          pairedAt: new Date(),
          lastSeenAt: new Date(),
        },
      });

      return reply.send({
        kioskToken,
        mode: device.mode,
        label: device.label,
        business: {
          id: device.business.id,
          slug: device.business.slug,
          name: device.business.name,
        },
        settings: device.business.settings,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Paired TV/Tablet: get live queue snapshot + kiosk settings
  app.get('/display', { preHandler: [requireKioskDevice] }, async (req, reply) => {
    try {
      const { businessId } = req.kioskAuth!;
      const [snapshot, settings, products] = await Promise.all([
        buildQueueSnapshot(businessId),
        prisma.businessSettings.findUnique({ where: { businessId } }),
        prisma.product.findMany({
          where: { businessId, isAvailable: true, isOffSale: false },
          orderBy: { name: 'asc' },
        }),
      ]);
      return reply.send({ snapshot, settings, products });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner preview of TV display without needing to pair a separate device
  app.get('/:businessId/preview', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const settings = await assertKioskEnabled(businessId);
      const snapshot = await buildQueueSnapshot(businessId);
      return reply.send({ snapshot, settings });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Paired Self Check-in Tablet: walk-in customer joins queue directly from tablet
  app.post('/checkin', { preHandler: [requireKioskDevice] }, async (req, reply) => {
    try {
      const { businessId, mode } = req.kioskAuth!;
      if (mode !== 'SELF_CHECKIN') {
        throw new AppError(403, 'Bu cihaz yalnızca TV ekranı modunda eşleştirilmiş', 'WRONG_KIOSK_MODE');
      }
      const settings = await assertKioskEnabled(businessId);
      if (!settings.kioskCheckinEnabled) {
        throw new AppError(403, 'Self check-in modu şu an kapalı', 'KIOSK_CHECKIN_DISABLED');
      }
      const input = kioskSelfCheckinSchema.parse(req.body);
      const result = await joinQueueAtomic({
        businessId,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        input: { items: input.items, paymentMethod: 'PAY_AT_STORE' },
      });
      return reply.status(201).send(result);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
