import type { FastifyInstance } from 'fastify';
import {
  createAppointmentSchema,
  generateSlotsSchema,
  guestCreateAppointmentSchema,
  updateAppointmentStatusSchema,
} from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { sha256 } from '../../lib/crypto.js';
import { signGuestToken } from '../../lib/jwt.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';
import { getIO } from '../../lib/socket.js';
import { createNotification } from '../../lib/notify.js';

async function bookAppointmentAtomic(params: {
  businessId: string;
  slotId: string;
  customerId?: string;
  guestName?: string;
  guestPhone?: string;
  productId?: string;
  serviceName?: string;
  notes?: string;
  discountCode?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const business = await tx.business.findUnique({ where: { id: params.businessId } });
    if (!business || !business.isActive || business.approvalStatus !== 'APPROVED') {
      throw new AppError(404, 'İşletme bulunamadı veya aktif değil');
    }
    if (business.serviceMode === 'QUEUE') {
      throw new AppError(400, 'Bu işletme yalnızca canlı sıra ile hizmet veriyor', 'APPOINTMENTS_DISABLED');
    }

    // Atomically lock and claim the time slot
    const claimed = await tx.timeSlot.updateMany({
      where: { id: params.slotId, businessId: business.id, isBooked: false },
      data: { isBooked: true },
    });
    if (claimed.count === 0) {
      throw new AppError(409, 'Bu randevu saati artık müsait değil', 'SLOT_TAKEN');
    }
    const slot = await tx.timeSlot.findUniqueOrThrow({ where: { id: params.slotId } });

    let serviceName = params.serviceName ?? 'Genel Randevu';
    let basePrice = 0;
    if (params.productId) {
      const prod = await tx.product.findFirst({
        where: { id: params.productId, businessId: business.id, isAvailable: true, isOffSale: false },
      });
      if (!prod) throw new AppError(400, 'Seçilen hizmet bulunamadı');
      serviceName = prod.name;
      basePrice = Number(prod.price);
    }

    let discountCode: string | null = null;
    let discountAmount = 0;
    if (params.discountCode && basePrice > 0) {
      const disc = await tx.discount.findFirst({
        where: {
          businessId: business.id,
          code: params.discountCode,
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      });
      if (disc && basePrice >= Number(disc.minOrderAmount)) {
        const redeemed = await tx.discount.updateMany({
          where: { id: disc.id, usedCount: { lt: disc.maxUsageCount } },
          data: { usedCount: { increment: 1 } },
        });
        if (redeemed.count > 0) {
          discountCode = disc.code;
          discountAmount =
            disc.type === 'PERCENTAGE'
              ? Number(((basePrice * Number(disc.value)) / 100).toFixed(2))
              : Math.min(Number(disc.value), basePrice);
        }
      }
    }

    const finalPrice = Number(Math.max(0, basePrice - discountAmount).toFixed(2));
    const appointment = await tx.appointment.create({
      data: {
        businessId: business.id,
        customerId: params.customerId ?? null,
        slotId: slot.id,
        guestName: params.guestName ?? null,
        guestPhone: params.guestPhone ?? null,
        dateTime: slot.startTime,
        serviceName,
        notes: params.notes ?? null,
        discountCode,
        discountAmount,
        finalPrice,
      },
      include: { business: { select: { id: true, name: true, slug: true, ownerId: true } } },
    });

    let guestToken: string | null = null;
    if (!params.customerId) {
      guestToken = signGuestToken({
        kind: 'guest_appointment',
        entryId: appointment.id,
        businessId: business.id,
      });
      await tx.appointment.update({
        where: { id: appointment.id },
        data: { guestTokenHash: sha256(guestToken) },
      });
    }

    return { appointment, guestToken };
  });
}

