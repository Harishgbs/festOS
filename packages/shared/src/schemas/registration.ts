import { z } from 'zod';
import { checkInMethodSchema, registrationStatusSchema } from '../enums.js';

export const createRegistrationSchema = z.object({
  attendeeNote: z
    .string()
    .trim()
    .max(240)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const checkInSchema = z.object({
  ticketCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(4, 'Ticket code is required')
    .max(40),
  method: checkInMethodSchema.default('MANUAL_CODE'),
});

export const listAttendeesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: registrationStatusSchema.optional(),
});

export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
export type CheckInInput = z.infer<typeof checkInSchema>;
export type ListAttendeesQuery = z.infer<typeof listAttendeesQuerySchema>;
