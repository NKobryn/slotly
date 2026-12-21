import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getOwnProfile, requireMaster } from '@/lib/dashboard-data';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'Профіль' };

export default function ProfilePage() {
  return (
    <Suspense
      fallback={<div className="card h-[32rem] animate-pulse bg-stone-100" />}
    >
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { user, token } = await requireMaster('/dashboard/profile');
  const profile = await getOwnProfile(token);

  return (
    <div className="max-w-2xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold">
          {profile ? 'Профіль' : 'Створіть свою сторінку'}
        </h1>
        <p className="mt-1 text-stone-600">
          {profile
            ? 'Так вас бачать клієнти в каталозі й на вашій сторінці.'
            : 'Крок 1 з 3. Далі додасте послуги й робочі години, і клієнти зможуть записатися.'}
        </p>
      </header>
      <div className="card p-6">
        <ProfileForm profile={profile} defaultName={user.name} />
      </div>
    </div>
  );
}
