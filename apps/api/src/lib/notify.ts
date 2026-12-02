import { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';
import { getIO } from './socket.js';

export async function createNotification(input: {
  recipientId: string;
  title: string;
  body: string;
  type?: string;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
}) {
  const user = await prisma.user.findUnique({
    where: { id: input.recipientId },
    select: { notificationsEnabled: true },
  });
  if (!user || !user.notificationsEnabled) return null;

  const notification = await prisma.notification.create({
    data: {
      recipientId: input.recipientId,
      title: input.title,
      body: input.body,
      type: input.type ?? 'general',
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? Prisma.JsonNull,
    },
  });

  getIO()?.to(`user:${input.recipientId}`).emit('notification:new', {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    type: notification.type,
    entityType: notification.entityType,
    entityId: notification.entityId,
    isRead: notification.isRead,
    createdAt: notification.createdAt.toISOString(),
  });

  return notification;
}

export async function notifyAdmins(input: {
  title: string;
  body: string;
  type: string;
  entityType?: string;
  entityId?: string;
}) {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN', isActive: true },
    select: { id: true },
  });
  await Promise.all(
    admins.map((admin) =>
      createNotification({
        recipientId: admin.id,
        title: input.title,
        body: input.body,
        type: input.type,
        entityType: input.entityType,
        entityId: input.entityId,
      }),
    ),
  );
}
