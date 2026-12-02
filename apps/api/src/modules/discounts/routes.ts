import type { FastifyInstance } from 'fastify';
import { createDiscountSchema, validateDiscountSchema } from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';

export async function discountRoutes(app: FastifyInstance) {
  app.get('/business/:businessId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const discounts = await prisma.discount.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
      });
      return reply.send({ discounts });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/business/:businessId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = createDiscountSchema.parse(req.body);
      const discount = await prisma.discount.create({
        data: {
          businessId,
          code: input.code,
          type: input.type,
          value: input.value,
          minOrderAmount: input.minOrderAmount,
          maxUsageCount: input.maxUsageCount,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        },
      });
      return reply.status(201).send({ discount });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.delete('/:discountId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { discountId } = req.params as { discountId: string };
      const existing = await prisma.discount.findUnique({ where: { id: discountId } });
      if (!existing) throw new AppError(404, 'Kupon bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);
      await prisma.discount.delete({ where: { id: discountId } });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/business/:businessId/validate', async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const input = validateDiscountSchema.parse(req.body);
      const disc = await prisma.discount.findFirst({
        where: {
          businessId,
          code: input.code,
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      });
      if (!disc || disc.usedCount >= disc.maxUsageCount) {
        throw new AppError(400, 'Kupon geçersiz veya kullanım limiti dolmuş');
      }
      if (input.orderAmount < Number(disc.minOrderAmount)) {
        throw new AppError(400, `Minimum sepet tutarı ₺${Number(disc.minOrderAmount).toFixed(2)}`);
      }
      const discountAmount =
        disc.type === 'PERCENTAGE'
          ? Number(((input.orderAmount * Number(disc.value)) / 100).toFixed(2))
          : Math.min(Number(disc.value), input.orderAmount);
      return reply.send({
        valid: true,
        code: disc.code,
        discountAmount,
        finalAmount: Number(Math.max(0, input.orderAmount - discountAmount).toFixed(2)),
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
