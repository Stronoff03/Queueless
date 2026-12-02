import {
  calculateDynamicEta,
  computeEmaServiceSeconds,
  formatTicketCode,
  haversineDistanceMeters,
  type JoinQueueInput,
  type QueuePriority,
  type QueueSnapshotEntry,
  type QueueSnapshotPayload,
} from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { sha256 } from '../../lib/crypto.js';
import { signGuestToken } from '../../lib/jwt.js';
import { getIO } from '../../lib/socket.js';
import { createNotification } from '../../lib/notify.js';

const PRIORITY_WEIGHT: Record<QueuePriority, number> = {
  URGENT: 0,
  VIP: 1,
  NORMAL: 2,
};

export async function buildQueueSnapshot(businessId: string): Promise<QueueSnapshotPayload> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: {
      settings: true,
      queue: true,
      counters: { where: { isActive: true } },
    },
  });
  if (!business || !business.queue) {
    throw new AppError(404, 'İşletme sırası bulunamadı', 'QUEUE_NOT_FOUND');
  }

  const activeEntries = await prisma.queueEntry.findMany({
    where: {
      businessId,
      status: { in: ['WAITING', 'CALLED', 'SERVING'] },
    },
    include: {
      customer: { select: { name: true } },
      counter: { select: { name: true } },
      items: true,
    },
    orderBy: [{ position: 'asc' }, { joinedAt: 'asc' }],
  });

  // Sort serving/called first, then waiting by priority + position
  const sorted = [...activeEntries].sort((a, b) => {
    const isActiveA = a.status === 'SERVING' || a.status === 'CALLED' ? 0 : 1;
    const isActiveB = b.status === 'SERVING' || b.status === 'CALLED' ? 0 : 1;
    if (isActiveA !== isActiveB) return isActiveA - isActiveB;
    if (isActiveA === 1) {
      const pw = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      if (pw !== 0) return pw;
    }
    return a.position - b.position;
  });

  // Fetch recent completed service durations (last 7 days) for EMA
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const recentDone = await prisma.queueEntry.findMany({
    where: {
      businessId,
      status: 'COMPLETED',
      serviceDurationSeconds: { not: null },
      completedAt: { gte: sevenDaysAgo },
    },
    select: { serviceDurationSeconds: true },
    orderBy: { completedAt: 'asc' },
    take: 40,
  });

  const historicalDurations = recentDone
    .map((r) => r.serviceDurationSeconds)
    .filter((v): v is number => v !== null);

  const defaultServiceSeconds = (business.settings?.defaultServiceMinutes ?? 8) * 60;
  const activeCounterCount = Math.max(1, business.counters.length);
  const avgServiceSeconds = computeEmaServiceSeconds(historicalDurations, defaultServiceSeconds);

  const etaInputs = sorted.map((e) => ({
    id: e.id,
    status: e.status,
    priority: e.priority,
    estimatedDurationMinutes: e.estimatedDurationMin,
    startedAt: e.startedAt,
  }));

  const entries: QueueSnapshotEntry[] = sorted.map((entry, idx) => {
    const ahead = entry.status === 'WAITING' ? etaInputs.slice(0, idx) : [];
    const eta = calculateDynamicEta(ahead, {
      defaultServiceSeconds,
      historicalDurationsSeconds: historicalDurations,
      activeCounterCount,
      isPaused: business.queue!.isPaused,
    });
    const itemSummary =
      entry.items.length > 0
        ? entry.items.map((it) => `${it.quantity}x ${it.productNameSnapshot}`).join(', ')
        : null;

    return {
      id: entry.id,
      ticketCode: entry.ticketCode,
      customerId: entry.customerId,
      customerName: entry.customer?.name ?? entry.guestName ?? 'Misafir',
      priority: entry.priority,
      status: entry.status,
      position: entry.position,
      counterId: entry.counterId,
      counterName: entry.counter?.name ?? null,
      estimatedWaitSeconds: eta.estimatedWaitSeconds,
      itemSummary,
      totalPrice: Number(entry.totalPrice),
      arrivalConfirmedAt: entry.arrivalConfirmedAt?.toISOString() ?? null,
      joinedAt: entry.joinedAt.toISOString(),
      calledAt: entry.calledAt?.toISOString() ?? null,
      startedAt: entry.startedAt?.toISOString() ?? null,
    };
  });

  return {
    businessId: business.id,
    businessSlug: business.slug,
    businessName: business.name,
    isOpen: business.queue.isOpen,
    isPaused: business.queue.isPaused,
    waitingCount: entries.filter((e) => e.status === 'WAITING').length,
    servingCount: entries.filter((e) => e.status === 'CALLED' || e.status === 'SERVING').length,
    avgServiceSeconds,
    entries,
    updatedAt: new Date().toISOString(),
  };
}

export async function broadcastQueueSnapshot(businessId: string) {
  const snapshot = await buildQueueSnapshot(businessId);
  const io = getIO();
  if (io) {
    io.to(`business:${businessId}`).emit('queue:snapshot', snapshot);
    io.to(`kiosk:${businessId}`).emit('queue:snapshot', snapshot);
  }
  return snapshot;
}

