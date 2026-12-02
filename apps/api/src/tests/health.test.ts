import { describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';

describe('Fastify App Bootstrap & Security Guards', () => {
  it('serves /api/health and rejects unauthenticated protected routes', async () => {
    const app = await buildApp();
    try {
      const health = await app.inject({ method: 'GET', url: '/api/health' });
      expect(health.statusCode).toBe(200);
      expect(health.json().status).toBe('ok');

      const adminDenied = await app.inject({ method: 'GET', url: '/api/admin/dashboard' });
      expect(adminDenied.statusCode).toBe(401);

      const kioskDenied = await app.inject({ method: 'GET', url: '/api/kiosk/display' });
      expect(kioskDenied.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });
});
