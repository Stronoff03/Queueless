import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';

export async function notificationRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const [notifications, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: { recipientId: req.authUser!.sub },
          orderBy: { createdAt: 'desc' },
          take: 60,
        }),
        prisma.notification.count({
          where: { recipientId: req.authUser!.sub, isRead: false },
        }),
      ]);
      return reply.send({ notifications, unreadCount });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/:notificationId/read', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { notificationId } = req.params as { notificationId: string };
      await prisma.notification.updateMany({
        where: { id: notificationId, recipientId: req.authUser!.sub },
        data: { isRead: true },
      });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/read-all', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      await prisma.notification.updateMany({
        where: { recipientId: req.authUser!.sub, isRead: false },
        data: { isRead: true },
      });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
