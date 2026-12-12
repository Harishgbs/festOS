import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  __festosPrisma?: PrismaClient;
};

export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.__festosPrisma) {
    globalForPrisma.__festosPrisma = new PrismaClient();
  }
  return globalForPrisma.__festosPrisma;
}
