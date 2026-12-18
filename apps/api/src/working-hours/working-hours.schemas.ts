import { z } from 'zod';
import { findOverlap, formatMinute } from './intervals.js';

const MINUTES_IN_DAY = 24 * 60;
/** Same grid as service durations, so slots line up. */
const MINUTE_STEP = 5;
/** A full week with several breaks a day fits easily; more is surely a client bug. */
export const MAX_INTERVALS = 50;

const minute = z
  .int()
  .min(0)
  .max(MINUTES_IN_DAY)
  .multipleOf(MINUTE_STEP, 'Time must be on a 5-minute grid');

const intervalSchema = z
  .object({
    dayOfWeek: z.int().min(0).max(6),
    startMinute: minute,
    endMinute: minute,
  })
  .refine((interval) => interval.startMinute < interval.endMinute, {
    message: 'startMinute must be earlier than endMinute',
    path: ['endMinute'],
  });

/** The whole week at once: an empty list means the master doesn't work at all. */
export const replaceWorkingHoursSchema = z
  .object({ intervals: z.array(intervalSchema).max(MAX_INTERVALS) })
  .superRefine(({ intervals }, ctx) => {
    const overlap = findOverlap(intervals);
    if (!overlap) {
      return;
    }
    const [first, second] = overlap.map((index) => intervals[index]);
    ctx.addIssue({
      code: 'custom',
      path: ['intervals', overlap[1]],
      message: `Overlaps with ${formatMinute(first.startMinute)}-${formatMinute(first.endMinute)} on the same day (${formatMinute(second.startMinute)}-${formatMinute(second.endMinute)})`,
    });
  });

export type ReplaceWorkingHoursDto = z.infer<typeof replaceWorkingHoursSchema>;
