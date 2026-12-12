import { z } from 'zod';
import { eventFormatSchema, eventStatusSchema, eventTypeSchema } from '../enums.js';

const optionalNonEmptyString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

const isHttpUrl = (value: string) => {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === '' || isHttpUrl(v), 'Must be an http or https URL')
  .refine((v) => v.length <= 500, 'URL is too long')
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalUpdateString = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v.length === 0) return null;
      return v;
    });

const optionalUpdateUrl = z
  .union([
    z
      .string()
      .trim()
      .refine((v) => v === '' || isHttpUrl(v), 'Must be an http or https URL')
      .refine((v) => v.length <= 500, 'URL is too long'),
    z.null(),
  ])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (v === null || v.length === 0) return null;
    return v;
  });

export const eventSessionInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(2, 'Session title is required').max(120),
    description: optionalNonEmptyString(500),
    location: optionalNonEmptyString(120),
    speakerOrHost: optionalNonEmptyString(120),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
  })
  .refine((data) => data.endsAt > data.startsAt, {
    message: 'Session end time must be after start time',
    path: ['endsAt'],
  });

const eventBaseFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  summary: z.string().trim().min(10, 'Summary must be at least 10 characters').max(240),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(8000),
  eventType: eventTypeSchema,
  format: eventFormatSchema,
  status: eventStatusSchema.optional(),
  venueName: optionalNonEmptyString(160),
  city: optionalNonEmptyString(100),
  address: optionalNonEmptyString(240),
  meetingUrl: optionalUrl,
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  registrationDeadline: z.coerce.date().optional().nullable(),
  capacity: z
    .number()
    .int()
    .positive('Capacity must be a positive integer')
    .max(100000)
    .optional()
    .nullable(),
  bannerUrl: optionalUrl,
};

function validateEventDatesAndLocation(
  data: {
    format?: 'IN_PERSON' | 'ONLINE' | 'HYBRID';
    venueName?: string | null;
    city?: string | null;
    meetingUrl?: string | null;
    startsAt?: Date;
    endsAt?: Date;
    registrationDeadline?: Date | null;
  },
  ctx: z.RefinementCtx,
) {
  if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'End time must be after start time',
      path: ['endsAt'],
    });
  }
  if (data.registrationDeadline && data.endsAt && data.registrationDeadline > data.endsAt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Registration deadline cannot be after event end time',
      path: ['registrationDeadline'],
    });
  }
  if ((data.format === 'IN_PERSON' || data.format === 'HYBRID') && !data.venueName && !data.city) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Venue name or city is required for in-person and hybrid events',
      path: ['venueName'],
    });
  }
  if ((data.format === 'ONLINE' || data.format === 'HYBRID') && !data.meetingUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Meeting URL is required for online and hybrid events',
      path: ['meetingUrl'],
    });
  }
}

export const createEventSchema = z
  .object({
    ...eventBaseFields,
    sessions: z.array(eventSessionInputSchema).max(50).optional(),
  })
  .superRefine(validateEventDatesAndLocation);

export const updateEventSchema = z
  .object({
    title: eventBaseFields.title.optional(),
    summary: eventBaseFields.summary.optional(),
    description: eventBaseFields.description.optional(),
    eventType: eventBaseFields.eventType.optional(),
    format: eventBaseFields.format.optional(),
    status: eventStatusSchema.optional(),
    venueName: optionalUpdateString(160),
    city: optionalUpdateString(100),
    address: optionalUpdateString(240),
    meetingUrl: optionalUpdateUrl,
    startsAt: eventBaseFields.startsAt.optional(),
    endsAt: eventBaseFields.endsAt.optional(),
    registrationDeadline: eventBaseFields.registrationDeadline,
    capacity: eventBaseFields.capacity,
    bannerUrl: optionalUpdateUrl,
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End time must be after start time',
        path: ['endsAt'],
      });
    }
    if (data.registrationDeadline && data.endsAt && data.registrationDeadline > data.endsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Registration deadline cannot be after event end time',
        path: ['registrationDeadline'],
      });
    }
  });

export const replaceSessionsSchema = z.object({
  sessions: z.array(eventSessionInputSchema).max(50),
});

export const listEventsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  eventType: eventTypeSchema.optional(),
  format: eventFormatSchema.optional(),
  city: z.string().trim().max(80).optional(),
  upcoming: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? true : v === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type EventSessionInput = z.infer<typeof eventSessionInputSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ReplaceSessionsInput = z.infer<typeof replaceSessionsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
