import Link from 'next/link';
import { logout } from '@/actions/auth';
import { getCurrentUser } from '@/lib/session';
import { Avatar } from './avatar';

const ROLE_LABEL = { CLIENT: 'Клієнт', MASTER: 'Майстер' } as const;

export async function UserNav() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className="btn-ghost">
          Увійти
        </Link>
        <Link href="/register" className="btn-primary">
          Реєстрація
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {user.role === 'MASTER' ? (
        <Link href="/dashboard" className="btn-ghost">
          Кабінет
        </Link>
      ) : (
        <Link href="/bookings" className="btn-ghost">
          Мої записи
        </Link>
      )}
      <Avatar name={user.name} size="sm" />
      <div className="hidden text-right leading-tight sm:block">
        <p className="text-sm font-medium">{user.name}</p>
        <p className="text-xs text-stone-500">{ROLE_LABEL[user.role]}</p>
      </div>
      <form action={logout}>
        <button type="submit" className="btn-ghost">
          Вийти
        </button>
      </form>
    </div>
  );
}
