import { z } from 'zod';

export const createBookingSchema = z.object({
  serviceId: z.uuid('Invalid service id'),
  /** Exactly the `startsAt` of a free slot, e.g. "2026-12-21T07:00:00.000Z". */
  startsAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value)),
  note: z.string().trim().min(1).max(500).optional(),
});

export const bookingIdSchema = z.uuid('Invalid booking id');

export const listBookingsQuerySchema = z.object({
  when: z.enum(['upcoming', 'past']).default('upcoming'),
});

export type CreateBookingDto = z.infer<typeof createBookingSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;
