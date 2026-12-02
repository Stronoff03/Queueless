import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@queueless/shared';
import { corsOrigins, env } from '../config/env.js';
import { verifyAccessToken, verifyGuestToken, verifyKioskToken } from './jwt.js';
import { prisma } from './prisma.js';
import { sha256 } from './crypto.js';

export interface SocketData {
  userId?: string;
  role?: 'CUSTOMER' | 'BUSINESS_OWNER' | 'ADMIN';
  guestEntryId?: string;
  guestBusinessId?: string;
  kioskDeviceId?: string;
  kioskBusinessId?: string;
}

export type TypedIOServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

let ioInstance: TypedIOServer | null = null;

export function getIO(): TypedIOServer | null {
  return ioInstance;
}

export async function initSocketServer(httpServer: HttpServer): Promise<TypedIOServer> {
  const io: TypedIOServer = new Server(httpServer, {
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  });

  // Optional Redis adapter for horizontal scaling when REDIS_URL is available
  if (env.REDIS_URL && env.NODE_ENV !== 'test') {
    let pubClient: import('ioredis').Redis | null = null;
    let subClient: import('ioredis').Redis | null = null;
    try {
      const [{ createAdapter }, { Redis }] = await Promise.all([
        import('@socket.io/redis-adapter'),
        import('ioredis'),
      ]);
      const opts = {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 1500,
        retryStrategy: () => null,
      };
      pubClient = new Redis(env.REDIS_URL, opts);
      subClient = new Redis(env.REDIS_URL, opts);
      pubClient.on('error', () => {});
      subClient.on('error', () => {});
      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      console.log('Socket.IO Redis adapter attached');
    } catch {
      pubClient?.disconnect();
      subClient?.disconnect();
      console.warn('Redis unavailable — Socket.IO running in single-node memory mode');
    }
  }

  // Mandatory authentication & identity resolution at handshake
  io.use(async (socket, next) => {
    const auth = socket.handshake.auth as {
      accessToken?: string;
      guestToken?: string;
      kioskToken?: string;
    };

    try {
      if (auth?.accessToken) {
        const decoded = verifyAccessToken(auth.accessToken);
        socket.data.userId = decoded.sub;
        socket.data.role = decoded.role;
        return next();
      }

      if (auth?.guestToken) {
        const decoded = verifyGuestToken(auth.guestToken);
        socket.data.guestEntryId = decoded.entryId;
        socket.data.guestBusinessId = decoded.businessId;
        return next();
      }

      if (auth?.kioskToken) {
        const decoded = verifyKioskToken(auth.kioskToken);
        const device = await prisma.kioskDevice.findFirst({
          where: {
            id: decoded.deviceId,
            businessId: decoded.businessId,
            deviceTokenHash: sha256(auth.kioskToken),
            revokedAt: null,
          },
          include: { business: { include: { settings: true } } },
        });
        if (!device || !device.business.settings?.kioskEnabled) {
          return next(new Error('KIOSK_UNAUTHORIZED'));
        }
        socket.data.kioskDeviceId = device.id;
        socket.data.kioskBusinessId = device.businessId;
        return next();
      }

      // Public read-only listeners (for browsing live queue count on /b/[slug])
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    // Auto-join verified personal rooms — impossible to spoof another user
    if (socket.data.userId) {
      socket.join(`user:${socket.data.userId}`);
    }
    if (socket.data.guestEntryId) {
      socket.join(`guest:${socket.data.guestEntryId}`);
    }
    if (socket.data.kioskBusinessId) {
      socket.join(`kiosk:${socket.data.kioskBusinessId}`);
    }

    socket.on('join:business', (businessId, ack) => {
      if (!businessId || typeof businessId !== 'string') {
        ack?.({ ok: false, error: 'INVALID_BUSINESS_ID' });
        return;
      }
      socket.join(`business:${businessId}`);
      ack?.({ ok: true });
    });

    socket.on('leave:business', (businessId) => {
      if (businessId) socket.leave(`business:${businessId}`);
    });

    socket.on('join:kiosk', async (businessId, ack) => {
      try {
        const business = await prisma.business.findUnique({
          where: { id: businessId },
          include: { settings: true },
        });
        if (!business || !business.settings?.kioskEnabled) {
          ack?.({ ok: false, error: 'KIOSK_DISABLED' });
          return;
        }
        const isPairedDevice = socket.data.kioskBusinessId === businessId;
        const isOwnerOrAdmin =
          socket.data.role === 'ADMIN' ||
          (socket.data.userId && business.ownerId === socket.data.userId);
        if (!isPairedDevice && !isOwnerOrAdmin) {
          ack?.({ ok: false, error: 'FORBIDDEN' });
          return;
        }
        socket.join(`kiosk:${businessId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'INTERNAL_ERROR' });
      }
    });

    socket.on('join:chat', async (conversationId, ack) => {
      if (!socket.data.userId) {
        ack?.({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }
      const conv = await prisma.chatConversation.findUnique({ where: { id: conversationId } });
      if (!conv || (conv.customerId !== socket.data.userId && conv.ownerId !== socket.data.userId && socket.data.role !== 'ADMIN')) {
        ack?.({ ok: false, error: 'FORBIDDEN' });
        return;
      }
      socket.join(`chat:${conversationId}`);
      ack?.({ ok: true });
    });

    socket.on('leave:chat', (conversationId) => {
      if (conversationId) socket.leave(`chat:${conversationId}`);
    });

    socket.on('join:admin', (ack) => {
      if (socket.data.role !== 'ADMIN') {
        ack?.({ ok: false, error: 'FORBIDDEN' });
        return;
      }
      socket.join('admin:panel');
      ack?.({ ok: true });
    });
  });

  ioInstance = io;
  return io;
}
