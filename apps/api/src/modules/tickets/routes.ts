import type { FastifyInstance } from 'fastify';
import { createTicketSchema, replyTicketSchema } from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { notifyAdmins } from '../../lib/notify.js';
import { getIO } from '../../lib/socket.js';

export async function ticketRoutes(app: FastifyInstance) {
  app.post('/', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const input = createTicketSchema.parse(req.body);
      const ticket = await prisma.supportTicket.create({
        data: {
          userId: req.authUser!.sub,
          subject: input.subject,
          category: input.category,
          messages: {
            create: {
              senderId: req.authUser!.sub,
              isAdmin: false,
              message: input.message,
            },
          },
        },
        include: { messages: true },
      });

      await notifyAdmins({
        title: 'Yeni destek talebi',
        body: ticket.subject,
        type: 'ticket_created',
        entityType: 'ticket',
        entityId: ticket.id,
      });
      getIO()?.to('admin:panel').emit('ticket:update', {
        ticketId: ticket.id,
        status: ticket.status,
        updatedAt: ticket.updatedAt.toISOString(),
      });

      return reply.status(201).send({ ticket });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/mine', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const tickets = await prisma.supportTicket.findMany({
        where: { userId: req.authUser!.sub },
        orderBy: { updatedAt: 'desc' },
      });
      return reply.send({ tickets });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/:ticketId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { ticketId } = req.params as { ticketId: string };
      const ticket = await prisma.supportTicket.findUnique({
        where: { id: ticketId },
        include: {
          messages: {
            include: { sender: { select: { id: true, name: true, role: true } } },
            orderBy: { createdAt: 'asc' },
          },
        },
      });
      if (!ticket) throw new AppError(404, 'Destek talebi bulunamadı');
      if (ticket.userId !== req.authUser!.sub && req.authUser!.role !== 'ADMIN') {
        throw new AppError(403, 'Erişim yetkiniz yok');
      }
      return reply.send({ ticket });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/:ticketId/messages', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { ticketId } = req.params as { ticketId: string };
      const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
      if (!ticket) throw new AppError(404, 'Destek talebi bulunamadı');
      if (ticket.userId !== req.authUser!.sub && req.authUser!.role !== 'ADMIN') {
        throw new AppError(403, 'Erişim yetkiniz yok');
      }
      const input = replyTicketSchema.parse(req.body);
      const isAdmin = req.authUser!.role === 'ADMIN';
      const msg = await prisma.supportTicketMessage.create({
        data: {
          ticketId,
          senderId: req.authUser!.sub,
          isAdmin,
          message: input.message,
        },
      });
      const nextStatus = ticket.status === 'CLOSED' && !isAdmin ? 'OPEN' : isAdmin ? 'IN_PROGRESS' : ticket.status;
      await prisma.supportTicket.update({ where: { id: ticketId }, data: { status: nextStatus } });

      getIO()?.to(`user:${ticket.userId}`).emit('ticket:update', {
        ticketId,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      getIO()?.to('admin:panel').emit('ticket:update', {
        ticketId,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });

      return reply.status(201).send({ message: msg, status: nextStatus });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
