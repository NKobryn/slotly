import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import { formatDateTimeIn, formatTimeIn } from '@/lib/booking-dates';
import { canCancel } from '@/lib/bookings';
import { formatDuration, formatPrice } from '@/lib/format';
import { getCurrentUser, getSessionToken } from '@/lib/session';
import type { Booking, BookingStatus, Role } from '@/lib/types';
import { CancelBookingButton } from './cancel-booking-button';

export const metadata: Metadata = { title: 'Мої записи' };

type When = 'upcoming' | 'past';

const TABS: { when: When; label: string }[] = [
  { when: 'upcoming', label: 'Майбутні' },
  { when: 'past', label: 'Минулі' },
];

const STATUS: Record<BookingStatus, { label: string; className: string }> = {
  CONFIRMED: { label: 'Підтверджено', className: 'bg-brand-50 text-brand-700' },
  CANCELLED: { label: 'Скасовано', className: 'bg-stone-100 text-stone-500' },
  COMPLETED: { label: 'Завершено', className: 'bg-sky-50 text-sky-700' },
};

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default function BookingsPage({ searchParams }: PageProps<'/bookings'>) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Мої записи</h1>
      <Suspense fallback={<ListSkeleton />}>
        <BookingsList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BookingsList({
  searchParams,
}: Pick<PageProps<'/bookings'>, 'searchParams'>) {
  const query = await searchParams;
  const when: When = first(query.when) === 'past' ? 'past' : 'upcoming';

  const [user, token] = await Promise.all([
    getCurrentUser(),
    getSessionToken(),
  ]);
  if (!user || !token) {
    redirect(`/login?next=${encodeURIComponent('/bookings')}`);
  }

  const bookings = await api<Booking[]>(`/bookings/me?when=${when}`, {
    token,
  });
  // Set by the booking form after a successful booking.
  const justBooked = bookings.find((b) => b.id === first(query.booked));
  const now = new Date();

  return (
    <>
      <p className="mt-1 text-stone-600">
        {user.role === 'MASTER'
          ? 'Клієнти, які записалися до вас'
          : 'Ваші візити до майстрів'}
      </p>

      <nav aria-label="Записи" className="mt-6 flex gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab.when}
            href={tab.when === 'upcoming' ? '/bookings' : '/bookings?when=past'}
            aria-current={tab.when === when ? 'page' : undefined}
            className={
              tab.when === when
                ? 'btn bg-stone-900 text-white'
                : 'btn-ghost border border-stone-200 bg-white'
            }
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {justBooked && (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4 text-brand-900"
        >
          <p className="font-semibold">Готово, ви записані!</p>
          <p className="mt-0.5 text-sm">
            {justBooked.service.name} · {justBooked.master.displayName}
          </p>
          <p className="text-sm">
            {formatDateTimeIn(justBooked.master.timezone, justBooked.startsAt)}
          </p>
        </div>
      )}

      {bookings.length === 0 ? (
        <EmptyState when={when} role={user.role} />
      ) : (
        <ul className="mt-6 space-y-4">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <BookingCard
                booking={booking}
                role={user.role}
                highlighted={booking.id === justBooked?.id}
                cancellable={canCancel(booking, now)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function BookingCard({
  booking,
  role,
  highlighted,
  cancellable,
}: {
  booking: Booking;
  role: Role;
  highlighted: boolean;
  cancellable: boolean;
}) {
  const { timezone } = booking.master;
  const status = STATUS[booking.status];

  return (
    <article
      className={`card space-y-4 p-5 ${
        highlighted ? 'border-brand-500 ring-2 ring-brand-100' : ''
      } ${booking.status === 'CANCELLED' ? 'opacity-60' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">
            {formatDateTimeIn(timezone, booking.startsAt)}
            <span className="text-stone-500">
              -{formatTimeIn(timezone, booking.endsAt)}
            </span>
          </p>
          <p className="mt-0.5 text-stone-700">
            {booking.service.name} ·{' '}
            {formatDuration(booking.service.durationMinutes)} ·{' '}
            {formatPrice(booking.service)}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
        >
          {status.label}
        </span>
      </div>

      <p className="text-sm text-stone-600">
        {role === 'MASTER' ? (
          <>
            Клієнт:{' '}
            <span className="font-medium text-stone-900">
              {booking.client.name}
            </span>
            {booking.client.phone && (
              <>
                ,{' '}
                <a
                  href={`tel:${booking.client.phone}`}
                  className="font-medium text-brand-700 hover:underline"
                >
                  {booking.client.phone}
                </a>
              </>
            )}
          </>
        ) : (
          <>
            Майстер:{' '}
            <Link
              href={`/masters/${booking.master.slug}`}
              className="font-medium text-brand-700 hover:underline"
            >
              {booking.master.displayName}
            </Link>
          </>
        )}
      </p>

      {booking.note && (
        <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-700">
          {booking.note}
        </p>
      )}

      {cancellable && <CancelBookingButton bookingId={booking.id} />}
    </article>
  );
}

function EmptyState({ when, role }: { when: When; role: Role }) {
  const text =
    when === 'past'
      ? 'Тут зʼявляться записи, які вже минули.'
      : role === 'MASTER'
        ? 'Поки ніхто не записався. Поділіться посиланням на свою сторінку.'
        : 'Записів поки немає. Знайдіть майстра і оберіть зручний час.';

  return (
    <div className="card mt-6 px-6 py-16 text-center">
      <p className="text-stone-600">{text}</p>
      {when === 'upcoming' && role === 'CLIENT' && (
        <Link href="/masters" className="btn-primary mt-6">
          Знайти майстра
        </Link>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-6 space-y-4" aria-hidden>
      <div className="h-10 w-56 animate-pulse rounded-xl bg-stone-100" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="card h-36 animate-pulse bg-stone-100" />
      ))}
    </div>
  );
}
