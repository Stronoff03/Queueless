import { buildApp } from './app.js';
import { env } from './config/env.js';
import { initSocketServer } from './lib/socket.js';
import { prisma } from './lib/prisma.js';

async function start() {
  const app = await buildApp();
  await initSocketServer(app.server);

  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(`QueueLess v2 API listening on http://${env.HOST}:${env.PORT}`);
  console.log(`OpenAPI docs at http://localhost:${env.PORT}/docs`);

  const shutdown = async () => {
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start QueueLess API:', err);
  process.exit(1);
});
