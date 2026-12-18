import { z } from 'zod';
import { isValidLocalDate } from './zoned-time.js';

export const freeSlotsQuerySchema = z.object({
  serviceId: z.uuid('Invalid service id'),
  /** A day in the master's time zone. */
  date: z.string().refine(isValidLocalDate, 'Use a date like 2026-12-21'),
});

export type FreeSlotsQuery = z.infer<typeof freeSlotsQuerySchema>;
