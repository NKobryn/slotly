import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Avatar } from '@/components/avatar';
import { bookingHref } from '@/lib/booking-query';
import { formatDuration, formatMinutes, formatPrice, WEEK } from '@/lib/format';
import { getMaster } from '@/lib/masters';
import type { WorkingInterval } from '@/lib/types';

export async function generateMetadata({
  params,
}: PageProps<'/masters/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const master = await getMaster(slug);
  return {
    title: `${master.displayName}, ${master.specialty.toLowerCase()}`,
    description: master.bio ?? undefined,
  };
}

export default function MasterPage({ params }: PageProps<'/masters/[slug]'>) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/masters"
        className="text-sm text-stone-500 hover:text-stone-800"
      >
        ← Усі майстри
      </Link>
      <Suspense fallback={<ProfileSkeleton />}>
        <MasterProfile params={params} />
      </Suspense>
    </div>
  );
}

async function MasterProfile({
  params,
}: Pick<PageProps<'/masters/[slug]'>, 'params'>) {
  const { slug } = await params;
  const master = await getMaster(slug);

  return (
    <div className="mt-6 space-y-8">
      <section className="card flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
        <Avatar name={master.displayName} size="lg" />
        <div>
          <h1 className="text-3xl font-bold">{master.displayName}</h1>
          <p className="mt-1 text-lg text-brand-700">{master.specialty}</p>
          {master.city && <p className="text-stone-500">{master.city}</p>}
          {master.bio && (
            <p className="mt-3 max-w-2xl text-stone-700">{master.bio}</p>
          )}
        </div>
        {master.services.length > 0 && (
          <Link
            href={bookingHref(master.slug, {
              serviceId: master.services[0].id,
            })}
            className="btn-primary sm:ml-auto sm:self-center"
          >
            Записатися онлайн
          </Link>
        )}
      </section>

      <div className="grid gap-8 md:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="text-xl font-bold">Послуги</h2>
          {master.services.length === 0 ? (
            <p className="mt-3 text-stone-600">Майстер ще не додав послуги.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {master.services.map((service) => (
                <li
                  key={service.id}
                  className="card flex items-start justify-between gap-4 p-4"
                >
                  <div>
                    <h3 className="font-medium">{service.name}</h3>
                    {service.description && (
                      <p className="mt-1 text-sm text-stone-600">
                        {service.description}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-stone-500">
                      {formatDuration(service.durationMinutes)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <p className="font-semibold">{formatPrice(service)}</p>
                    <Link
                      href={bookingHref(master.slug, { serviceId: service.id })}
                      className="btn-secondary px-3 py-1.5"
                      aria-label={`Записатися: ${service.name}`}
                    >
                      Записатися
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-xl font-bold">Графік роботи</h2>
          <WeeklySchedule intervals={master.workingHours} />
          <p className="mt-2 text-xs text-stone-500">
            Час указано за часовим поясом майстра ({master.timezone})
          </p>
        </section>
      </div>
    </div>
  );
}

function WeeklySchedule({ intervals }: { intervals: WorkingInterval[] }) {
  return (
    <dl className="card mt-4 divide-y divide-stone-100">
      {WEEK.map(({ dayOfWeek, label }) => {
        const day = intervals.filter((i) => i.dayOfWeek === dayOfWeek);
        return (
          <div
            key={dayOfWeek}
            className="flex justify-between gap-4 px-4 py-2.5 text-sm"
          >
            <dt className="text-stone-600">{label}</dt>
            <dd
              className={
                day.length ? 'text-right font-medium' : 'text-stone-400'
              }
            >
              {day.length
                ? day
                    .map(
                      (i) =>
                        `${formatMinutes(i.startMinute)}-${formatMinutes(i.endMinute)}`,
                    )
                    .join(', ')
                : 'Вихідний'}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mt-6 space-y-8" aria-hidden>
      <div className="card h-40 animate-pulse bg-stone-100" />
      <div className="grid gap-8 md:grid-cols-[3fr_2fr]">
        <div className="card h-64 animate-pulse bg-stone-100" />
        <div className="card h-64 animate-pulse bg-stone-100" />
      </div>
    </div>
  );
}
