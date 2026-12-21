import type { Metadata } from 'next';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import { requireProfile } from '@/lib/dashboard-data';
import type { WeeklySchedule } from '@/lib/types';
import { WeekEditor } from './week-editor';

export const metadata: Metadata = { title: 'Робочі години' };

export default function HoursPage() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Робочі години</h1>
        <p className="mt-1 text-stone-600">
          З цих годин рахується вільний час для запису. Перерву на обід додайте
          як окремий проміжок.
        </p>
      </header>
      <Suspense
        fallback={<div className="card h-[32rem] animate-pulse bg-stone-100" />}
      >
        <Hours />
      </Suspense>
    </div>
  );
}

async function Hours() {
  const { token } = await requireProfile('/dashboard/hours');
  const schedule = await api<WeeklySchedule>('/masters/me/working-hours', {
    token,
  });
  return (
    <WeekEditor intervals={schedule.intervals} timezone={schedule.timezone} />
  );
}
