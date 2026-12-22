// Shapes of the API responses (see apps/api). Dates arrive as ISO strings.

export type Role = 'CLIENT' | 'MASTER';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  /** Null until the user opens the link from the confirmation email. */
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

export interface Money {
  priceCents: number;
  currency: string;
}

export interface MasterCard {
  id: string;
  slug: string;
  displayName: string;
  specialty: string;
  city: string | null;
  avatarUrl: string | null;
  priceFrom: Money;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Service extends Money {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
}

export interface WorkingInterval {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

export interface PublicMasterProfile {
  id: string;
  slug: string;
  displayName: string;
  specialty: string;
  bio: string | null;
  city: string | null;
  avatarUrl: string | null;
  timezone: string;
  services: Service[];
  workingHours: WorkingInterval[];
}

export interface Slot {
  startsAt: string;
  endsAt: string;
  /** Wall-clock time in the master's time zone, e.g. "10:00". */
  time: string;
}

export interface DaySlots {
  date: string;
  timezone: string;
  serviceId: string;
  durationMinutes: number;
  slots: Slot[];
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

/** One shape for both sides: a client reads `master`, a master reads `client`. */
export interface Booking {
  id: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  note: string | null;
  cancelledAt: string | null;
  createdAt: string;
  service: {
    id: string;
    name: string;
    durationMinutes: number;
    priceCents: number;
    currency: string;
  };
  master: { slug: string; displayName: string; timezone: string };
  client: { name: string; phone: string | null };
}

/** What the master sees about their own profile (GET /masters/me). */
export interface OwnMasterProfile {
  id: string;
  slug: string;
  displayName: string;
  specialty: string;
  bio: string | null;
  city: string | null;
  avatarUrl: string | null;
  timezone: string;
}

/** A service in the dashboard: hidden ones are listed too. */
export interface OwnService extends Service {
  isActive: boolean;
}

export interface WeeklySchedule {
  timezone: string;
  intervals: WorkingInterval[];
}

export type OAuthProviderName = 'google' | 'facebook';
export type OAuthProviders = Record<OAuthProviderName, boolean>;
