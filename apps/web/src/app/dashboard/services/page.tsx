import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { setServiceActive } from '@/actions/dashboard';
import { SubmitButton } from '@/components/form/submit-button';
import { api } from '@/lib/api';
import { requireProfile } from '@/lib/dashboard-data';
import { formatDuration, formatPrice } from '@/lib/format';
import type { OwnService } from '@/lib/types';
import { ServiceForm } from './service-form';

export const metadata: Metadata = { title: 'Послуги' };

export default function ServicesPage({
  searchParams,
}: PageProps<'/dashboard/services'>) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Послуги</h1>
        <p className="mt-1 text-stone-600">
          Клієнти бачать активні послуги і записуються на одну з них.
        </p>
      </header>
      <Suspense
        fallback={<div className="card h-96 animate-pulse bg-stone-100" />}
      >
        <Services searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Services({
  searchParams,
}: Pick<PageProps<'/dashboard/services'>, 'searchParams'>) {
  const [{ token }, query] = await Promise.all([
    requireProfile('/dashboard/services'),
    searchParams,
  ]);
  const services = await api<OwnService[]>('/masters/me/services', { token });
  // The form of one service opens while ?edit=<id> is in the URL.
  const editing = typeof query.edit === 'string' ? query.edit : undefined;
  const active = services.filter((service) => service.isActive);
  const hidden = services.filter((service) => !service.isActive);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-8">
        <ServiceList
          title="Активні"
          services={active}
          editing={editing}
          empty="Поки немає жодної послуги. Додайте першу, щоб клієнти могли записатися."
        />
        {hidden.length > 0 && (
          <ServiceList
            title="Приховані"
            hint="Клієнти їх не бачать, наявні записи на них залишаються."
            services={hidden}
            editing={editing}
          />
        )}
      </div>

      <aside className="card p-5 lg:sticky lg:top-24">
        <h2 className="mb-4 text-lg font-semibold">Нова послуга</h2>
        <ServiceForm />
      </aside>
    </div>
  );
}

function ServiceList({
  title,
  hint,
  services,
  editing,
  empty,
}: {
  title: string;
  hint?: string;
  services: OwnService[];
  editing?: string;
  empty?: string;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <p className="text-sm text-stone-500">{hint}</p>}
      </div>
      {services.length === 0 ? (
        <p className="card px-5 py-10 text-center text-stone-600">{empty}</p>
      ) : (
        <ul className="card divide-y divide-stone-100">
          {services.map((service) => (
            <li key={service.id} className="p-5">
              {service.id === editing ? (
                <ServiceForm service={service} />
              ) : (
                <ServiceRow service={service} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ServiceRow({ service }: { service: OwnService }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className={service.isActive ? '' : 'text-stone-500'}>
        <p className="font-semibold">{service.name}</p>
        <p className="text-sm text-stone-600">
          {formatDuration(service.durationMinutes)} · {formatPrice(service)}
        </p>
        {service.description && (
          <p className="mt-1 text-sm text-stone-500">{service.description}</p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <Link
          href={`/dashboard/services?edit=${service.id}`}
          className="btn-ghost"
          scroll={false}
        >
          Змінити
        </Link>
        <form action={setServiceActive}>
          <input type="hidden" name="id" value={service.id} />
          <input
            type="hidden"
            name="active"
            value={String(!service.isActive)}
          />
          <SubmitButton
            pendingText="..."
            className={service.isActive ? 'btn-ghost' : 'btn-secondary'}
          >
            {service.isActive ? 'Приховати' : 'Показати знову'}
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}
