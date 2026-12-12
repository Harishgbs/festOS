import { createApp } from './app.js';
import { getEnv } from './config/env.js';
import { getPrismaClient } from './lib/prisma.js';

async function main() {
  const env = getEnv();
  const prisma = getPrismaClient();
  const app = createApp({ prisma });

  const server = app.listen(env.PORT, () => {
    console.log(`[festos-api] listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[festos-api] received ${signal}, shutting down...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[festos-api] fatal startup error:', err);
  process.exit(1);
});
