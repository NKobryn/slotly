import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-sm font-semibold text-brand-700">404</p>
      <h1 className="mt-2 text-3xl font-bold">Сторінку не знайдено</h1>
      <p className="mt-3 text-stone-600">
        Можливо, посилання застаріло або майстер змінив адресу профілю.
      </p>
      <Link href="/masters" className="btn-primary mt-8">
        До каталогу майстрів
      </Link>
    </div>
  );
}
