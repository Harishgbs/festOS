import type {
  CreateEventInput,
  EventDetailDto,
  EventSessionDto,
  EventSessionInput,
  ListEventsQuery,
  OrganizerEventSummaryDto,
  PaginatedEventsResponse,
  UpdateEventInput,
} from '@festos/shared';
import type { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../lib/errors.js';
import { slugifyTitle } from '../lib/ticket.js';
import {
  toEventDetail,
  toEventSessionDto,
  toEventSummary,
  toOrganizerEventSummary,
} from './mappers.js';

const ACTIVE_REG_STATUSES = ['CONFIRMED', 'ATTENDED'] as const;

async function getActiveCountMap(
  prisma: PrismaClient,
  eventIds: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (eventIds.length === 0) return map;

  const grouped = await prisma.registration.groupBy({
    by: ['eventId'],
    where: {
      eventId: { in: eventIds },
      status: { in: [...ACTIVE_REG_STATUSES] },
    },
    _count: { _all: true },
  });

  for (const row of grouped) {
    map.set(row.eventId, row._count._all);
  }
  return map;
}

export async function listPublicEvents(
  prisma: PrismaClient,
  query: ListEventsQuery,
): Promise<PaginatedEventsResponse> {
  const where: Prisma.EventWhereInput = {
    status: 'PUBLISHED',
    ...(query.eventType ? { eventType: query.eventType } : {}),
    ...(query.format ? { format: query.format } : {}),
    ...(query.city ? { city: { contains: query.city, mode: 'insensitive' } } : {}),
    ...(query.upcoming ? { endsAt: { gte: new Date() } } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: 'insensitive' } },
            { summary: { contains: query.q, mode: 'insensitive' } },
            { city: { contains: query.q, mode: 'insensitive' } },
            { venueName: { contains: query.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      include: {
        organizer: { select: { id: true, name: true, organizationName: true } },
      },
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
  ]);

  const countMap = await getActiveCountMap(
    prisma,
    events.map((e) => e.id),
  );

  return {
    events: events.map((e) => toEventSummary(e, countMap.get(e.id) ?? 0)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getEventBySlug(
  prisma: PrismaClient,
  slug: string,
  viewerId?: string,
): Promise<EventDetailDto> {
  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      organizer: { select: { id: true, name: true, organizationName: true } },
      sessions: { orderBy: { startsAt: 'asc' } },
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }

  if (event.status === 'DRAFT' && event.organizerId !== viewerId) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }

  const [registeredCount, viewerRegistration] = await Promise.all([
    prisma.registration.count({
      where: { eventId: event.id, status: { in: [...ACTIVE_REG_STATUSES] } },
    }),
    viewerId
      ? prisma.registration.findUnique({
          where: { eventId_userId: { eventId: event.id, userId: viewerId } },
        })
      : Promise.resolve(null),
  ]);

  return toEventDetail(event, registeredCount, viewerRegistration);
}

export async function listOrganizerEvents(
  prisma: PrismaClient,
  organizerId: string,
): Promise<OrganizerEventSummaryDto[]> {
  const events = await prisma.event.findMany({
    where: { organizerId },
    include: {
      organizer: { select: { id: true, name: true, organizationName: true } },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  const eventIds = events.map((e) => e.id);
  if (eventIds.length === 0) return [];

  const [activeCounts, attendedCounts] = await Promise.all([
    getActiveCountMap(prisma, eventIds),
    prisma.registration.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds }, status: 'ATTENDED' },
      _count: { _all: true },
    }),
  ]);

  const attendedMap = new Map<string, number>();
  for (const row of attendedCounts) {
    attendedMap.set(row.eventId, row._count._all);
  }

  return events.map((e) =>
    toOrganizerEventSummary(e, activeCounts.get(e.id) ?? 0, attendedMap.get(e.id) ?? 0),
  );
}

export async function getOrganizerEventById(
  prisma: PrismaClient,
  organizerId: string,
  eventId: string,
): Promise<EventDetailDto> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      organizer: { select: { id: true, name: true, organizationName: true } },
      sessions: { orderBy: { startsAt: 'asc' } },
    },
  });

  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
  if (event.organizerId !== organizerId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to manage this event');
  }

  const registeredCount = await prisma.registration.count({
    where: { eventId: event.id, status: { in: [...ACTIVE_REG_STATUSES] } },
  });

  return toEventDetail(event, registeredCount, null);
}

