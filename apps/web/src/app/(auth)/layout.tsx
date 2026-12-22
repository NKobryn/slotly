import { CalendarCheck, Clock, ShieldCheck } from 'lucide-react';

const POINTS = [
  { icon: Clock, text: 'Вільний час майстра видно одразу' },
  { icon: CalendarCheck, text: 'Підтвердження і нагадування на пошту' },
  { icon: ShieldCheck, text: 'Скасувати можна в кілька кліків' },
];

/** Shared frame for the sign in and sign up pages: a form and a branded panel. */
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="bg-dots fade-edges pointer-events-none absolute inset-0 -z-10"
      />
      <div className="mx-auto grid max-w-5xl items-stretch gap-8 px-4 py-12 sm:py-16 lg:grid-cols-2">
        <div className="card p-6 shadow-xl shadow-brand-900/5 sm:p-8">
          {children}
        </div>

        <aside
          aria-hidden
          className="relative isolate hidden overflow-hidden rounded-2xl bg-brand-900 p-10 text-white lg:flex lg:flex-col lg:justify-between"
        >
          <div className="bg-lines absolute inset-0 -z-10" />
          <div className="absolute -right-20 -bottom-20 -z-10 size-72 rounded-full bg-brand-500/40 blur-3xl" />
          <div>
            <p className="text-xs font-semibold tracking-widest text-gold-400 uppercase">
              Slotly
            </p>
            <p className="mt-4 font-display text-3xl leading-snug font-semibold">
              Ваш час у майстра, без дзвінків і переписок
            </p>
          </div>
          <ul className="mt-10 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-brand-100">
                <span className="flex size-9 items-center justify-center rounded-xl bg-white/10 text-gold-400">
                  <Icon className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
