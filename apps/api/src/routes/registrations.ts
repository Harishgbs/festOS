import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { routeParam } from '../middleware/validate.js';
import { cancelMyRegistration, listMyTickets } from '../services/registrationService.js';

export function createRegistrationsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/me',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const tickets = await listMyTickets(prisma, req.userId!);
      res.json({ tickets });
    }),
  );

  router.post(
    '/:id/cancel',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const registration = await cancelMyRegistration(prisma, req.userId!, routeParam(req.params.id));
      res.json({ registration });
    }),
  );

  return router;
}
