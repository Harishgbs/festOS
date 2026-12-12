import { z } from 'zod';

export const EVENT_TYPES = [
  'COLLEGE_FEST',
  'HACKATHON',
  'CONFERENCE',
  'COMMUNITY',
  'WORKSHOP',
  'OTHER',
] as const;

export const eventTypeSchema = z.enum(EVENT_TYPES);
export type EventType = z.infer<typeof eventTypeSchema>;

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  COLLEGE_FEST: 'College Fest',
  HACKATHON: 'Hackathon',
  CONFERENCE: 'Conference',
  COMMUNITY: 'Community',
  WORKSHOP: 'Workshop',
  OTHER: 'Other',
};

export const EVENT_FORMATS = ['IN_PERSON', 'ONLINE', 'HYBRID'] as const;
export const eventFormatSchema = z.enum(EVENT_FORMATS);
export type EventFormat = z.infer<typeof eventFormatSchema>;

export const EVENT_FORMAT_LABELS: Record<EventFormat, string> = {
  IN_PERSON: 'In-Person',
  ONLINE: 'Online',
  HYBRID: 'Hybrid',
};

export const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED'] as const;
export const eventStatusSchema = z.enum(EVENT_STATUSES);
export type EventStatus = z.infer<typeof eventStatusSchema>;

export const REGISTRATION_STATUSES = ['CONFIRMED', 'CANCELLED', 'ATTENDED'] as const;
export const registrationStatusSchema = z.enum(REGISTRATION_STATUSES);
export type RegistrationStatus = z.infer<typeof registrationStatusSchema>;

export const CHECKIN_METHODS = ['QR_SCAN', 'MANUAL_CODE'] as const;
export const checkInMethodSchema = z.enum(CHECKIN_METHODS);
export type CheckInMethod = z.infer<typeof checkInMethodSchema>;
