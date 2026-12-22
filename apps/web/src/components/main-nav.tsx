'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Головна' },
  { href: '/masters', label: 'Майстри' },
] as const;

/** Highlights the current section; needs the URL, so it streams in. */
export function MainNav() {
  return <MainNavLinks pathname={usePathname()} />;
}

/**
 * The same links without a highlight, for the prerendered shell: the URL of a
 * dynamic page is only known at request time.
 */
export function MainNavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Основна навігація" className="hidden sm:block">
      <ul className="flex items-center gap-1">
        {LINKS.map((link) => {
          const active =
            pathname !== undefined &&
            (link.href === '/'
              ? pathname === '/'
              : pathname.startsWith(link.href));
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
