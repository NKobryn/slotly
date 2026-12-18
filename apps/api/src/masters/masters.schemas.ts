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
