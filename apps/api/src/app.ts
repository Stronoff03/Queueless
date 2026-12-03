import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { corsOrigins, env } from './config/env.js';
import { authRoutes } from './modules/auth/routes.js';
import { businessRoutes } from './modules/businesses/routes.js';
import { productRoutes } from './modules/products/routes.js';
import { queueRoutes } from './modules/queues/routes.js';
import { kioskRoutes } from './modules/kiosk/routes.js';
import { appointmentRoutes } from './modules/appointments/routes.js';
import { discountRoutes } from './modules/discounts/routes.js';
import { analyticsRoutes } from './modules/analytics/routes.js';
import { historyRoutes } from './modules/history/routes.js';
import { chatRoutes } from './modules/chats/routes.js';
import { notificationRoutes } from './modules/notifications/routes.js';
import { ticketRoutes } from './modules/tickets/routes.js';
import { adminRoutes } from './modules/admin/routes.js';

export async function buildApp() {
  const app = Fastify({
    logger: env.NODE_ENV === 'test' ? false : { level: 'info' },
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    max: env.NODE_ENV === 'test' ? 1000 : 180,
    timeWindow: '1 minute',
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'QueueLess v2 API',
        description: 'Smart Queue, Appointment, QR Guest & Optional Kiosk Platform API',
        version: '2.0.0',
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'queueless-api',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
  }));

  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(businessRoutes, { prefix: '/api/businesses' });
  await app.register(productRoutes, { prefix: '/api/products' });
  await app.register(queueRoutes, { prefix: '/api/queues' });
  await app.register(kioskRoutes, { prefix: '/api/kiosk' });
  await app.register(appointmentRoutes, { prefix: '/api/appointments' });
  await app.register(discountRoutes, { prefix: '/api/discounts' });
  await app.register(analyticsRoutes, { prefix: '/api/analytics' });
  await app.register(historyRoutes, { prefix: '/api/history' });
  await app.register(chatRoutes, { prefix: '/api/chats' });
  await app.register(notificationRoutes, { prefix: '/api/notifications' });
  await app.register(ticketRoutes, { prefix: '/api/tickets' });
  await app.register(adminRoutes, { prefix: '/api/admin' });

  return app;
}
