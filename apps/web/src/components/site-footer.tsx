import Link from 'next/link';
import { Logo } from './logo';

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1fr_auto_auto]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm text-stone-500">
            Онлайн-запис до незалежних майстрів: барберів, майстрів манікюру,
            психологів і репетиторів.
          </p>
        </div>
        <nav aria-label="Клієнтам" className="text-sm">
          <p className="font-semibold text-stone-900">Клієнтам</p>
          <ul className="mt-3 space-y-2 text-stone-600">
            <li>
              <Link href="/masters" className="hover:text-brand-700">
                Знайти майстра
              </Link>
            </li>
            <li>
              <Link href="/bookings" className="hover:text-brand-700">
                Мої записи
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Майстрам" className="text-sm">
          <p className="font-semibold text-stone-900">Майстрам</p>
          <ul className="mt-3 space-y-2 text-stone-600">
            <li>
              <Link
                href={{ pathname: '/register', query: { role: 'MASTER' } }}
                className="hover:text-brand-700"
              >
                Почати приймати записи
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="hover:text-brand-700">
                Кабінет майстра
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-stone-100">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-stone-500 sm:flex-row sm:justify-between">
          <p>
            © 2026 Slotly. Навчальний портфоліо-проєкт.{' '}
            <Link href="/privacy" className="underline hover:text-brand-700">
              Політика конфіденційності
            </Link>
          </p>
          <p>Next.js · NestJS · PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
