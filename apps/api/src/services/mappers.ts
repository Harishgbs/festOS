import type {
  AttendeeDto,
  EventDetailDto,
  EventSessionDto,
  EventSummaryDto,
  MyTicketDto,
  OrganizerEventSummaryDto,
  RegistrationDto,
  UserPublic,
} from '@festos/shared';
import type { CheckIn, Event, EventSession, Registration, User } from '@prisma/client';

export function toUserPublic(user: User): UserPublic {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    organizationName: user.organizationName,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toEventSessionDto(session: EventSession): EventSessionDto {
  return {
    id: session.id,
    eventId: session.eventId,
    title: session.title,
    description: session.description,
    location: session.location,
    speakerOrHost: session.speakerOrHost,
    startsAt: session.startsAt.toISOString(),
    endsAt: session.endsAt.toISOString(),
  };
}

export function toRegistrationDto(
  reg: Registration & { checkIn?: (CheckIn & { checkedInBy: Pick<User, 'name'> }) | null },
): RegistrationDto {
  return {
    id: reg.id,
    eventId: reg.eventId,
    userId: reg.userId,
    ticketCode: reg.ticketCode,
    status: reg.status,
    attendeeNote: reg.attendeeNote,
    registeredAt: reg.registeredAt.toISOString(),
    cancelledAt: reg.cancelledAt ? reg.cancelledAt.toISOString() : null,
    checkedInAt: reg.checkedInAt ? reg.checkedInAt.toISOString() : null,
    checkIn: reg.checkIn
      ? {
          id: reg.checkIn.id,
          method: reg.checkIn.method,
          checkedInAt: reg.checkIn.checkedInAt.toISOString(),
          checkedInByName: reg.checkIn.checkedInBy.name,
        }
      : null,
  };
}

export type EventWithOrganizer = Event & {
  organizer: Pick<User, 'id' | 'name' | 'organizationName'>;
};

export function toEventSummary(event: EventWithOrganizer, registeredCount: number): EventSummaryDto {
  const spotsRemaining =
    event.capacity === null ? null : Math.max(0, event.capacity - registeredCount);
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    summary: event.summary,
    eventType: event.eventType,
    format: event.format,
    status: event.status,
    venueName: event.venueName,
    city: event.city,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt.toISOString(),
    registrationDeadline: event.registrationDeadline
      ? event.registrationDeadline.toISOString()
      : null,
    capacity: event.capacity,
    registeredCount,
    spotsRemaining,
    bannerUrl: event.bannerUrl,
    organizer: {
      id: event.organizer.id,
      name: event.organizer.name,
      organizationName: event.organizer.organizationName,
    },
  };
}

export function toOrganizerEventSummary(
  event: EventWithOrganizer,
  registeredCount: number,
  attendedCount: number,
): OrganizerEventSummaryDto {
  return {
    ...toEventSummary(event, registeredCount),
    attendedCount,
    createdAt: event.createdAt.toISOString(),
  };
}

export function toEventDetail(
  event: EventWithOrganizer & { sessions: EventSession[] },
  registeredCount: number,
  viewerRegistration: Registration | null,
): EventDetailDto {
  return {
    ...toEventSummary(event, registeredCount),
    description: event.description,
    address: event.address,
    meetingUrl: event.meetingUrl,
    sessions: event.sessions.map(toEventSessionDto),
    viewerRegistration: viewerRegistration ? toRegistrationDto(viewerRegistration) : null,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export function toMyTicketDto(
  reg: Registration & {
    event: EventWithOrganizer;
    checkIn?: (CheckIn & { checkedInBy: Pick<User, 'name'> }) | null;
  },
  registeredCount: number,
): MyTicketDto {
  return {
    ...toRegistrationDto(reg),
    event: {
      ...toEventSummary(reg.event, registeredCount),
      address: reg.event.address,
      meetingUrl: reg.event.meetingUrl,
    },
  };
}

export function toAttendeeDto(
  reg: Registration & {
    user: Pick<User, 'id' | 'name' | 'email' | 'organizationName'>;
    checkIn?: (CheckIn & { checkedInBy: Pick<User, 'name'> }) | null;
  },
): AttendeeDto {
  return {
    ...toRegistrationDto(reg),
    user: {
      id: reg.user.id,
      name: reg.user.name,
      email: reg.user.email,
      organizationName: reg.user.organizationName,
    },
  };
}
