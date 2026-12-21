import Link from 'next/link';
import { Suspense } from 'react';
import { CancelBookingButton } from '@/app/bookings/cancel-booking-button';
import { api } from '@/lib/api';
import {
  addDays,
  formatLongDate,
  formatTimeIn,
  localDateIn,
} from '@/lib/booking-dates';
import { canCancel } from '@/lib/bookings';
import { canComplete, groupByDay, summarizeWeek } from '@/lib/dashboard';
import { requireProfile } from '@/lib/dashboard-data';
import { formatPrice } from '@/lib/format';
import type { Booking, OwnService, WeeklySchedule } from '@/lib/types';
import { CompleteBookingButton } from './complete-booking-button';

export default function SchedulePage() {
  return (
    <Suspense fallback={<ScheduleSkeleton />}>
      <Schedule />
    </Suspense>
  );
}

async function Schedule() {
  const { token, profile } = await requireProfile('/dashboard');
  const [upcoming, past, services, hours] = await Promise.all([
    api<Booking[]>('/bookings/me?when=upcoming', { token }),
    api<Booking[]>('/bookings/me?when=past', { token }),
    api<OwnService[]>('/masters/me/services', { token }),
    api<WeeklySchedule>('/masters/me/working-hours', { token }),
  ]);

  const { timezone } = profile;
  const now = new Date();
  const today = localDateIn(timezone, now);
  const summary = summarizeWeek(upcoming, timezone, now);
  const toMark = past.filter((booking) => canComplete(booking, now));
  const hasServices = services.some((service) => service.isActive);
  const hasHours = hours.intervals.length > 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Розклад</h1>
          <p className="mt-1 text-stone-600">
            {formatLongDate(today)}, час за поясом {timezone}
          </p>
        </div>
        <Link href={`/masters/${profile.slug}`} className="btn-secondary">
          Моя сторінка для клієнтів
        </Link>
      </header>

      {!(hasServices && hasHours) && (
        <SetupChecklist hasServices={hasServices} hasHours={hasHours} />
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Сьогодні" value={visits(summary.today)} />
        <Stat label="Найближчі 7 днів" value={visits(summary.week)} />
        <Stat
          className="col-span-2 sm:col-span-1"
          label="Очікуваний дохід за 7 днів"
          value={
            Object.entries(summary.income)
              .map(([currency, priceCents]) =>
                formatPrice({ currency, priceCents }),
              )
              .join(' + ') || '—'
          }
        />
      </dl>

      {toMark.length > 0 && (
        <section aria-labelledby="to-mark" className="space-y-3">
          <h2 id="to-mark" className="text-lg font-semibold">
            Позначте візити, що відбулися
          </h2>
          <ul className="card divide-y divide-stone-100">
            {toMark.map((booking) => (
              <li key={booking.id} className="p-4">
                <BookingRow booking={booking} timezone={timezone} showDate>
                  <CompleteBookingButton bookingId={booking.id} />
                </BookingRow>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="upcoming" className="space-y-3">
        <h2 id="upcoming" className="text-lg font-semibold">
          Найближчі записи
        </h2>
        {upcoming.length === 0 ? (
          <div className="card px-6 py-12 text-center text-stone-600">
            Поки ніхто не записався. Поділіться посиланням на свою сторінку.
          </div>
        ) : (
          groupByDay(upcoming, timezone).map((group) => (
            <div key={group.date} className="space-y-2">
              <h3 className="text-sm font-semibold text-stone-500">
                {relativeDay(group.date, today)}
                {formatLongDate(group.date)}
              </h3>
              <ul className="card divide-y divide-stone-100">
                {group.bookings.map((booking) => (
                  <li
                    key={booking.id}
                    className={`p-4 ${booking.status === 'CANCELLED' ? 'opacity-60' : ''}`}
                  >
                    <BookingRow booking={booking} timezone={timezone}>
                      {canCancel(booking, now) && (
                        <CancelBookingButton
                          bookingId={booking.id}
                          back="/dashboard"
                        />
                      )}
                    </BookingRow>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function BookingRow({
  booking,
  timezone,
  showDate = false,
  children,
}: {
  booking: Booking;
  timezone: string;
  showDate?: boolean;
  children?: React.ReactNode;
}) {
  const { client, service } = booking;
  const start = new Date(booking.startsAt);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <p
        className={`shrink-0 font-semibold tabular-nums ${showDate ? 'sm:w-48' : 'sm:w-32'}`}
      >
        {showDate && (
          <span className="block text-sm font-normal text-stone-500">
            {formatLongDate(localDateIn(timezone, start))}
          </span>
        )}
        {formatTimeIn(timezone, start)}-{formatTimeIn(timezone, booking.endsAt)}
      </p>
      <div className="min-w-0 flex-1 space-y-1">
        <p>
          <span className="font-medium">{client.name}</span>
          {client.phone && (
            <>
              ,{' '}
              <a
                href={`tel:${client.phone}`}
                className="text-brand-700 hover:underline"
              >
                {client.phone}
              </a>
            </>
          )}
          {booking.status === 'CANCELLED' && (
            <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-500">
              Скасовано
            </span>
          )}
        </p>
        <p className="text-sm text-stone-600">
          {service.name} · {formatPrice(service)}
        </p>
        {booking.note && (
          <p className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700">
            {booking.note}
          </p>
        )}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}

function SetupChecklist({
  hasServices,
  hasHours,
}: {
  hasServices: boolean;
  hasHours: boolean;
}) {
  const steps = [
    { done: true, label: 'Профіль створено', href: '/dashboard/profile' },
    {
      done: hasServices,
      label: 'Додайте послуги',
      href: '/dashboard/services',
    },
    {
      done: hasHours,
      label: 'Вкажіть робочі години',
      href: '/dashboard/hours',
    },
  ];

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="font-semibold text-amber-900">
        Ще трохи, і клієнти зможуть записатися
      </h2>
      <p className="mt-1 text-sm text-amber-900/80">
        Ваша сторінка зʼявиться в каталозі, щойно буде хоча б одна послуга.
        Вільний час рахується з робочих годин.
      </p>
      <ol className="mt-4 grid gap-2 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.href}>
            <Link
              href={step.href}
              className={`flex items-center gap-3 rounded-xl border bg-white px-3.5 py-3 text-sm font-medium ${
                step.done
                  ? 'border-stone-200 text-stone-500'
                  : 'border-amber-300 text-stone-900 hover:border-amber-400'
              }`}
            >
              <span
                aria-hidden
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  step.done ? 'bg-brand-600 text-white' : 'bg-amber-200'
                }`}
              >
                {step.done ? '✓' : index + 1}
              </span>
              {step.label}
              <span className="sr-only">
                {step.done ? ' (готово)' : ' (не зроблено)'}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Stat({
  label,
  value,
  className = '',
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`card p-4 sm:p-5 ${className}`}>
      <dt className="text-sm text-stone-500">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** 1 запис, 2 записи, 5 записів: Ukrainian plural forms. */
function visits(count: number): string {
  const form = new Intl.PluralRules('uk-UA').select(count);
  const word =
    { one: 'запис', few: 'записи' }[form as 'one' | 'few'] ?? 'записів';
  return `${count} ${word}`;
}

function relativeDay(date: string, today: string): string {
  if (date === today) {
    return 'Сьогодні, ';
  }
  return date === addDays(today, 1) ? 'Завтра, ' : '';
}

function ScheduleSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="h-10 w-48 animate-pulse rounded-xl bg-stone-100" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="card h-24 animate-pulse bg-stone-100" />
        ))}
      </div>
      <div className="card h-64 animate-pulse bg-stone-100" />
    </div>
  );
}
