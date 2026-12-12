import type {
  AttendeeDto,
  AttendeesResponse,
  CheckInInput,
  CreateRegistrationInput,
  ListAttendeesQuery,
  MyTicketDto,
  RegistrationDto,
} from '@festos/shared';
import type { PrismaClient } from '@prisma/client';
import { AppError } from '../lib/errors.js';
import { generateTicketCode } from '../lib/ticket.js';
import { toAttendeeDto, toMyTicketDto, toRegistrationDto } from './mappers.js';

const ACTIVE_REG_STATUSES = ['CONFIRMED', 'ATTENDED'] as const;

interface LockedEventRow {
  id: string;
  status: string;
  capacity: number | null;
  registrationDeadline: Date | null;
  endsAt: Date;
  activeCount: number;
  existingId: string | null;
  existingStatus: string | null;
}

export async function registerForEvent(
  prisma: PrismaClient,
  userId: string,
  slug: string,
  input: CreateRegistrationInput,
): Promise<RegistrationDto> {
  const registration = await prisma.$transaction(
    async (tx) => {
      const lockedRows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT
          e.id,
          e.status::text AS status,
          e.capacity,
          e."registrationDeadline",
          e."endsAt",
          (
            SELECT COUNT(*)::int
            FROM "Registration" r
            WHERE r."eventId" = e.id
              AND r.status IN ('CONFIRMED', 'ATTENDED')
          ) AS "activeCount",
          ur.id AS "existingId",
          ur.status::text AS "existingStatus"
        FROM "Event" e
        LEFT JOIN "Registration" ur
          ON ur."eventId" = e.id AND ur."userId" = ${userId}
        WHERE e.slug = ${slug}
        FOR UPDATE OF e
      `;

      const event = lockedRows[0];
      if (!event) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      if (event.status !== 'PUBLISHED') {
        throw new AppError(400, 'EVENT_NOT_OPEN', 'Registrations are only open for published events');
      }

      const now = new Date();
      if (event.endsAt <= now) {
        throw new AppError(400, 'EVENT_ENDED', 'This event has already ended');
      }
      if (event.registrationDeadline && event.registrationDeadline < now) {
        throw new AppError(400, 'DEADLINE_PASSED', 'Registration deadline has passed');
      }

      if (event.existingStatus === 'CONFIRMED' || event.existingStatus === 'ATTENDED') {
        throw new AppError(409, 'ALREADY_REGISTERED', 'You are already registered for this event');
      }

      if (event.capacity !== null && Number(event.activeCount) >= event.capacity) {
        throw new AppError(409, 'EVENT_FULL', 'This event has reached full capacity');
      }

      const ticketCode = generateTicketCode();
      if (event.existingId) {
        return tx.registration.update({
          where: { id: event.existingId },
          data: {
            status: 'CONFIRMED',
            ticketCode,
            attendeeNote: input.attendeeNote ?? null,
            registeredAt: now,
            cancelledAt: null,
            checkedInAt: null,
          },
        });
      }

      return tx.registration.create({
        data: {
          eventId: event.id,
          userId,
          ticketCode,
          status: 'CONFIRMED',
          attendeeNote: input.attendeeNote ?? null,
        },
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );

  return toRegistrationDto(registration);
}

export async function listMyTickets(prisma: PrismaClient, userId: string): Promise<MyTicketDto[]> {
  const registrations = await prisma.registration.findMany({
    where: { userId },
    include: {
      event: {
        include: {
          organizer: { select: { id: true, name: true, organizationName: true } },
        },
      },
      checkIn: {
        include: { checkedInBy: { select: { name: true } } },
      },
    },
    orderBy: [{ event: { startsAt: 'asc' } }, { registeredAt: 'desc' }],
  });

  const eventIds = Array.from(new Set(registrations.map((r) => r.eventId)));
  const countMap = new Map<string, number>();
  if (eventIds.length > 0) {
    const grouped = await prisma.registration.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds }, status: { in: [...ACTIVE_REG_STATUSES] } },
      _count: { _all: true },
    });
    for (const row of grouped) {
      countMap.set(row.eventId, row._count._all);
    }
  }

  return registrations.map((r) => toMyTicketDto(r, countMap.get(r.eventId) ?? 0));
}

export async function cancelMyRegistration(
  prisma: PrismaClient,
  userId: string,
  registrationId: string,
): Promise<RegistrationDto> {
  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
  });
  if (!reg) {
    throw new AppError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found');
  }
  if (reg.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own registration');
  }
  if (reg.status === 'ATTENDED') {
    throw new AppError(400, 'ALREADY_ATTENDED', 'Checked-in tickets cannot be cancelled');
  }
  if (reg.status === 'CANCELLED') {
    throw new AppError(400, 'ALREADY_CANCELLED', 'Registration is already cancelled');
  }

  const updated = await prisma.registration.update({
    where: { id: registrationId },
    data: {
      status: 'CANCELLED',
      cancelledAt: new Date(),
    },
  });

  return toRegistrationDto(updated);
}

export async function listEventAttendees(
  prisma: PrismaClient,
  organizerId: string,
  eventId: string,
  query: ListAttendeesQuery,
): Promise<AttendeesResponse> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, title: true, capacity: true, organizerId: true },
  });
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
  if (event.organizerId !== organizerId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view attendees');
  }

  const [allCounts, attendees] = await Promise.all([
    prisma.registration.groupBy({
      by: ['status'],
      where: { eventId },
      _count: { _all: true },
    }),
    prisma.registration.findMany({
      where: {
        eventId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.q
          ? {
              OR: [
                { ticketCode: { contains: query.q, mode: 'insensitive' } },
                { user: { name: { contains: query.q, mode: 'insensitive' } } },
                { user: { email: { contains: query.q, mode: 'insensitive' } } },
                { user: { organizationName: { contains: query.q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, organizationName: true } },
        checkIn: { include: { checkedInBy: { select: { name: true } } } },
      },
      orderBy: [{ registeredAt: 'desc' }],
    }),
  ]);

  let totalConfirmed = 0;
  let totalAttended = 0;
  let totalCancelled = 0;
  for (const row of allCounts) {
    if (row.status === 'CONFIRMED') totalConfirmed = row._count._all;
    else if (row.status === 'ATTENDED') totalAttended = row._count._all;
    else if (row.status === 'CANCELLED') totalCancelled = row._count._all;
  }

  const activeTotal = totalConfirmed + totalAttended;
  const spotsRemaining = event.capacity === null ? null : Math.max(0, event.capacity - activeTotal);

  return {
    event: {
      id: event.id,
      title: event.title,
      capacity: event.capacity,
    },
    stats: {
      totalConfirmed,
      totalAttended,
      totalCancelled,
      spotsRemaining,
    },
    attendees: attendees.map(toAttendeeDto),
  };
}

function escapeCsvCell(value: string | null | undefined): string {
  const raw = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportAttendeesCsv(
  prisma: PrismaClient,
  organizerId: string,
  eventId: string,
): Promise<{ filename: string; csv: string }> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, slug: true, organizerId: true },
  });
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
  if (event.organizerId !== organizerId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to export attendees');
  }

  const rows = await prisma.registration.findMany({
    where: { eventId },
    include: {
      user: { select: { name: true, email: true, organizationName: true } },
    },
    orderBy: { registeredAt: 'asc' },
  });

  const header = [
    'Ticket Code',
    'Status',
    'Name',
    'Email',
    'Organization',
    'Note',
    'Registered At',
    'Checked In At',
  ].join(',');

  const lines = rows.map((r) =>
    [
      escapeCsvCell(r.ticketCode),
      escapeCsvCell(r.status),
      escapeCsvCell(r.user.name),
      escapeCsvCell(r.user.email),
      escapeCsvCell(r.user.organizationName),
      escapeCsvCell(r.attendeeNote),
      escapeCsvCell(r.registeredAt.toISOString()),
      escapeCsvCell(r.checkedInAt ? r.checkedInAt.toISOString() : ''),
    ].join(','),
  );

  return {
    filename: `${event.slug}-attendees.csv`,
    csv: [header, ...lines].join('\n'),
  };
}

export async function checkInAttendee(
  prisma: PrismaClient,
  organizerId: string,
  eventId: string,
  input: CheckInInput,
): Promise<AttendeeDto> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, organizerId: true },
  });
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
  if (event.organizerId !== organizerId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the event organizer can check in attendees');
  }

  const registration = await prisma.registration.findFirst({
    where: {
      eventId,
      ticketCode: input.ticketCode,
    },
    include: {
      user: { select: { id: true, name: true, email: true, organizationName: true } },
      checkIn: { include: { checkedInBy: { select: { name: true } } } },
    },
  });

  if (!registration) {
    throw new AppError(404, 'TICKET_NOT_FOUND', `No pass found with code ${input.ticketCode}`);
  }
  if (registration.status === 'CANCELLED') {
    throw new AppError(409, 'TICKET_CANCELLED', 'This registration was cancelled');
  }
  if (registration.status === 'ATTENDED') {
    throw new AppError(
      409,
      'ALREADY_CHECKED_IN',
      `${registration.user.name} was already checked in at ${registration.checkedInAt?.toISOString() ?? 'earlier'}`,
    );
  }

  const now = new Date();
  const updated = await prisma.$transaction(
    async (tx) => {
      const check = await tx.registration.updateMany({
        where: { id: registration.id, status: 'CONFIRMED' },
        data: {
          status: 'ATTENDED',
          checkedInAt: now,
        },
      });
      if (check.count === 0) {
        throw new AppError(409, 'ALREADY_CHECKED_IN', 'This pass has already been checked in');
      }
      await tx.checkIn.create({
        data: {
          registrationId: registration.id,
          checkedInById: organizerId,
          method: input.method,
          checkedInAt: now,
        },
      });
      return tx.registration.findUniqueOrThrow({
        where: { id: registration.id },
        include: {
          user: { select: { id: true, name: true, email: true, organizationName: true } },
          checkIn: { include: { checkedInBy: { select: { name: true } } } },
        },
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );

  return toAttendeeDto(updated);
}
