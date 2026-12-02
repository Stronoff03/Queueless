import type { FastifyInstance } from 'fastify';
import { adminBusinessApprovalSchema, createCategorySchema, ticketStatusSchema } from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { handleRouteError } from '../../lib/errors.js';
import { requireRole } from '../../middleware/auth.js';
import { createNotification } from '../../lib/notify.js';
import { getIO } from '../../lib/socket.js';

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireRole('ADMIN'));

  app.get('/dashboard', async (_req, reply) => {
    try {
      const [usersCount, businessesCount, pendingBusinesses, activeQueueEntries, openTickets] = await Promise.all([
        prisma.user.count(),
        prisma.business.count(),
        prisma.business.count({ where: { approvalStatus: 'PENDING' } }),
        prisma.queueEntry.count({ where: { status: { in: ['WAITING', 'CALLED', 'SERVING'] } } }),
        prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      ]);
      return reply.send({
        kpis: { usersCount, businessesCount, pendingBusinesses, activeQueueEntries, openTickets },
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/businesses', async (_req, reply) => {
    try {
      const businesses = await prisma.business.findMany({
        include: {
          owner: { select: { id: true, name: true, email: true } },
          category: true,
          settings: { select: { kioskEnabled: true } },
        },
        orderBy: [{ approvalStatus: 'asc' }, { createdAt: 'desc' }],
      });
      return reply.send({ businesses });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/businesses/:businessId/approval', async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const input = adminBusinessApprovalSchema.parse(req.body);
      const business = await prisma.business.update({
        where: { id: businessId },
        data: { approvalStatus: input.approvalStatus },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.authUser!.sub,
          action: `BUSINESS_${input.approvalStatus}`,
          entityType: 'business',
          entityId: business.id,
          metadata: { reason: input.reason ?? null },
        },
      });

      await createNotification({
        recipientId: business.ownerId,
        title: 'İşletme onay durumu güncellendi',
        body: `${business.name}: ${input.approvalStatus}`,
        type: 'business_approval',
        entityType: 'business',
        entityId: business.id,
      });

      getIO()?.to('admin:panel').emit('admin:business_update', {
        businessId: business.id,
        approvalStatus: business.approvalStatus,
      });

      return reply.send({ business });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/users', async (_req, reply) => {
    try {
      const users = await prisma.user.findMany({
        select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      });
      return reply.send({ users });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/categories', async (req, reply) => {
    try {
      const input = createCategorySchema.parse(req.body);
      const category = await prisma.category.create({ data: input });
      return reply.status(201).send({ category });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/tickets', async (_req, reply) => {
    try {
      const tickets = await prisma.supportTicket.findMany({
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { updatedAt: 'desc' },
      });
      return reply.send({ tickets });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/tickets/:ticketId/status', async (req, reply) => {
    try {
      const { ticketId } = req.params as { ticketId: string };
      const status = ticketStatusSchema.parse((req.body as { status?: string }).status);
      const ticket = await prisma.supportTicket.update({ where: { id: ticketId }, data: { status } });
      return reply.send({ ticket });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/audit-logs', async (_req, reply) => {
    try {
      const logs = await prisma.auditLog.findMany({
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return reply.send({ logs });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
