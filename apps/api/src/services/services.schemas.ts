import { z } from 'zod';

/** Slots are built on a 5-minute grid, so durations must fit it. */
export const DURATION_STEP_MINUTES = 5;
export const MAX_DURATION_MINUTES = 8 * 60;
/** 100 000.00 in the main currency unit: catches typos like an extra zero. */
export const MAX_PRICE_CENTS = 10_000_000;
export const CURRENCIES = ['UAH', 'USD', 'EUR', 'PLN'] as const;

const serviceFields = {
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(1).max(500).nullable().optional(),
  durationMinutes: z
    .int()
    .min(DURATION_STEP_MINUTES)
    .max(MAX_DURATION_MINUTES)
    .multipleOf(
      DURATION_STEP_MINUTES,
      'Duration must be a multiple of 5 minutes',
    ),
  priceCents: z.int().min(0).max(MAX_PRICE_CENTS),
  currency: z.enum(CURRENCIES).optional(),
};

export const createServiceSchema = z.object(serviceFields);

export const updateServiceSchema = z
  .object({ ...serviceFields, isActive: z.boolean() })
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, 'Nothing to update');

export const serviceIdSchema = z.uuid('Invalid service id');

export type CreateServiceDto = z.infer<typeof createServiceSchema>;
export type UpdateServiceDto = z.infer<typeof updateServiceSchema>;
