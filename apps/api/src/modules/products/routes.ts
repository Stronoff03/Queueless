import type { FastifyInstance } from 'fastify';
import { createProductSchema, updateProductSchema } from '@queueless/shared';
import { prisma } from '../../lib/prisma.js';
import { AppError, handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';

export async function productRoutes(app: FastifyInstance) {
  app.get('/business/:businessId', async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      const includeAll = (req.query as { all?: string }).all === 'true';
      const products = await prisma.product.findMany({
        where: {
          businessId,
          ...(includeAll ? {} : { isAvailable: true, isOffSale: false }),
        },
        orderBy: [{ categoryTag: 'asc' }, { name: 'asc' }],
      });
      return reply.send({ products });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.post('/business/:businessId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const input = createProductSchema.parse(req.body);
      const product = await prisma.product.create({
        data: {
          businessId,
          name: input.name,
          description: input.description ?? null,
          price: input.price,
          cost: input.cost,
          durationMinutes: input.durationMinutes,
          trackStock: input.trackStock,
          stockQuantity: input.trackStock ? (input.stockQuantity ?? 0) : null,
          isAvailable: input.isAvailable,
          isOffSale: input.isOffSale,
          imageUrl: input.imageUrl ?? null,
          categoryTag: input.categoryTag ?? null,
        },
      });
      return reply.status(201).send({ product });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.patch('/:productId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { productId } = req.params as { productId: string };
      const existing = await prisma.product.findUnique({ where: { id: productId } });
      if (!existing) throw new AppError(404, 'Ürün/hizmet bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);

      const input = updateProductSchema.parse(req.body);
      const product = await prisma.product.update({
        where: { id: productId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.price !== undefined ? { price: input.price } : {}),
          ...(input.cost !== undefined ? { cost: input.cost } : {}),
          ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
          ...(input.trackStock !== undefined ? { trackStock: input.trackStock } : {}),
          ...(input.stockQuantity !== undefined ? { stockQuantity: input.stockQuantity } : {}),
          ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
          ...(input.isOffSale !== undefined ? { isOffSale: input.isOffSale } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.categoryTag !== undefined ? { categoryTag: input.categoryTag } : {}),
        },
      });
      return reply.send({ product });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  app.delete('/:productId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { productId } = req.params as { productId: string };
      const existing = await prisma.product.findUnique({ where: { id: productId } });
      if (!existing) throw new AppError(404, 'Ürün/hizmet bulunamadı');
      await assertBusinessOwnerOrAdmin(existing.businessId, req.authUser!.sub, req.authUser!.role);

      await prisma.product.delete({ where: { id: productId } });
      return reply.send({ ok: true });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
