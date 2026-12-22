import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ApiError, api } from '@/lib/api';
import {
  addDays,
  dateStrip,
  dayOfWeekOf,
  firstWorkingDay,
  formatDayChip,
  formatLongDate,
  formatTimeIn,
  type LocalDate,
  localDateIn,
  MAX_DAYS_AHEAD,
} from '@/lib/booking-dates';
import {
  type BookingSelection,
  bookingHref,
  parseBookingQuery,
} from '@/lib/booking-query';
import { formatDuration, formatPrice } from '@/lib/format';
import { getMaster } from '@/lib/masters';
import { getCurrentUser } from '@/lib/session';
import type { DaySlots, PublicMasterProfile, Service, Slot } from '@/lib/types';
import { ResendConfirmation } from '@/components/auth/resend-confirmation';
import { BookingForm } from './booking-form';

export async function generateMetadata({
  params,
}: PageProps<'/masters/[slug]/book'>): Promise<Metadata> {
  const { slug } = await params;
  const master = await getMaster(slug);
  return { title: `Онлайн-запис: ${master.displayName}` };
}

export default function BookPage({
  params,
  searchParams,
}: PageProps<'/masters/[slug]/book'>) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      {/* Everything depends on the URL and the clock, so it streams in per request. */}
      <Suspense fallback={<BookingSkeleton />}>
        <BookingFlow params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BookingFlow({
  params,
  searchParams,
}: PageProps<'/masters/[slug]/book'>) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const master = await getMaster(slug);

  // "Today" is the master's today: a client in another time zone still sees
  // the master's calendar, the same one the API checks bookings against.
  const today = localDateIn(master.timezone, new Date());
  const workingDays = new Set(master.workingHours.map((i) => i.dayOfWeek));
  const selection = parseBookingQuery(query, {
    serviceIds: master.services.map((service) => service.id),
    today,
    // Opening the page on a Sunday shouldn't start with an empty day off.
    defaultDate: firstWorkingDay(today, workingDays),
  });

  return (
    <>
      <Link
        href={`/masters/${master.slug}`}
        className="text-sm text-stone-500 hover:text-stone-800"
      >
        ← {master.displayName}
      </Link>
      <p className="mt-4 text-sm font-semibold text-brand-700">Онлайн-запис</p>
      <h1 className="text-3xl font-bold">{master.displayName}</h1>

      {selection ? (
        <BookingSteps
          master={master}
          selection={selection}
          today={today}
          workingDays={workingDays}
        />
      ) : (
        <div className="card mt-6 px-6 py-16 text-center">
          <h2 className="text-lg font-semibold">Записатися поки не можна</h2>
          <p className="mt-1 text-stone-600">Майстер ще не додав послуги.</p>
        </div>
      )}
    </>
  );
}

