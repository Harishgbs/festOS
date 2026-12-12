import type { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { getPrismaClient } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { createAuthRouter } from './routes/auth.js';
import { createEventsRouter } from './routes/events.js';
import { createHealthRouter } from './routes/health.js';
import { createOrganizerRouter } from './routes/organizer.js';
import { createRegistrationsRouter } from './routes/registrations.js';

export interface CreateAppOptions {
  prisma?: PrismaClient;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const prisma = options.prisma ?? getPrismaClient();
  const { CORS_ORIGIN } = getEnv();

  const allowedOrigins = CORS_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        const normalized = origin?.replace(/\/+$/, '');
        if (!normalized || allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  const authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });

  app.use('/api/health', createHealthRouter(prisma));
  app.use('/api/auth', authRateLimiter, createAuthRouter(prisma));
  app.use('/api/events', createEventsRouter(prisma));
  app.use('/api/organizer', createOrganizerRouter(prisma));
  app.use('/api/registrations', createRegistrationsRouter(prisma));

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