export async function joinQueueAtomic(params: {
  businessId: string;
  customerId?: string;
  guestName?: string;
  guestPhone?: string;
  input: JoinQueueInput;
}) {
  const today = new Date().toISOString().slice(0, 10);

  const result = await prisma.$transaction(async (tx) => {
    const business = await tx.business.findUnique({
      where: { id: params.businessId },
      include: { queue: true, settings: true },
    });
    if (!business || !business.isActive || business.approvalStatus !== 'APPROVED') {
      throw new AppError(404, 'İşletme aktif değil veya bulunamadı');
    }
    if (!business.queue || !business.queue.isOpen) {
      throw new AppError(400, 'Bu işletmenin sırası şu an kapalı', 'QUEUE_CLOSED');
    }

    if (params.customerId) {
      const dup = await tx.queueEntry.findFirst({
        where: {
          businessId: business.id,
          customerId: params.customerId,
          status: { in: ['WAITING', 'CALLED', 'SERVING'] },
        },
      });
      if (dup) {
        throw new AppError(409, 'Bu işletmede zaten aktif bir sıranız var', 'ALREADY_IN_QUEUE');
      }
    }

    const activeCount = await tx.queueEntry.count({
      where: { businessId: business.id, status: { in: ['WAITING', 'CALLED', 'SERVING'] } },
    });
    if (business.settings?.maxQueueCapacity && activeCount >= business.settings.maxQueueCapacity) {
      throw new AppError(409, 'Sıra kapasitesi şu an dolu', 'QUEUE_FULL');
    }

    // Validate products & atomically decrement tracked stock
    let baseTotalPrice = 0;
    let baseTotalCost = 0;
    let totalDurationMin = 0;
    const itemCreates: Array<{
      productId: string;
      productNameSnapshot: string;
      unitPrice: number;
      unitCost: number;
      durationMinutes: number;
      quantity: number;
    }> = [];

    if (params.input.items.length > 0) {
      const ids = [...new Set(params.input.items.map((i) => i.productId))];
      const products = await tx.product.findMany({
        where: { businessId: business.id, id: { in: ids } },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      for (const reqItem of params.input.items) {
        const prod = productMap.get(reqItem.productId);
        if (!prod || !prod.isAvailable || prod.isOffSale) {
          throw new AppError(400, 'Seçilen ürün/hizmet şu an mevcut değil');
        }
        if (prod.trackStock) {
          const updated = await tx.product.updateMany({
            where: { id: prod.id, stockQuantity: { gte: reqItem.quantity } },
            data: { stockQuantity: { decrement: reqItem.quantity } },
          });
          if (updated.count === 0) {
            throw new AppError(409, `"${prod.name}" için yeterli stok kalmadı`, 'OUT_OF_STOCK');
          }
        }
        const unitPrice = Number(prod.price);
        const unitCost = Number(prod.cost);
        baseTotalPrice += unitPrice * reqItem.quantity;
        baseTotalCost += unitCost * reqItem.quantity;
        totalDurationMin += prod.durationMinutes * reqItem.quantity;
        itemCreates.push({
          productId: prod.id,
          productNameSnapshot: prod.name,
          unitPrice,
          unitCost,
          durationMinutes: prod.durationMinutes,
          quantity: reqItem.quantity,
        });
      }
    }

    // Atomic coupon redemption
    let discountCode: string | null = null;
    let discountAmount = 0;
    if (params.input.discountCode) {
      if (baseTotalPrice <= 0) {
        throw new AppError(400, 'Kupon kullanmak için önce ürün/hizmet seçin');
      }
      const disc = await tx.discount.findFirst({
        where: {
          businessId: business.id,
          code: params.input.discountCode,
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      });
      if (!disc || baseTotalPrice < Number(disc.minOrderAmount)) {
        throw new AppError(400, 'Kupon geçersiz veya minimum sepet tutarı sağlanmıyor', 'INVALID_COUPON');
      }
      const redeemed = await tx.discount.updateMany({
        where: { id: disc.id, usedCount: { lt: disc.maxUsageCount } },
        data: { usedCount: { increment: 1 } },
      });
      if (redeemed.count === 0) {
        throw new AppError(409, 'Bu kuponun kullanım limiti doldu', 'COUPON_EXHAUSTED');
      }
      discountCode = disc.code;
      discountAmount =
        disc.type === 'PERCENTAGE'
          ? Number(((baseTotalPrice * Number(disc.value)) / 100).toFixed(2))
          : Math.min(Number(disc.value), baseTotalPrice);
    }

    const finalPrice = Number(Math.max(0, baseTotalPrice - discountAmount).toFixed(2));

    // Daily sequential ticket code generation (A-001, A-002...)
    const isNewDay = business.queue.lastResetDate !== today;
    const updatedQueue = await tx.queue.update({
      where: { id: business.queue.id },
      data: {
        dailySequence: isNewDay ? 1 : { increment: 1 },
        lastResetDate: today,
      },
    });
    const ticketCode = formatTicketCode(updatedQueue.dailySequence, 'A');

    const lastPos = await tx.queueEntry.aggregate({
      where: { businessId: business.id, status: { in: ['WAITING', 'CALLED', 'SERVING'] } },
      _max: { position: true },
    });
    const nextPosition = (lastPos._max.position ?? 0) + 1;

    const entry = await tx.queueEntry.create({
      data: {
        queueId: business.queue.id,
        businessId: business.id,
        customerId: params.customerId ?? null,
        ticketCode,
        guestName: params.guestName ?? null,
        guestPhone: params.guestPhone ?? null,
        position: nextPosition,
        estimatedDurationMin: totalDurationMin || (business.settings?.defaultServiceMinutes ?? 8),
        totalPrice: finalPrice,
        totalCost: Number(baseTotalCost.toFixed(2)),
        discountCode,
        discountAmount,
        paymentMethod: params.input.paymentMethod,
        notes: params.input.notes ?? null,
        items: { create: itemCreates },
      },
      include: { items: true },
    });

    let guestToken: string | null = null;
    if (!params.customerId) {
      guestToken = signGuestToken({
        kind: 'guest_queue',
        entryId: entry.id,
        businessId: business.id,
      });
      await tx.queueEntry.update({
        where: { id: entry.id },
        data: { guestTokenHash: sha256(guestToken) },
      });
    }

    return { entry, guestToken, ownerId: business.ownerId, businessName: business.name };
  });

  await createNotification({
    recipientId: result.ownerId,
    title: 'Yeni sıra kaydı',
    body: `${result.entry.ticketCode} numaralı bilet sıraya katıldı.`,
    type: 'queue_joined',
    entityType: 'queue_entry',
    entityId: result.entry.id,
  });

  const snapshot = await broadcastQueueSnapshot(params.businessId);
  return {
    entry: result.entry,
    guestToken: result.guestToken,
    snapshot,
  };
}

export async function cancelQueueEntryAtomic(entryId: string, actor: { userId?: string; role?: string; guestEntryId?: string }) {
  const entry = await prisma.$transaction(async (tx) => {
    const existing = await tx.queueEntry.findUnique({
      where: { id: entryId },
      include: { items: true, business: true },
    });
    if (!existing) throw new AppError(404, 'Sıra kaydı bulunamadı');

    const isOwnerOrAdmin =
      actor.role === 'ADMIN' || (actor.userId && existing.business.ownerId === actor.userId);
    const isCustomer = actor.userId && existing.customerId === actor.userId;
    const isGuestOwner = actor.guestEntryId && actor.guestEntryId === existing.id;

    if (!isOwnerOrAdmin && !isCustomer && !isGuestOwner) {
      throw new AppError(403, 'Bu bileti iptal etme yetkiniz yok');
    }
    if (!['WAITING', 'CALLED', 'SERVING'].includes(existing.status)) {
      throw new AppError(400, 'Bu bilet zaten sonlandırılmış');
    }

    // Restore tracked stock atomically
    for (const item of existing.items) {
      if (!item.productId) continue;
      await tx.product.updateMany({
        where: { id: item.productId, trackStock: true },
        data: { stockQuantity: { increment: item.quantity } },
      });
    }

    return tx.queueEntry.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED', completedAt: new Date() },
    });
  });

  const snapshot = await broadcastQueueSnapshot(entry.businessId);
  return { entry, snapshot };
}

export async function confirmArrival(entryId: string, coords?: { latitude?: number; longitude?: number }) {
  const entry = await prisma.queueEntry.findUnique({
    where: { id: entryId },
    include: { business: { include: { settings: true } } },
  });
  if (!entry) throw new AppError(404, 'Bilet bulunamadı');

  let distanceMeters: number | null = null;
  if (
    coords?.latitude !== undefined &&
    coords?.longitude !== undefined &&
    entry.business.latitude !== null &&
    entry.business.longitude !== null
  ) {
    distanceMeters = haversineDistanceMeters(
      coords.latitude,
      coords.longitude,
      entry.business.latitude,
      entry.business.longitude,
    );
    if (
      entry.business.settings?.geofenceCheckinEnabled &&
      distanceMeters > entry.business.settings.geofenceRadiusMeters
    ) {
      throw new AppError(
        400,
        `İşletmeye ${distanceMeters}m uzaktasınız. Konum doğrulaması için en fazla ${entry.business.settings.geofenceRadiusMeters}m yakında olmalısınız.`,
        'OUT_OF_GEOFENCE',
      );
    }
  }

  const updated = await prisma.queueEntry.update({
    where: { id: entry.id },
    data: { arrivalConfirmedAt: new Date(), arrivalDistanceMeters: distanceMeters },
  });

  const snapshot = await broadcastQueueSnapshot(entry.businessId);
  return { entry: updated, snapshot };
}