async function BookingSteps({
  master,
  selection,
  today,
  workingDays,
}: {
  master: PublicMasterProfile;
  selection: BookingSelection;
  today: LocalDate;
  workingDays: ReadonlySet<number>;
}) {
  const service = master.services.find((s) => s.id === selection.serviceId)!;
  const [daySlots, user] = await Promise.all([
    getDaySlots(master.slug, service.id, selection.date),
    getCurrentUser(),
  ]);

  // A slot from the URL counts only if it is still free right now.
  const chosen = selection.start
    ? daySlots.slots.find((slot) => slot.startsAt === selection.start)
    : undefined;

  return (
    <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-8">
        <Step number={1} title="Послуга">
          <ServicePicker
            slug={master.slug}
            services={master.services}
            selection={selection}
          />
        </Step>

        <Step number={2} title="День">
          <DatePicker
            slug={master.slug}
            selection={selection}
            today={today}
            workingDays={workingDays}
          />
        </Step>

        <Step number={3} title="Час">
          <SlotPicker
            slug={master.slug}
            selection={selection}
            slots={daySlots.slots}
            isDayOff={!workingDays.has(dayOfWeekOf(selection.date))}
            today={today}
          />
          <p className="mt-3 text-xs text-stone-500">
            Час указано за часовим поясом майстра ({master.timezone})
          </p>
        </Step>
      </div>

      <aside className="card space-y-5 p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-bold">Ваш запис</h2>
        <dl className="space-y-3 text-sm">
          <SummaryRow label="Майстер" value={master.displayName} />
          <SummaryRow
            label="Послуга"
            value={`${service.name}, ${formatDuration(service.durationMinutes)}`}
          />
          <SummaryRow label="День" value={formatLongDate(selection.date)} />
          <SummaryRow
            label="Час"
            value={
              chosen
                ? `${chosen.time}-${formatTimeIn(master.timezone, chosen.endsAt)}`
                : 'не обрано'
            }
          />
          <SummaryRow label="Вартість" value={formatPrice(service)} strong />
        </dl>

        {!selection.start ? (
          <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-600">
            Оберіть вільний час, щоб продовжити.
          </p>
        ) : !chosen ? (
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800"
          >
            Цей час уже недоступний. Оберіть, будь ласка, інший.
          </p>
        ) : !user ? (
          <div className="space-y-2">
            <Link
              href={`/login?next=${encodeURIComponent(
                bookingHref(master.slug, {
                  serviceId: service.id,
                  date: selection.date,
                  start: chosen.startsAt,
                }),
              )}`}
              className="btn-primary w-full"
            >
              Увійти, щоб записатися
            </Link>
            <p className="text-center text-xs text-stone-500">
              Після входу ви повернетеся сюди з обраним часом.
            </p>
          </div>
        ) : user.role === 'MASTER' ? (
          <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-600">
            Ви увійшли як майстер. Записуватися можуть лише клієнти.
          </p>
        ) : !user.emailVerifiedAt ? (
          <div className="space-y-3 rounded-xl border border-gold-400/50 bg-gold-100/60 p-4 text-sm text-brand-950">
            <p>
              Щоб записатися, підтвердіть пошту <strong>{user.email}</strong>:
              відкрийте лист від Slotly і натисніть кнопку в ньому.
            </p>
            <ResendConfirmation />
          </div>
        ) : (
          <BookingForm
            key={chosen.startsAt}
            slug={master.slug}
            serviceId={service.id}
            date={selection.date}
            startsAt={chosen.startsAt}
          />
        )}
      </aside>
    </div>
  );
}

/**
 * Free slots of a day. A date that is already "yesterday" for the API (the
 * page was opened right before midnight) simply has no slots.
 */
