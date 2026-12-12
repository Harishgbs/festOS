import {
  checkInSchema,
  createEventSchema,
  listAttendeesQuerySchema,
  replaceSessionsSchema,
  updateEventSchema,
} from '@festos/shared';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { parseWithSchema, routeParam } from '../middleware/validate.js';
import {
  createOrganizerEvent,
  getOrganizerEventById,
  listOrganizerEvents,
  replaceEventSessions,
  updateOrganizerEvent,
} from '../services/eventService.js';
import {
  checkInAttendee,
  exportAttendeesCsv,
  listEventAttendees,
} from '../services/registrationService.js';

export function createOrganizerRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/events',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const events = await listOrganizerEvents(prisma, req.userId!);
      res.json({ events });
    }),
  );

  router.post(
    '/events',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const input = parseWithSchema(createEventSchema, req.body);
      const event = await createOrganizerEvent(prisma, req.userId!, input);
      res.status(201).json({ event });
    }),
  );

  router.get(
    '/events/:id',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const event = await getOrganizerEventById(prisma, req.userId!, routeParam(req.params.id));
      res.json({ event });
    }),
  );

  router.patch(
    '/events/:id',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const input = parseWithSchema(updateEventSchema, req.body);
      const event = await updateOrganizerEvent(prisma, req.userId!, routeParam(req.params.id), input);
      res.json({ event });
    }),
  );

  router.put(
    '/events/:id/sessions',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const input = parseWithSchema(replaceSessionsSchema, req.body);
      const sessions = await replaceEventSessions(
        prisma,
        req.userId!,
        routeParam(req.params.id),
        input.sessions,
      );
      res.json({ sessions });
    }),
  );

  router.get(
    '/events/:id/attendees',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const query = parseWithSchema(listAttendeesQuerySchema, req.query);
      const result = await listEventAttendees(prisma, req.userId!, routeParam(req.params.id), query);
      res.json(result);
    }),
  );

  router.get(
    '/events/:id/attendees/export',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const { filename, csv } = await exportAttendeesCsv(prisma, req.userId!, routeParam(req.params.id));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);
    }),
  );

  router.post(
    '/events/:id/check-in',
    asyncHandler<AuthenticatedRequest>(async (req, res) => {
      const input = parseWithSchema(checkInSchema, req.body);
      const attendee = await checkInAttendee(prisma, req.userId!, routeParam(req.params.id), input);
      res.json({ attendee });
    }),
  );

  return router;
}
