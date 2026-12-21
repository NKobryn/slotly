'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { parsePrice } from '@/lib/dashboard';
import { pickFieldErrors } from '@/lib/form-errors';
import { clearSession, getSessionToken } from '@/lib/session';

export interface FormState<F extends string = string> {
  error?: string;
  fieldErrors?: Partial<Record<F, string>>;
  /** What the master typed, to put back into the form after an error. */
  values?: Record<string, string>;
  /** Set after a successful save, to show "Збережено". */
  savedAt?: number;
}

const text = (formData: FormData, key: string) =>
  String(formData.get(key) ?? '').trim();

/** The token, or a trip to the sign-in page that comes back to `next`. */
async function tokenOrLogin(next: string): Promise<string> {
  const token = await getSessionToken();
  if (!token) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  return token;
}

/**
 * Errors every dashboard form handles the same way. Returns undefined for the
 * ones the caller should handle itself (400, 409 and so on).
 */
async function handleCommonErrors(
  error: unknown,
  next: string,
): Promise<FormState | undefined> {
  if (!(error instanceof ApiError)) {
    throw error;
  }
  if (error.status === 401) {
    await clearSession();
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  if (error.status === 403) {
    return { error: 'Кабінет доступний лише майстрам.' };
  }
  return undefined;
}

// ---------- Profile ----------

type ProfileField =
  'displayName' | 'specialty' | 'city' | 'bio' | 'slug' | 'timezone';

const PROFILE_MESSAGES: Record<ProfileField, string> = {
  displayName: "Ім'я має містити від 2 до 80 символів",
  specialty: 'Спеціальність має містити від 2 до 60 символів',
  city: 'Назва міста до 80 символів',
  bio: 'Опис до 1000 символів',
  slug: 'Лише малі латинські літери, цифри й дефіси, від 3 символів',
  timezone: 'Оберіть часовий пояс зі списку',
};

export async function saveProfile(
  _previous: FormState<ProfileField>,
  formData: FormData,
): Promise<FormState<ProfileField>> {
  const isNew = text(formData, 'mode') === 'create';
  const values = {
    displayName: text(formData, 'displayName'),
    specialty: text(formData, 'specialty'),
    city: text(formData, 'city'),
    bio: text(formData, 'bio'),
    slug: text(formData, 'slug').toLowerCase(),
    timezone: text(formData, 'timezone'),
  };
  const token = await tokenOrLogin('/dashboard/profile');

  // On create an empty optional field is simply left out; on update `null`
  // clears it (the API reads a missing field as "leave as is").
  const empty = isNew ? undefined : null;
  try {
    await api('/masters/me', {
      method: isNew ? 'POST' : 'PATCH',
      token,
      json: {
        displayName: values.displayName,
        specialty: values.specialty,
        city: values.city || empty,
        bio: values.bio || empty,
        // An empty address on create: the API makes one from the name.
        slug: values.slug || undefined,
        timezone: values.timezone || undefined,
      },
    });
  } catch (error) {
    const common = await handleCommonErrors(error, '/dashboard/profile');
    if (common) {
      return { ...common, values };
    }
    const { status, messages } = error as ApiError;
    if (status === 409 && messages.some((m) => m.includes('slug'))) {
      return {
        fieldErrors: { slug: 'Ця адреса вже зайнята, спробуйте іншу' },
        values,
      };
    }
    if (status === 400) {
      return {
        fieldErrors: pickFieldErrors(messages, PROFILE_MESSAGES),
        values,
      };
    }
    throw error;
  }

  if (isNew) {
    // Next step of the setup: without services nobody can book.
    redirect('/dashboard/services');
  }
  refresh();
  return { savedAt: Date.now() };
}

// ---------- Services ----------

type ServiceField = 'name' | 'description' | 'durationMinutes' | 'priceCents';

const SERVICE_MESSAGES: Record<ServiceField, string> = {
  name: 'Назва має містити від 2 до 80 символів',
  description: 'Опис до 500 символів',
  durationMinutes: 'Оберіть тривалість',
  priceCents: 'Вкажіть ціну, наприклад 400 або 350,50',
};

export async function saveService(
  _previous: FormState<ServiceField>,
  formData: FormData,
): Promise<FormState<ServiceField>> {
  const id = text(formData, 'id');
  const values = {
    name: text(formData, 'name'),
    description: text(formData, 'description'),
    durationMinutes: text(formData, 'durationMinutes'),
    price: text(formData, 'price'),
  };
  const priceCents = parsePrice(values.price);
  if (priceCents === undefined) {
    return { fieldErrors: { priceCents: SERVICE_MESSAGES.priceCents }, values };
  }
  const token = await tokenOrLogin('/dashboard/services');

  try {
    await api(
      id
        ? `/masters/me/services/${encodeURIComponent(id)}`
        : '/masters/me/services',
      {
        method: id ? 'PATCH' : 'POST',
        token,
        json: {
          name: values.name,
          description: values.description || (id ? null : undefined),
          durationMinutes: Number(values.durationMinutes),
          priceCents,
        },
      },
    );
  } catch (error) {
    const common = await handleCommonErrors(error, '/dashboard/services');
    if (common) {
      return { ...common, values };
    }
    const { status, messages } = error as ApiError;
    if (status === 400) {
      return {
        fieldErrors: pickFieldErrors(messages, SERVICE_MESSAGES),
        values,
      };
    }
    if (status === 404) {
      refresh();
      return { error: 'Цю послугу не знайдено. Можливо, її вже змінили.' };
    }
    throw error;
  }

  if (id) {
    // Back to the list: the edit form is open while ?edit=<id> is in the URL.
    redirect('/dashboard/services');
  }
  refresh();
  return { savedAt: Date.now() };
}

/**
 * Hides a service from clients or shows it again. Hiding is a soft delete in
 * the API: past bookings still point to the service.
 */
export async function setServiceActive(formData: FormData): Promise<void> {
  const id = text(formData, 'id');
  const active = text(formData, 'active') === 'true';
  const token = await tokenOrLogin('/dashboard/services');

  try {
    await api(`/masters/me/services/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      json: { isActive: active },
    });
  } catch (error) {
    await handleCommonErrors(error, '/dashboard/services');
    // 404: someone else's or a gone service; the fresh list shows the truth.
    if (!(error instanceof ApiError && error.status === 404)) {
      throw error;
    }
  }
  refresh();
}

// ---------- Working hours ----------

export async function saveWorkingHours(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  let intervals: unknown;
  try {
    intervals = JSON.parse(text(formData, 'intervals'));
  } catch {
    return { error: 'Не вдалося прочитати розклад. Оновіть сторінку.' };
  }
  const token = await tokenOrLogin('/dashboard/hours');

  try {
    await api('/masters/me/working-hours', {
      method: 'PUT',
      token,
      json: { intervals },
    });
  } catch (error) {
    const common = await handleCommonErrors(error, '/dashboard/hours');
    if (common) {
      return common;
    }
    // The editor checks the same rules, so this is rare: show the API's words.
    if ((error as ApiError).status === 400) {
      return {
        error: `Розклад не збережено: ${(error as ApiError).messages.join('; ')}`,
      };
    }
    throw error;
  }
  refresh();
  return { savedAt: Date.now() };
}

// ---------- Bookings ----------

export async function completeBooking(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = text(formData, 'bookingId');
  const token = await tokenOrLogin('/dashboard');

  try {
    await api(`/bookings/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
      token,
    });
  } catch (error) {
    const common = await handleCommonErrors(error, '/dashboard');
    if (common) {
      return common;
    }
    const { status } = error as ApiError;
    if (status === 404 || status === 409) {
      refresh();
      return { error: 'Цей запис уже змінився. Список оновлено.' };
    }
    throw error;
  }
  refresh();
  return {};
}
