import type {
  CheckInMethod,
  EventFormat,
  EventStatus,
  EventType,
  RegistrationStatus,
} from '../enums.js';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  organizationName: string | null;
  createdAt: string;
}

export interface AuthResponse {
  user: UserPublic;
  token: string;
}

export interface EventOrganizerSummary {
  id: string;
  name: string;
  organizationName: string | null;
}

export interface EventSessionDto {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  location: string | null;
  speakerOrHost: string | null;
  startsAt: string;
  endsAt: string;
}

export interface EventSummaryDto {
  id: string;
  slug: string;
  title: string;
  summary: string;
  eventType: EventType;
  format: EventFormat;
  status: EventStatus;
  venueName: string | null;
  city: string | null;
  startsAt: string;
  endsAt: string;
  registrationDeadline: string | null;
  capacity: number | null;
  registeredCount: number;
  spotsRemaining: number | null;
  bannerUrl: string | null;
  organizer: EventOrganizerSummary;
}

export interface OrganizerEventSummaryDto extends EventSummaryDto {
  attendedCount: number;
  createdAt: string;
}

export interface EventDetailDto extends EventSummaryDto {
  description: string;
  address: string | null;
  meetingUrl: string | null;
  sessions: EventSessionDto[];
  viewerRegistration: RegistrationDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInDto {
  id: string;
  method: CheckInMethod;
  checkedInAt: string;
  checkedInByName: string;
}

export interface RegistrationDto {
  id: string;
  eventId: string;
  userId: string;
  ticketCode: string;
  status: RegistrationStatus;
  attendeeNote: string | null;
  registeredAt: string;
  cancelledAt: string | null;
  checkedInAt: string | null;
  checkIn?: CheckInDto | null;
}

export interface MyTicketDto extends RegistrationDto {
  event: EventSummaryDto & {
    address: string | null;
    meetingUrl: string | null;
  };
}

export interface AttendeeDto extends RegistrationDto {
  user: {
    id: string;
    name: string;
    email: string;
    organizationName: string | null;
  };
}

export interface AttendeesResponse {
  event: {
    id: string;
    title: string;
    capacity: number | null;
  };
  stats: {
    totalConfirmed: number;
    totalAttended: number;
    totalCancelled: number;
    spotsRemaining: number | null;
  };
  attendees: AttendeeDto[];
}

export interface PaginatedEventsResponse {
  events: EventSummaryDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