export async function createOrganizerEvent(
  prisma: PrismaClient,
  organizerId: string,
  input: CreateEventInput,
): Promise<EventDetailDto> {
  const slug = slugifyTitle(input.title);
  const created = await prisma.event.create({
    data: {
      slug,
      organizerId,
      title: input.title,
      summary: input.summary,
      description: input.description,
      eventType: input.eventType,
      format: input.format,
      status: input.status ?? 'DRAFT',
      venueName: input.venueName ?? null,
      city: input.city ?? null,
      address: input.address ?? null,
      meetingUrl: input.meetingUrl ?? null,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      registrationDeadline: input.registrationDeadline ?? null,
      capacity: input.capacity ?? null,
      bannerUrl: input.bannerUrl ?? null,
      ...(input.sessions && input.sessions.length > 0
        ? {
            sessions: {
              create: input.sessions.map((s) => ({
                title: s.title,
                description: s.description ?? null,
                location: s.location ?? null,
                speakerOrHost: s.speakerOrHost ?? null,
                startsAt: s.startsAt,
                endsAt: s.endsAt,
              })),
            },
          }
        : {}),
    },
    include: {
      organizer: { select: { id: true, name: true, organizationName: true } },
      sessions: { orderBy: { startsAt: 'asc' } },
    },
  });

  return toEventDetail(created, 0, null);
}

export async function updateOrganizerEvent(
  prisma: PrismaClient,
  organizerId: string,
  eventId: string,
  input: UpdateEventInput,
): Promise<EventDetailDto> {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
  if (existing.organizerId !== organizerId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to edit this event');
  }

  const nextStartsAt = input.startsAt ?? existing.startsAt;
  const nextEndsAt = input.endsAt ?? existing.endsAt;
  if (nextEndsAt <= nextStartsAt) {
    throw new AppError(400, 'INVALID_DATES', 'End time must be after start time');
  }

  const nextFormat = input.format ?? existing.format;
  const nextVenue = input.venueName !== undefined ? input.venueName : existing.venueName;
  const nextCity = input.city !== undefined ? input.city : existing.city;
  const nextMeetingUrl = input.meetingUrl !== undefined ? input.meetingUrl : existing.meetingUrl;

  if ((nextFormat === 'IN_PERSON' || nextFormat === 'HYBRID') && !nextVenue && !nextCity) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Venue name or city is required for in-person and hybrid events',
    );
  }
  if ((nextFormat === 'ONLINE' || nextFormat === 'HYBRID') && !nextMeetingUrl) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Meeting URL is required for online and hybrid events',
    );
  }

  const updated = await prisma.event.update({
    where: { id: eventId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.eventType !== undefined ? { eventType: input.eventType } : {}),
      ...(input.format !== undefined ? { format: input.format } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.venueName !== undefined ? { venueName: input.venueName } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.meetingUrl !== undefined ? { meetingUrl: input.meetingUrl } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
      ...(input.registrationDeadline !== undefined
        ? { registrationDeadline: input.registrationDeadline }
        : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl } : {}),
    },
    include: {
      organizer: { select: { id: true, name: true, organizationName: true } },
      sessions: { orderBy: { startsAt: 'asc' } },
    },
  });

  const registeredCount = await prisma.registration.count({
    where: { eventId: updated.id, status: { in: [...ACTIVE_REG_STATUSES] } },
  });

  return toEventDetail(updated, registeredCount, null);
}

export async function replaceEventSessions(
  prisma: PrismaClient,
  organizerId: string,
  eventId: string,
  sessions: EventSessionInput[],
): Promise<EventSessionDto[]> {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
  if (existing.organizerId !== organizerId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to edit sessions');
  }

  const saved = await prisma.$transaction(
    async (tx) => {
      await tx.eventSession.deleteMany({ where: { eventId } });
      if (sessions.length === 0) return [];
      await tx.eventSession.createMany({
        data: sessions.map((s) => ({
          eventId,
          title: s.title,
          description: s.description ?? null,
          location: s.location ?? null,
          speakerOrHost: s.speakerOrHost ?? null,
          startsAt: s.startsAt,
          endsAt: s.endsAt,
        })),
      });
      return tx.eventSession.findMany({
        where: { eventId },
        orderBy: { startsAt: 'asc' },
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );

  return saved.map(toEventSessionDto);
}
