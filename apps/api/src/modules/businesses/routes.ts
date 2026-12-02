import type { FastifyInstance } from 'fastify';
import {
  businessQuerySchema,
  createBusinessSchema,
  createCounterSchema,
  haversineDistanceMeters,
  updateBusinessSchema,
  updateBusinessSettingsSchema,
  updateCounterSchema,
} from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { slugify } from '../../lib/crypto.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { getIO } from '../../lib/socket.js';
import { notifyAdmins } from '../../lib/notify.js';

export async function assertBusinessOwnerOrAdmin(businessId: string, userId: string, role: string) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { settings: true },
  });
  if (!business) throw new AppError(404, 'İşletme bulunamadı', 'BUSINESS_NOT_FOUND');
  if (role !== 'ADMIN' && business.ownerId !== userId) {
    throw new AppError(403, 'Bu işletmeyi yönetme yetkiniz yok', 'FORBIDDEN');
  }
  return business;
}

export async function businessRoutes(app: FastifyInstance) {
  // Public category list
  app.get('/categories', async (_req, reply) => {
    try {
      const categories = await prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { nameTr: 'asc' }],
      });
      return reply.send({ categories });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Public discovery list
  app.get('/', async (req, reply) => {
    try {
      const query = businessQuerySchema.parse(req.query);
      const businesses = await prisma.business.findMany({
        where: {
          isActive: true,
          approvalStatus: 'APPROVED',
          ...(query.category ? { category: { slug: query.category } } : {}),
          ...(query.serviceMode ? { serviceMode: query.serviceMode } : {}),
          ...(query.openOnly ? { queue: { isOpen: true } } : {}),
          ...(query.q
            ? {
                OR: [
                  { name: { contains: query.q, mode: 'insensitive' } },
                  { description: { contains: query.q, mode: 'insensitive' } },
                  { address: { contains: query.q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        include: {
          category: true,
          settings: true,
          queue: {
            include: {
              _count: {
                select: {
                  entries: { where: { status: { in: ['WAITING', 'CALLED'] } } },
                },
              },
            },
          },
        },
        orderBy: [{ ratingAverage: 'desc' }, { totalCustomersServed: 'desc' }],
      });

      const mapped = businesses
        .map((b) => {
          const distanceMeters =
            query.lat !== undefined && query.lng !== undefined && b.latitude !== null && b.longitude !== null
              ? haversineDistanceMeters(query.lat, query.lng, b.latitude, b.longitude)
              : null;
          const waitingCount = b.queue?._count.entries ?? 0;
          const estimatedWaitMinutes = waitingCount * (b.settings?.defaultServiceMinutes ?? 6);
          return {
            id: b.id,
            slug: b.slug,
            name: b.name,
            description: b.description,
            serviceMode: b.serviceMode,
            address: b.address,
            phone: b.phone,
            imageUrl: b.imageUrl,
            latitude: b.latitude,
            longitude: b.longitude,
            ratingAverage: b.ratingAverage,
            ratingCount: b.ratingCount,
            totalCustomersServed: b.totalCustomersServed,
            category: b.category,
            isQueueOpen: b.queue?.isOpen ?? false,
            isQueuePaused: b.queue?.isPaused ?? false,
            waitingCount,
            estimatedWaitMinutes,
            distanceMeters,
            kioskEnabled: b.settings?.kioskEnabled ?? false,
          };
        })
        .filter((b) => {
          if (query.radiusKm !== undefined && b.distanceMeters !== null) {
            return b.distanceMeters <= query.radiusKm * 1000;
          }
          return true;
        });

      if (query.lat !== undefined && query.lng !== undefined) {
        mapped.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
      }

      return reply.send({ businesses: mapped });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner's own businesses
  app.get('/mine', { preHandler: [requireRole('BUSINESS_OWNER', 'ADMIN')] }, async (req, reply) => {
    try {
      const businesses = await prisma.business.findMany({
        where: req.authUser!.role === 'ADMIN' ? {} : { ownerId: req.authUser!.sub },
        include: {
          category: true,
          settings: true,
          queue: true,
          counters: { orderBy: { sortOrder: 'asc' } },
          _count: { select: { products: true, kioskDevices: { where: { revokedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return reply.send({ businesses });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Public detail by slug or id
  app.get('/:slugOrId', async (req, reply) => {
    try {
      const { slugOrId } = req.params as { slugOrId: string };
      const business = await prisma.business.findFirst({
        where: { OR: [{ slug: slugOrId }, { id: slugOrId }] },
        include: {
          category: true,
          settings: true,
          queue: true,
          counters: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
          products: {
            where: { isAvailable: true, isOffSale: false },
            orderBy: { name: 'asc' },
          },
          ratings: {
            take: 10,
            orderBy: { createdAt: 'desc' },
            include: { customer: { select: { id: true, name: true } } },
          },
        },
      });
      if (!business) throw new AppError(404, 'İşletme bulunamadı', 'BUSINESS_NOT_FOUND');

      const waitingCount = await prisma.queueEntry.count({
        where: { businessId: business.id, status: { in: ['WAITING', 'CALLED'] } },
      });

      return reply.send({
        business: {
          ...business,
          waitingCount,
        },
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Create business (Owner)
  app.post('/', { preHandler: [requireRole('BUSINESS_OWNER', 'ADMIN')] }, async (req, reply) => {
    try {
      const input = createBusinessSchema.parse(req.body);
      const category = await prisma.category.findUnique({ where: { slug: input.categorySlug } });
      if (!category) throw new AppError(400, 'Geçersiz kategori');

      let slug = input.slug || slugify(input.name);
      const existingSlug = await prisma.business.findUnique({ where: { slug } });
      if (existingSlug) {
        slug = `${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const approvalStatus = req.authUser!.role === 'ADMIN' ? 'APPROVED' : 'PENDING';
      const business = await prisma.business.create({
        data: {
          ownerId: req.authUser!.sub,
          categoryId: category.id,
          slug,
          name: input.name,
          description: input.description ?? null,
          serviceMode: input.serviceMode,
          address: input.address ?? null,
          phone: input.phone ?? null,
          imageUrl: input.imageUrl ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          approvalStatus,
          settings: { create: {} }, // kioskEnabled defaults to false (opt-in!)
          queue: { create: { isOpen: true, lastResetDate: new Date().toISOString().slice(0, 10) } },
          counters: { create: [{ name: 'Gişe 1', sortOrder: 1 }] },
        },
        include: { category: true, settings: true, queue: true, counters: true },
      });

      if (approvalStatus === 'PENDING') {
        await notifyAdmins({
          title: 'Yeni işletme onayı bekliyor',
          body: `${business.name} platforma katılmak için onay bekliyor.`,
          type: 'business_approval_pending',
          entityType: 'business',
          entityId: business.id,
        });
        getIO()?.to('admin:panel').emit('admin:business_update', {
          businessId: business.id,
          approvalStatus,
        });
      }

      return reply.status(201).send({ business });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Update business info
  app.patch('/:businessId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = updateBusinessSchema.parse(req.body);

      let categoryId: string | undefined;
      if (input.categorySlug) {
        const cat = await prisma.category.findUnique({ where: { slug: input.categorySlug } });
        if (!cat) throw new AppError(400, 'Geçersiz kategori');
        categoryId = cat.id;
      }

      const business = await prisma.business.update({
        where: { id: businessId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(input.serviceMode !== undefined ? { serviceMode: input.serviceMode } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
          ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: { category: true, settings: true, counters: true },
      });

      return reply.send({ business });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Update BusinessSettings (including optional Kiosk/TV Mode toggle!)
  app.patch('/:businessId/settings', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = updateBusinessSettingsSchema.parse(req.body);

      const settings = await prisma.businessSettings.upsert({
        where: { businessId },
        update: {
          ...input,
          // Turning off kioskEnabled also turns off self check-in cleanly
          ...(input.kioskEnabled === false ? { kioskCheckinEnabled: false } : {}),
        },
        create: {
          businessId,
          ...input,
        },
      });

      // Notify connected Kiosk/TV displays immediately when Kiosk settings change
      getIO()?.to(`kiosk:${businessId}`).emit('kiosk:settings', {
        businessId,
        kioskEnabled: settings.kioskEnabled,
        kioskCheckinEnabled: settings.kioskCheckinEnabled,
      });

      return reply.send({ settings });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Multi-Counter Management
  app.post('/:businessId/counters', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = createCounterSchema.parse(req.body);
      const count = await prisma.businessCounter.count({ where: { businessId } });
      const counter = await prisma.businessCounter.create({
        data: {
          businessId,
          name: input.name,
          staffName: input.staffName ?? null,
          isActive: input.isActive,
          sortOrder: count + 1,
        },
      });
      return reply.status(201).send({ counter });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/:businessId/counters/:counterId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId, counterId } = req.params as { businessId: string; counterId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = updateCounterSchema.parse(req.body);
      const counter = await prisma.businessCounter.update({
        where: { id: counterId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.staffName !== undefined ? { staffName: input.staffName } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      return reply.send({ counter });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.delete('/:businessId/counters/:counterId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId, counterId } = req.params as { businessId: string; counterId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      await prisma.businessCounter.delete({ where: { id: counterId } });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
