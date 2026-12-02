import type { FastifyInstance } from 'fastify';
import {
  arrivalCheckinSchema,
  callNextSchema,
  guestJoinQueueSchema,
  joinQueueSchema,
  setPrioritySchema,
  toggleQueueStateSchema,
} from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { optionalAuth, requireAuth, requireGuestToken } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';
import {
  broadcastQueueSnapshot,
  buildQueueSnapshot,
  cancelQueueEntryAtomic,
  confirmArrival,
  joinQueueAtomic,
} from './service.js';
import { getIO } from '../../lib/socket.js';
import { createNotification } from '../../lib/notify.js';

export async function queueRoutes(app: FastifyInstance) {
  // Live snapshot for a business (public read for discovery/guest/customer)
  app.get('/:businessId/snapshot', async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const snapshot = await buildQueueSnapshot(businessId);
      return reply.send({ snapshot });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Logged-in customer's active queue tickets
  app.get('/mine/active', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const entries = await prisma.queueEntry.findMany({
        where: {
          customerId: req.authUser!.sub,
          status: { in: ['WAITING', 'CALLED', 'SERVING'] },
        },
        include: {
          business: { select: { id: true, slug: true, name: true, address: true, latitude: true, longitude: true } },
          counter: { select: { id: true, name: true } },
          items: true,
        },
        orderBy: { joinedAt: 'desc' },
      });

      const enriched = await Promise.all(
        entries.map(async (e) => {
          const snap = await buildQueueSnapshot(e.businessId);
          const match = snap.entries.find((s) => s.id === e.id);
          const aheadCount = snap.entries.findIndex((s) => s.id === e.id);
          return {
            ...e,
            totalPrice: Number(e.totalPrice),
            estimatedWaitSeconds: match?.estimatedWaitSeconds ?? 0,
            aheadCount: Math.max(0, aheadCount),
            isQueuePaused: snap.isPaused,
          };
        }),
      );

      return reply.send({ entries: enriched });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Guest ticket status (requires signed guest token)
  app.get('/guest/me', { preHandler: [requireGuestToken] }, async (req, reply) => {
    try {
      const { entryId, businessId } = req.guestAuth!;
      const entry = await prisma.queueEntry.findUnique({
        where: { id: entryId },
        include: {
          business: { select: { id: true, slug: true, name: true, address: true } },
          counter: { select: { id: true, name: true } },
          items: true,
        },
      });
      if (!entry) throw new AppError(404, 'Misafir bileti bulunamadı');
      const snapshot = await buildQueueSnapshot(businessId);
      const idx = snapshot.entries.findIndex((e) => e.id === entry.id);
      return reply.send({
        entry: {
          ...entry,
          totalPrice: Number(entry.totalPrice),
          aheadCount: idx >= 0 ? idx : 0,
          estimatedWaitSeconds: idx >= 0 ? (snapshot.entries[idx]?.estimatedWaitSeconds ?? 0) : 0,
        },
        snapshot,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Join queue (Authenticated customer)
  app.post('/:businessId/join', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const input = joinQueueSchema.parse(req.body ?? {});
      const result = await joinQueueAtomic({
        businessId,
        customerId: req.authUser!.sub,
        input,
      });
      return reply.status(201).send(result);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Join queue as QR Guest (No account required!)
  app.post('/:businessId/guest-join', async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const input = guestJoinQueueSchema.parse(req.body ?? {});
      const result = await joinQueueAtomic({
        businessId,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        input,
      });
      return reply.status(201).send(result);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Confirm arrival (logged-in customer OR guest token)
  app.post('/entries/:entryId/arrival', { preHandler: [optionalAuth] }, async (req, reply) => {
    try {
      const { entryId } = req.params as { entryId: string };
      if (!req.authUser) {
        await requireGuestToken(req, reply);
        if (reply.sent) return;
        if (req.guestAuth!.entryId !== entryId) {
          throw new AppError(403, 'Yalnızca kendi biletiniz için varış onaylayabilirsiniz');
        }
      }
      const coords = arrivalCheckinSchema.parse(req.body ?? {});
      const result = await confirmArrival(entryId, coords);
      return reply.send(result);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Cancel entry (customer, guest, or business owner)
  app.post('/entries/:entryId/cancel', { preHandler: [optionalAuth] }, async (req, reply) => {
    try {
      const { entryId } = req.params as { entryId: string };
      if (!req.authUser) {
        await requireGuestToken(req, reply);
        if (reply.sent) return;
      }
      const result = await cancelQueueEntryAtomic(entryId, {
        userId: req.authUser?.sub,
        role: req.authUser?.role,
        guestEntryId: req.guestAuth?.entryId,
      });
      return reply.send(result);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: Open / Close / Pause / Resume queue
  app.patch('/:businessId/state', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = toggleQueueStateSchema.parse(req.body);

      await prisma.queue.update({
        where: { businessId },
        data: {
          ...(input.isOpen !== undefined ? { isOpen: input.isOpen } : {}),
          ...(input.isPaused !== undefined
            ? { isPaused: input.isPaused, pausedAt: input.isPaused ? new Date() : null }
            : {}),
        },
      });

      const snapshot = await broadcastQueueSnapshot(businessId);
      return reply.send({ snapshot });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: Call Next (or call specific entry to a counter)
  app.post('/:businessId/call-next', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const business = await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = callNextSchema.parse(req.body ?? {});

      let target = input.entryId
        ? await prisma.queueEntry.findFirst({
            where: { id: input.entryId, businessId, status: 'WAITING' },
          })
        : null;

      if (!target) {
        const waiting = await prisma.queueEntry.findMany({
          where: { businessId, status: 'WAITING' },
          orderBy: [{ position: 'asc' }, { joinedAt: 'asc' }],
        });
        const weight = { URGENT: 0, VIP: 1, NORMAL: 2 };
        waiting.sort((a, b) => weight[a.priority] - weight[b.priority] || a.position - b.position);
        target = waiting[0] ?? null;
      }

      if (!target) throw new AppError(404, 'Bekleyen müşteri yok', 'QUEUE_EMPTY');

      let counterId = input.counterId ?? null;
      if (!counterId) {
        const firstCounter = await prisma.businessCounter.findFirst({
          where: { businessId, isActive: true },
          orderBy: { sortOrder: 'asc' },
        });
        counterId = firstCounter?.id ?? null;
      }

      const now = new Date();
      const updated = await prisma.queueEntry.update({
        where: { id: target.id },
        data: { status: 'SERVING', counterId, calledAt: now, startedAt: now },
        include: { counter: true },
      });

      const callPayload = {
        businessId,
        businessName: business.name,
        entryId: updated.id,
        ticketCode: updated.ticketCode,
        counterName: updated.counter?.name ?? null,
        calledAt: now.toISOString(),
      };

      const io = getIO();
      if (io) {
        if (updated.customerId) io.to(`user:${updated.customerId}`).emit('queue:called', callPayload);
        io.to(`guest:${updated.id}`).emit('queue:called', callPayload);
        io.to(`kiosk:${businessId}`).emit('queue:called', callPayload);
      }

      if (updated.customerId) {
        await createNotification({
          recipientId: updated.customerId,
          title: `Sıra sizde! (${updated.ticketCode})`,
          body: updated.counter
            ? `${business.name} — Lütfen ${updated.counter.name} noktasına yaklaşınız.`
            : `${business.name} sıranız geldi!`,
          type: 'queue_called',
          entityType: 'queue_entry',
          entityId: updated.id,
        });
      }

      const snapshot = await broadcastQueueSnapshot(businessId);
      return reply.send({ entry: updated, snapshot });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: Complete serving entry
  app.post('/entries/:entryId/complete', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { entryId } = req.params as { entryId: string };
      const existing = await prisma.queueEntry.findUnique({ where: { id: entryId } });
      if (!existing) throw new AppError(404, 'Bilet bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);

      const now = new Date();
      const startRef = existing.startedAt ?? existing.calledAt ?? existing.joinedAt;
      const durationSec = Math.max(15, Math.round((now.getTime() - startRef.getTime()) / 1000));

      const [updated] = await prisma.$transaction([
        prisma.queueEntry.update({
          where: { id: existing.id },
          data: { status: 'COMPLETED', completedAt: now, serviceDurationSeconds: durationSec },
        }),
        prisma.business.update({
          where: { id: existing.businessId },
          data: { totalCustomersServed: { increment: 1 } },
        }),
      ]);

      const snapshot = await broadcastQueueSnapshot(existing.businessId);
      return reply.send({ entry: updated, snapshot });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: Mark No-Show
  app.post('/entries/:entryId/no-show', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { entryId } = req.params as { entryId: string };
      const existing = await prisma.queueEntry.findUnique({
        where: { id: entryId },
        include: { items: true },
      });
      if (!existing) throw new AppError(404, 'Bilet bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);

      const updated = await prisma.$transaction(async (tx) => {
        for (const item of existing.items) {
          if (!item.productId) continue;
          await tx.product.updateMany({
            where: { id: item.productId, trackStock: true },
            data: { stockQuantity: { increment: item.quantity } },
          });
        }
        return tx.queueEntry.update({
          where: { id: existing.id },
          data: { status: 'NO_SHOW', completedAt: new Date() },
        });
      });

      const snapshot = await broadcastQueueSnapshot(existing.businessId);
      return reply.send({ entry: updated, snapshot });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: Prioritize VIP / Urgent / Normal
  app.patch('/entries/:entryId/priority', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { entryId } = req.params as { entryId: string };
      const existing = await prisma.queueEntry.findUnique({ where: { id: entryId } });
      if (!existing) throw new AppError(404, 'Bilet bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);

      const input = setPrioritySchema.parse(req.body);
      const updated = await prisma.queueEntry.update({
        where: { id: existing.id },
        data: { priority: input.priority },
      });
      const snapshot = await broadcastQueueSnapshot(existing.businessId);
      return reply.send({ entry: updated, snapshot });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
