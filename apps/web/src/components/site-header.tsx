import { Suspense } from 'react';
import { Logo } from './logo';
import { MainNav } from './main-nav';
import { UserNav } from './user-nav';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-8">
          <Logo />
          <MainNav />
        </div>

        {/* Reads the session cookie, so it renders per request; the rest of the header is static. */}
        <Suspense fallback={<div className="h-9 w-40" aria-hidden />}>
          <UserNav />
        </Suspense>
      </div>
    </header>
  );
}
