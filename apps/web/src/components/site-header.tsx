import Link from 'next/link';
import { Suspense } from 'react';
import { UserNav } from './user-nav';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="text-xl font-bold tracking-tight text-brand-700"
          >
            Slotly
          </Link>
          <nav className="hidden sm:block">
            <Link
              href="/masters"
              className="text-sm font-medium text-stone-600 hover:text-stone-900"
            >
              Майстри
            </Link>
          </nav>
        </div>

        {/* Reads the session cookie, so it renders per request; the rest of the header is static. */}
        <Suspense fallback={<div className="h-9 w-40" aria-hidden />}>
          <UserNav />
        </Suspense>
      </div>
    </header>
  );
}
