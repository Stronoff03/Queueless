import type { FastifyInstance } from 'fastify';
import { createRatingSchema, replyRatingSchema } from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';

export async function historyRoutes(app: FastifyInstance) {
  app.get('/mine', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const [queueHistory, appointmentHistory] = await Promise.all([
        prisma.queueEntry.findMany({
          where: { customerId: req.authUser!.sub },
          include: {
            business: { select: { id: true, slug: true, name: true } },
            items: true,
            rating: true,
          },
          orderBy: { joinedAt: 'desc' },
          take: 50,
        }),
        prisma.appointment.findMany({
          where: { customerId: req.authUser!.sub },
          include: {
            business: { select: { id: true, slug: true, name: true } },
            rating: true,
          },
          orderBy: { dateTime: 'desc' },
          take: 50,
        }),
      ]);

      return reply.send({
        queueHistory: queueHistory.map((q) => ({ ...q, totalPrice: Number(q.totalPrice) })),
        appointmentHistory: appointmentHistory.map((a) => ({ ...a, finalPrice: Number(a.finalPrice) })),
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/ratings', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const input = createRatingSchema.parse(req.body);
      const rating = await prisma.$transaction(async (tx) => {
        const created = await tx.rating.create({
          data: {
            businessId: input.businessId,
            customerId: req.authUser!.sub,
            queueEntryId: input.queueEntryId ?? null,
            appointmentId: input.appointmentId ?? null,
            rating: input.rating,
            comment: input.comment ?? null,
          },
        });
        const agg = await tx.rating.aggregate({
          where: { businessId: input.businessId },
          _avg: { rating: true },
          _count: { rating: true },
        });
        await tx.business.update({
          where: { id: input.businessId },
          data: {
            ratingAverage: Number((agg._avg.rating ?? 0).toFixed(2)),
            ratingCount: agg._count.rating,
          },
        });
        return created;
      });
      return reply.status(201).send({ rating });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/ratings/:ratingId/reply', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { ratingId } = req.params as { ratingId: string };
      const existing = await prisma.rating.findUnique({ where: { id: ratingId } });
      if (!existing) throw new AppError(404, 'Değerlendirme bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);
      const input = replyRatingSchema.parse(req.body);
      const rating = await prisma.rating.update({
        where: { id: ratingId },
        data: { ownerReply: input.ownerReply, repliedAt: new Date() },
      });
      return reply.send({ rating });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
