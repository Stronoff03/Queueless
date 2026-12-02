import type { FastifyInstance } from 'fastify';
import { banChatCustomerSchema, sendChatMessageSchema } from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';
import { getIO } from '../../lib/socket.js';
import { createNotification } from '../../lib/notify.js';

export async function chatRoutes(app: FastifyInstance) {
  app.get('/conversations', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const userId = req.authUser!.sub;
      const conversations = await prisma.chatConversation.findMany({
        where: { OR: [{ customerId: userId }, { ownerId: userId }] },
        include: {
          business: { select: { id: true, name: true, slug: true } },
          customer: { select: { id: true, name: true } },
          owner: { select: { id: true, name: true } },
          messages: { take: 1, orderBy: { createdAt: 'desc' } },
        },
        orderBy: { lastMessageAt: 'desc' },
      });
      return reply.send({ conversations });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/business/:businessId/open', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const business = await prisma.business.findUnique({
        where: { id: businessId },
        include: { settings: true },
      });
      if (!business) throw new AppError(404, 'İşletme bulunamadı');
      if (business.settings && !business.settings.chatEnabled) {
        throw new AppError(403, 'Bu işletmede canlı sohbet kapalı');
      }
      const banned = await prisma.chatBan.findUnique({
        where: { businessId_customerId: { businessId, customerId: req.authUser!.sub } },
      });
      if (banned) throw new AppError(403, 'Bu işletmeyle sohbet erişiminiz kısıtlandı');

      const conversation = await prisma.chatConversation.upsert({
        where: { businessId_customerId: { businessId, customerId: req.authUser!.sub } },
        update: {},
        create: { businessId, customerId: req.authUser!.sub, ownerId: business.ownerId },
        include: { messages: { orderBy: { createdAt: 'asc' }, take: 100 } },
      });
      return reply.send({ conversation });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.get('/:conversationId/messages', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { conversationId } = req.params as { conversationId: string };
      const conv = await prisma.chatConversation.findUnique({ where: { id: conversationId } });
      if (!conv) throw new AppError(404, 'Sohbet bulunamadı');
      if (conv.customerId !== req.authUser!.sub && conv.ownerId !== req.authUser!.sub && req.authUser!.role !== 'ADMIN') {
        throw new AppError(403, 'Bu sohbete erişim yetkiniz yok');
      }
      const messages = await prisma.chatMessage.findMany({
        where: { conversationId },
        include: { sender: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      });
      return reply.send({ messages });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/:conversationId/messages', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { conversationId } = req.params as { conversationId: string };
      const conv = await prisma.chatConversation.findUnique({
        where: { id: conversationId },
        include: { business: true },
      });
      if (!conv) throw new AppError(404, 'Sohbet bulunamadı');
      if (conv.customerId !== req.authUser!.sub && conv.ownerId !== req.authUser!.sub) {
        throw new AppError(403, 'Bu sohbete mesaj gönderme yetkiniz yok');
      }
      if (conv.customerId === req.authUser!.sub) {
        const banned = await prisma.chatBan.findUnique({
          where: { businessId_customerId: { businessId: conv.businessId, customerId: req.authUser!.sub } },
        });
        if (banned) throw new AppError(403, 'Sohbet erişiminiz kısıtlandı');
      }

      const input = sendChatMessageSchema.parse(req.body);
      const msg = await prisma.chatMessage.create({
        data: {
          conversationId,
          senderId: req.authUser!.sub,
          senderRole: req.authUser!.role,
          message: input.message,
        },
        include: { sender: { select: { name: true } } },
      });
      await prisma.chatConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: msg.createdAt },
      });

      const payload = {
        id: msg.id,
        conversationId,
        senderId: msg.senderId,
        senderName: msg.sender.name,
        senderRole: msg.senderRole,
        message: msg.message,
        createdAt: msg.createdAt.toISOString(),
      };
      getIO()?.to(`chat:${conversationId}`).emit('chat:message', payload);

      const recipientId = conv.customerId === req.authUser!.sub ? conv.ownerId : conv.customerId;
      await createNotification({
        recipientId,
        title: `${conv.business.name} — Yeni mesaj`,
        body: input.message.slice(0, 120),
        type: 'chat_message',
        entityType: 'chat',
        entityId: conversationId,
      });

      return reply.status(201).send({ message: payload });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/business/:businessId/ban', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = banChatCustomerSchema.parse(req.body);
      const ban = await prisma.chatBan.upsert({
        where: { businessId_customerId: { businessId, customerId: input.customerId } },
        update: { reason: input.reason ?? null },
        create: { businessId, customerId: input.customerId, reason: input.reason ?? null },
      });
      return reply.status(201).send({ ban });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.delete('/business/:businessId/ban/:customerId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId, customerId } = req.params as { businessId: string; customerId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      await prisma.chatBan.deleteMany({ where: { businessId, customerId } });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