export async function appointmentRoutes(app: FastifyInstance) {
  // Public available slots for a business
  app.get('/business/:businessId/slots', async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const dateStr = (req.query as { date?: string }).date;
      const whereDate = dateStr
        ? {
            gte: new Date(`${dateStr}T00:00:00.000Z`),
            lt: new Date(`${dateStr}T23:59:59.999Z`),
          }
        : { gte: new Date() };

      const slots = await prisma.timeSlot.findMany({
        where: { businessId, startTime: whereDate },
        include: { counter: { select: { id: true, name: true } } },
        orderBy: { startTime: 'asc' },
      });
      return reply.send({ slots });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Owner: bulk generate slots for a date
  app.post('/business/:businessId/slots/generate', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = generateSlotsSchema.parse(req.body);
      if (input.endHour <= input.startHour) {
        throw new AppError(400, 'Bitiş saati başlangıç saatinden büyük olmalıdır');
      }

      const toCreate: Array<{ businessId: string; counterId: string | null; startTime: Date; endTime: Date }> = [];
      let cursor = new Date(`${input.date}T${String(input.startHour).padStart(2, '0')}:00:00.000Z`);
      const end = new Date(`${input.date}T${String(input.endHour).padStart(2, '0')}:00:00.000Z`);

      while (cursor.getTime() + input.slotMinutes * 60_000 <= end.getTime()) {
        const slotEnd = new Date(cursor.getTime() + input.slotMinutes * 60_000);
        toCreate.push({
          businessId,
          counterId: input.counterId ?? null,
          startTime: new Date(cursor),
          endTime: slotEnd,
        });
        cursor = slotEnd;
      }

      await prisma.timeSlot.createMany({ data: toCreate });
      return reply.status(201).send({ createdCount: toCreate.length });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Customer book appointment
  app.post('/', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const input = createAppointmentSchema.parse(req.body);
      const res = await bookAppointmentAtomic({
        ...input,
        customerId: req.authUser!.sub,
      });

      await createNotification({
        recipientId: res.appointment.business.ownerId,
        title: 'Yeni randevu talebi',
        body: `${res.appointment.serviceName} için yeni randevu oluşturuldu.`,
        type: 'appointment_created',
        entityType: 'appointment',
        entityId: res.appointment.id,
      });
      getIO()?.to(`business:${input.businessId}`).emit('appointment:update', {
        businessId: input.businessId,
        appointmentId: res.appointment.id,
        status: res.appointment.status,
      });

      return reply.status(201).send(res);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Guest QR book appointment
  app.post('/guest', async (req, reply) => {
    try {
      const input = guestCreateAppointmentSchema.parse(req.body);
      const res = await bookAppointmentAtomic(input);

      await createNotification({
        recipientId: res.appointment.business.ownerId,
        title: 'Yeni misafir randevusu',
        body: `${input.guestName} — ${res.appointment.serviceName}`,
        type: 'appointment_created',
        entityType: 'appointment',
        entityId: res.appointment.id,
      });
      getIO()?.to(`business:${input.businessId}`).emit('appointment:update', {
        businessId: input.businessId,
        appointmentId: res.appointment.id,
        status: res.appointment.status,
      });

      return reply.status(201).send(res);
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Customer's own appointments
  app.get('/mine', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const appointments = await prisma.appointment.findMany({
        where: { customerId: req.authUser!.sub },
        include: {
          business: { select: { id: true, slug: true, name: true, address: true } },
          rating: true,
        },
        orderBy: { dateTime: 'desc' },
      });
      return reply.send({
        appointments: appointments.map((a) => ({ ...a, finalPrice: Number(a.finalPrice) })),
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Business owner's appointments
  app.get('/business/:businessId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const appointments = await prisma.appointment.findMany({
        where: { businessId },
        include: { customer: { select: { id: true, name: true, phone: true } } },
        orderBy: { dateTime: 'asc' },
      });
      return reply.send({
        appointments: appointments.map((a) => ({ ...a, finalPrice: Number(a.finalPrice) })),
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // Update appointment status (confirm / complete / cancel / no-show)
  app.patch('/:appointmentId/status', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { appointmentId } = req.params as { appointmentId: string };
      const existing = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { business: true },
      });
      if (!existing) throw new AppError(404, 'Randevu bulunamadı');

      const input = updateAppointmentStatusSchema.parse(req.body);
      const isOwnerOrAdmin =
        req.authUser!.role === 'ADMIN' || existing.business.ownerId === req.authUser!.sub;
      const isCustomerCancelling =
        existing.customerId === req.authUser!.sub && input.status === 'CANCELLED';

      if (!isOwnerOrAdmin && !isCustomerCancelling) {
        throw new AppError(403, 'Bu randevuyu güncelleme yetkiniz yok');
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (input.status === 'CANCELLED' && existing.slotId) {
          await tx.timeSlot.update({
            where: { id: existing.slotId },
            data: { isBooked: false },
          });
        }
        return tx.appointment.update({
          where: { id: existing.id },
          data: { status: input.status },
        });
      });

      if (existing.customerId) {
        const statusTr: Record<string, string> = {
          PENDING: 'Onay bekliyor',
          CONFIRMED: 'Onaylandı',
          COMPLETED: 'Tamamlandı',
          CANCELLED: 'İptal edildi',
          NO_SHOW: 'Gelmedi olarak işaretlendi',
        };
        await createNotification({
          recipientId: existing.customerId,
          title: 'Randevu durumu güncellendi',
          body: `${existing.business.name} randevunuz: ${statusTr[input.status] ?? input.status}`,
          type: 'appointment_status',
          entityType: 'appointment',
          entityId: existing.id,
        });
      }
      getIO()?.to(`business:${existing.businessId}`).emit('appointment:update', {
        businessId: existing.businessId,
        appointmentId: existing.id,
        status: updated.status,
      });

      return reply.send({ appointment: updated });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
