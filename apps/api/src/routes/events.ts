import { createRegistrationSchema, listEventsQuerySchema } from '@festos/shared';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { type AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth.js';
import { parseWithSchema, routeParam } from '../middleware/validate.js';
import { getEventBySlug, listPublicEvents } from '../services/eventService.js';
import { registerForEvent } from '../services/registrationService.js';

export function createEventsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const query = parseWithSchema(listEventsQuerySchema, req.query);
      const result = await listPublicEvents(prisma, query);
      res.json(result);
    }),
  );

  router.get(
    '/:slug',
    optionalAuth,
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const slug = routeParam(req.params.slug);
      const event = await getEventBySlug(prisma, slug, req.userId);
      res.json({ event });
    }),
  );

  router.post(
    '/:slug/register',
    requireAuth,
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const slug = routeParam(req.params.slug);
      const input = parseWithSchema(createRegistrationSchema, req.body ?? {});
      const registration = await registerForEvent(prisma, req.userId!, slug, input);
      res.status(201).json({ registration });
    }),
  );

  return router;
}
