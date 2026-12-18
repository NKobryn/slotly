export interface Interval {
  /** 0 = Sunday ... 6 = Saturday (same as JavaScript Date#getDay) */
  dayOfWeek: number;
  /** Minutes since midnight in the master's time zone, e.g. 540 = 09:00 */
  startMinute: number;
  endMinute: number;
}

/** Sorts by day, then by start time: the order the schedule is shown in. */
export function sortIntervals<T extends Interval>(
  intervals: readonly T[],
): T[] {
  return [...intervals].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinute - b.startMinute,
  );
}

/**
 * Returns the indexes (in the original array) of the first two intervals
 * that overlap on the same day, or null. Touching intervals are fine:
 * 09:00-13:00 and 13:00-18:00 do not overlap.
 */
export function findOverlap(
  intervals: readonly Interval[],
): [number, number] | null {
  const indexed = intervals.map((interval, index) => ({ ...interval, index }));
  const sorted = sortIntervals(indexed);

  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    if (
      previous.dayOfWeek === current.dayOfWeek &&
      current.startMinute < previous.endMinute
    ) {
      return [previous.index, current.index];
    }
  }
  return null;
}

/** 540 -> "09:00": for readable error messages. */
export function formatMinute(minute: number): string {
  const hours = String(Math.floor(minute / 60)).padStart(2, '0');
  const minutes = String(minute % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}