async function getDaySlots(
  slug: string,
  serviceId: string,
  date: LocalDate,
): Promise<Pick<DaySlots, 'slots'>> {
  try {
    return await api<DaySlots>(
      `/masters/${encodeURIComponent(slug)}/slots?${new URLSearchParams({ serviceId, date })}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      return { slots: [] };
    }
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`step-${number}`}>
      <h2
        id={`step-${number}`}
        className="mb-3 flex items-center gap-2.5 text-lg font-bold"
      >
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-brand-600 text-sm text-white">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ServicePicker({
  slug,
  services,
  selection,
}: {
  slug: string;
  services: Service[];
  selection: BookingSelection;
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {services.map((service) => {
        const selected = service.id === selection.serviceId;
        return (
          <li key={service.id}>
            {/* Changing the service keeps the day but drops the time: durations differ. */}
            <Link
              href={bookingHref(slug, {
                serviceId: service.id,
                date: selection.date,
              })}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={`card flex h-full items-start justify-between gap-3 p-4 transition-colors ${
                selected
                  ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100'
                  : 'hover:border-stone-300'
              }`}
            >
              <span>
                <span className="block font-medium">{service.name}</span>
                <span className="mt-0.5 block text-sm text-stone-500">
                  {formatDuration(service.durationMinutes)}
                </span>
              </span>
              <span className="shrink-0 font-semibold">
                {formatPrice(service)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function DatePicker({
  slug,
  selection,
  today,
  workingDays,
}: {
  slug: string;
  selection: BookingSelection;
  today: LocalDate;
  workingDays: ReadonlySet<number>;
}) {
  const strip = dateStrip(selection.date, today);
  const hrefFor = (date: LocalDate) =>
    bookingHref(slug, { serviceId: selection.serviceId, date });

  return (
    <div className="flex items-stretch gap-2">
      <StripArrow
        href={strip.previous && hrefFor(strip.previous)}
        label="Попередні дні"
      >
        ‹
      </StripArrow>
      <ul className="grid flex-1 grid-cols-7 gap-1.5 sm:gap-2">
        {strip.days.map((date) => {
          const chip = formatDayChip(date);
          const selected = date === selection.date;
          const dayOff = !workingDays.has(dayOfWeekOf(date));
          const content = (
            <>
              <span className="text-xs uppercase">
                {date === today ? 'сьог.' : chip.weekday}
              </span>
              <span className="text-lg font-semibold">{chip.day}</span>
              <span className="hidden text-xs sm:block">{chip.month}</span>
            </>
          );
          const base =
            'flex flex-col items-center rounded-xl border py-2 leading-tight transition-colors';

          return (
            <li key={date}>
              {dayOff && !selected ? (
                <span
                  className={`${base} border-transparent text-stone-300`}
                  title="Вихідний"
                >
                  {content}
                  <span className="sr-only">, вихідний</span>
                </span>
              ) : (
                <Link
                  href={hrefFor(date)}
                  scroll={false}
                  aria-current={selected ? 'date' : undefined}
                  aria-label={formatLongDate(date)}
                  className={`${base} ${
                    selected
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-stone-200 bg-white hover:border-brand-500'
                  }`}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <StripArrow href={strip.next && hrefFor(strip.next)} label="Наступні дні">
        ›
      </StripArrow>
    </div>
  );
}

function StripArrow({
  href,
  label,
  children,
}: {
  href?: string;
  label: string;
  children: React.ReactNode;
}) {
  const className =
    'flex w-9 shrink-0 items-center justify-center rounded-xl border text-xl';
  return href ? (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className={`${className} border-stone-200 bg-white hover:border-brand-500`}
    >
      {children}
    </Link>
  ) : (
    <span
      aria-hidden
      className={`${className} border-transparent text-stone-300`}
    >
      {children}
    </span>
  );
}

function SlotPicker({
  slug,
  selection,
  slots,
  isDayOff,
  today,
}: {
  slug: string;
  selection: BookingSelection;
  slots: Slot[];
  isDayOff: boolean;
  today: LocalDate;
}) {
  if (slots.length === 0) {
    const nextDay = addDays(selection.date, 1);
    const canGoNext = nextDay <= addDays(today, MAX_DAYS_AHEAD);
    return (
      <div className="card px-6 py-10 text-center">
        <p className="font-medium">
          {isDayOff
            ? 'Цього дня майстер не працює'
            : 'На цей день вільного часу немає'}
        </p>
        {canGoNext && (
          <Link
            href={bookingHref(slug, {
              serviceId: selection.serviceId,
              date: nextDay,
            })}
            scroll={false}
            className="btn-secondary mt-4"
          >
            Наступний день →
          </Link>
        )}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {slots.map((slot) => {
        const selected = slot.startsAt === selection.start;
        return (
          <li key={slot.startsAt}>
            <Link
              href={bookingHref(slug, {
                serviceId: selection.serviceId,
                date: selection.date,
                start: slot.startsAt,
              })}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={`block rounded-xl border py-2.5 text-center text-sm font-medium transition-colors ${
                selected
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-stone-200 bg-white hover:border-brand-500'
              }`}
            >
              {slot.time}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SummaryRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-500">{label}</dt>
      <dd
        className={`text-right ${strong ? 'text-base font-bold' : 'font-medium'}`}
      >
        {value}
      </dd>
    </div>
  );
}

function BookingSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="h-9 w-72 animate-pulse rounded-xl bg-stone-100" />
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card h-28 animate-pulse bg-stone-100" />
          <div className="card h-20 animate-pulse bg-stone-100" />
          <div className="card h-40 animate-pulse bg-stone-100" />
        </div>
        <div className="card h-80 animate-pulse bg-stone-100" />
      </div>
    </div>
  );
}
