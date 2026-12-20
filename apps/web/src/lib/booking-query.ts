import {
  addDays,
  clampDate,
  isLocalDate,
  type LocalDate,
  MAX_DAYS_AHEAD,
} from './booking-dates';

type RawSearchParams = Record<string, string | string[] | undefined>;

/** What the client picked on the booking page; all of it lives in the URL. */
export interface BookingSelection {
  serviceId: string;
  date: LocalDate;
  /** Start of the chosen slot as an ISO instant, e.g. "2026-12-21T08:00:00.000Z". */
  start?: string;
}

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Turns the URL into a valid selection. Anything unknown falls back to a
 * sensible default instead of an error page: a shared link stays usable
 * after the master removes a service or the date goes by.
 */
export function parseBookingQuery(
  params: RawSearchParams,
  {
    serviceIds,
    today,
    defaultDate = today,
  }: { serviceIds: string[]; today: LocalDate; defaultDate?: LocalDate },
): BookingSelection | undefined {
  if (serviceIds.length === 0) {
    return undefined;
  }

  const service = first(params.service);
  const date = first(params.date);
  const start = first(params.start);

  return {
    serviceId:
      service && serviceIds.includes(service) ? service : serviceIds[0],
    date: isLocalDate(date)
      ? clampDate(date, today, addDays(today, MAX_DAYS_AHEAD))
      : defaultDate,
    start: normalizeInstant(start),
  };
}

/** Same format the API uses for slots, so the two can be compared as strings. */
function normalizeInstant(value: string | undefined): string | undefined {
  if (!value || value.length > 40) {
    return undefined;
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/** "/masters/oleh/book?service=...&date=2026-12-21" */
export function bookingHref(
  slug: string,
  selection: { serviceId: string; date?: LocalDate; start?: string },
): string {
  const params = new URLSearchParams({ service: selection.serviceId });
  if (selection.date) {
    params.set('date', selection.date);
  }
  if (selection.start) {
    params.set('start', selection.start);
  }
  return `/masters/${encodeURIComponent(slug)}/book?${params.toString()}`;
}
