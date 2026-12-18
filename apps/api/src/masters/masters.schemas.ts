import { z } from 'zod';
import {
  RESERVED_SLUGS,
  SLUG_MAX_LENGTH,
  SLUG_MIN_LENGTH,
  SLUG_PATTERN,
} from './slug.js';

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

const slug = z
  .string()
  .trim()
  .min(SLUG_MIN_LENGTH)
  .max(SLUG_MAX_LENGTH)
  .regex(SLUG_PATTERN, 'Use lowercase latin letters, digits and dashes')
  .refine((value) => !RESERVED_SLUGS.has(value), 'This slug is reserved');

// `null` in an update clears an optional field; `undefined` leaves it as is.
const optionalText = (max: number) =>
  z.string().trim().min(1).max(max).nullable().optional();

const profileFields = {
  slug: slug.optional(),
  displayName: z.string().trim().min(2).max(80),
  specialty: z.string().trim().min(2).max(60),
  bio: optionalText(1000),
  city: optionalText(80),
  avatarUrl: z
    .url({ protocol: /^https?$/ })
    .max(500)
    .nullable()
    .optional(),
  timezone: z
    .string()
    .refine(
      isValidTimezone,
      'Unknown time zone, use an IANA name like Europe/Kyiv',
    )
    .optional(),
};

export const createMasterProfileSchema = z.object(profileFields);

export const updateMasterProfileSchema = z
  .object(profileFields)
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, 'Nothing to update');

export type CreateMasterProfileDto = z.infer<typeof createMasterProfileSchema>;
export type UpdateMasterProfileDto = z.infer<typeof updateMasterProfileSchema>;

export const MAX_PAGE_SIZE = 50;

/** An empty `?city=` from a form means "no filter", not "city equals empty string". */
const optionalFilter = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

/** Query strings are always text, so numbers are coerced. */
export const searchMastersSchema = z.object({
  q: optionalFilter(100),
  specialty: optionalFilter(60),
  city: optionalFilter(80),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});

export type SearchMastersQuery = z.infer<typeof searchMastersSchema>;
