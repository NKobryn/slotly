// Shapes of the API responses (see apps/api). Dates arrive as ISO strings.

export type Role = 'CLIENT' | 'MASTER';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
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
