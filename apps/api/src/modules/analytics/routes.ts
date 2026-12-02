import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { handleRouteError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { assertBusinessOwnerOrAdmin } from '../businesses/routes.js';

export async function analyticsRoutes(app: FastifyInstance) {
  app.get('/business/:businessId', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const days = Math.min(90, Math.max(1, Number((req.query as { days?: string }).days ?? 30)));
      const since = new Date(Date.now() - days * 86_400_000);

      const [entries, appointments] = await Promise.all([
        prisma.queueEntry.findMany({
          where: { businessId, joinedAt: { gte: since } },
          include: { items: true },
        }),
        prisma.appointment.findMany({
          where: { businessId, createdAt: { gte: since } },
        }),
      ]);

      const completed = entries.filter((e) => e.status === 'COMPLETED');
      const noShows = entries.filter((e) => e.status === 'NO_SHOW');
      const cancelled = entries.filter((e) => e.status === 'CANCELLED');

      const queueRevenue = completed.reduce((s, e) => s + Number(e.totalPrice), 0);
      const queueCost = completed.reduce((s, e) => s + Number(e.totalCost), 0);
      const apptRevenue = appointments
        .filter((a) => a.status === 'COMPLETED')
        .reduce((s, a) => s + Number(a.finalPrice), 0);

      const totalRevenue = Number((queueRevenue + apptRevenue).toFixed(2));
      const totalCost = Number(queueCost.toFixed(2));
      const netProfit = Number((totalRevenue - totalCost).toFixed(2));

      const durations = completed
        .map((e) => e.serviceDurationSeconds)
        .filter((v): v is number => v !== null && v > 0);
      const avgServiceSeconds =
        durations.length > 0
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : 0;

      const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
      for (const e of entries) {
        const h = e.joinedAt.getHours();
        hourlyCounts[h]!.count += 1;
      }

      const productTotals = new Map<string, { name: string; quantity: number; revenue: number; profit: number }>();
      for (const e of completed) {
        for (const it of e.items) {
          const cur = productTotals.get(it.productNameSnapshot) ?? {
            name: it.productNameSnapshot,
            quantity: 0,
            revenue: 0,
            profit: 0,
          };
          cur.quantity += it.quantity;
          cur.revenue += Number(it.unitPrice) * it.quantity;
          cur.profit += (Number(it.unitPrice) - Number(it.unitCost)) * it.quantity;
          productTotals.set(it.productNameSnapshot, cur);
        }
      }

      const topProducts = [...productTotals.values()]
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 8)
        .map((p) => ({
          ...p,
          revenue: Number(p.revenue.toFixed(2)),
          profit: Number(p.profit.toFixed(2)),
        }));

      return reply.send({
        periodDays: days,
        summary: {
          totalQueueEntries: entries.length,
          completedCount: completed.length,
          noShowCount: noShows.length,
          cancelledCount: cancelled.length,
          noShowRate: entries.length > 0 ? Number(((noShows.length / entries.length) * 100).toFixed(1)) : 0,
          avgServiceSeconds,
          totalRevenue,
          totalCost,
          netProfit,
          appointmentsTotal: appointments.length,
        },
        hourlyHeatmap: hourlyCounts,
        topProducts,
      });
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });

  // CSV Export of completed entries
  app.get('/business/:businessId/export.csv', { preHandler: [requireAuth] }, async (req, reply) => {
    try {
      const { businessId } = req.params as { businessId: string };
      await assertBusinessOwnerOrAdmin(businessId, req.authUser!.sub, req.authUser!.role);
      const entries = await prisma.queueEntry.findMany({
        where: { businessId },
        orderBy: { joinedAt: 'desc' },
        take: 1000,
      });

      const header = 'ticket_code,status,priority,total_price,total_cost,service_duration_sec,joined_at,completed_at';
      const rows = entries.map((e) =>
        [
          e.ticketCode,
          e.status,
          e.priority,
          Number(e.totalPrice).toFixed(2),
          Number(e.totalCost).toFixed(2),
          e.serviceDurationSeconds ?? '',
          e.joinedAt.toISOString(),
          e.completedAt?.toISOString() ?? '',
        ].join(','),
      );
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="queueless-analytics.csv"');
      return reply.send([header, ...rows].join('\n'));
    } catch (err) {
      return handleRouteError(err, reply);
    }
  });
}
