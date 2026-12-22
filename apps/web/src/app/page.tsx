import {
  ArrowRight,
  BellRing,
  Brain,
  CalendarCheck,
  CalendarClock,
  Check,
  Dumbbell,
  Eye,
  GraduationCap,
  Hand,
  Scissors,
  Search,
  Sparkles,
} from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';

const POPULAR = ['Барбер', 'Манікюр', 'Масаж', 'Психолог', 'Брови та вії'];

const SPECIALTIES = [
  { name: 'Барбер', icon: Scissors },
  { name: 'Манікюр', icon: Hand },
  { name: 'Психолог', icon: Brain },
  { name: 'Репетитор', icon: GraduationCap },
  { name: 'Масаж', icon: Dumbbell },
  { name: 'Брови та вії', icon: Eye },
];

const STEPS = [
  {
    icon: Search,
    title: 'Знайдіть майстра',
    text: 'Пошук за послугою, містом чи іменем. Ціни видно одразу.',
  },
  {
    icon: CalendarClock,
    title: 'Оберіть вільний час',
    text: 'Розклад майстра оновлюється в реальному часі, без дзвінків і переписок.',
  },
  {
    icon: CalendarCheck,
    title: 'Прийдіть на запис',
    text: 'Підтвердження і нагадування приходять на пошту, скасувати можна в кабінеті.',
  },
];

// No request data here, so Next.js prerenders this page at build time.
export default function HomePage() {
  return (
    <>
      <Hero />
      <Specialties />
      <HowItWorks />
      <ForMasters />
    </>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-stone-200 bg-gradient-to-b from-brand-50/70 via-white to-stone-50">
      {/* Background: soft colour spots and a dot grid fading to the edges. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dots fade-edges absolute inset-0" />
        <div className="absolute -top-32 right-[-10%] size-[34rem] rounded-full bg-brand-200/50 blur-3xl" />
        <div className="absolute -bottom-40 left-[-10%] size-[28rem] rounded-full bg-gold-100/80 blur-3xl" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-xs font-semibold tracking-wide text-brand-700 uppercase">
            <Sparkles className="size-3.5" aria-hidden />
            Онлайн-запис без дзвінків
          </p>
          <h1 className="mt-5 font-display text-4xl leading-[1.1] font-semibold tracking-tight text-stone-900 sm:text-6xl">
            Запис до майстра{' '}
            <span className="relative whitespace-nowrap text-brand-600">
              за хвилину
              <svg
                aria-hidden
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
                className="absolute -bottom-2 left-0 h-3 w-full"
              >
                <path
                  d="M2 9c40-6 120-8 196-3"
                  fill="none"
                  className="stroke-gold-400"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-stone-600">
            Барбери, майстри манікюру, психологи та репетитори. Оберіть послугу,
            подивіться вільний час і запишіться онлайн.
          </p>

          <Form
            action="/masters"
            className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-2 shadow-lg shadow-brand-900/5 sm:flex-row"
          >
            <label htmlFor="hero-search" className="sr-only">
              Послуга або майстер
            </label>
            <div className="relative flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-stone-400"
              />
              <input
                id="hero-search"
                name="q"
                type="search"
                placeholder="Наприклад, стрижка або манікюр"
                className="w-full rounded-xl py-3 pr-3 pl-11 text-base placeholder:text-stone-400 focus:outline-none"
              />
            </div>
            <button type="submit" className="btn-primary px-6 py-3">
              Знайти
            </button>
          </Form>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-stone-500">Популярне:</span>
            {POPULAR.map((specialty) => (
              <Link
                key={specialty}
                href={{ pathname: '/masters', query: { specialty } }}
                className="rounded-full border border-stone-200 bg-white/80 px-3 py-1 text-stone-700 transition-colors hover:border-brand-400 hover:text-brand-700"
              >
                {specialty}
              </Link>
            ))}
          </div>
        </div>

        <BookingPreview />
      </div>
    </section>
  );
}

/** An illustration made of UI pieces: what booking in Slotly looks like. */
function BookingPreview() {
  const times = ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'];

  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md lg:mr-0">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-grid fade-edges" />

      <div className="card rotate-1 p-6 shadow-xl shadow-brand-900/10">
        <div className="flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-full bg-brand-100 text-lg font-semibold text-brand-700">
            АК
          </span>
          <div>
            <p className="font-semibold">Анна Коваль</p>
            <p className="text-sm text-stone-500">Психолог · Львів</p>
          </div>
          <span className="ml-auto rounded-full bg-gold-100 px-2.5 py-1 text-xs font-semibold text-brand-800">
            від 900 ₴
          </span>
        </div>

        <p className="mt-6 text-sm font-semibold text-stone-700">
          Вільний час, пʼятниця
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {times.map((time) => (
            <span
              key={time}
              className={`rounded-xl border py-2 text-center text-sm font-medium ${
                time === '14:00'
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-stone-200 text-stone-700'
              }`}
            >
              {time}
            </span>
          ))}
        </div>
        <span className="btn-primary mt-5 w-full">Записатися на 14:00</span>
      </div>

      <div className="card absolute -bottom-8 -left-4 flex items-center gap-3 p-3.5 pr-5 shadow-lg shadow-brand-900/10 sm:-left-10">
        <span className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-white">
          <Check className="size-5" />
        </span>
        <div className="text-sm leading-tight">
          <p className="font-semibold">Запис підтверджено</p>
          <p className="text-stone-500">Пт, 27 грудня · 14:00</p>
        </div>
      </div>

      <div className="card absolute -top-6 -right-2 flex items-center gap-2.5 p-3 pr-4 shadow-lg shadow-brand-900/10 sm:-right-8">
        <span className="flex size-8 items-center justify-center rounded-full bg-gold-100 text-brand-700">
          <BellRing className="size-4" />
        </span>
        <p className="text-sm font-medium">Нагадування за добу</p>
      </div>
    </div>
  );
}

function Specialties() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <SectionHeading
        eyebrow="Категорії"
        title="Майстри для всього, що важливо"
      />
      <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {SPECIALTIES.map(({ name, icon: Icon }) => (
          <li key={name}>
            {/* A text search: "Репетитор" also finds "Репетитор з англійської". */}
            <Link
              href={{ pathname: '/masters', query: { q: name } }}
              className="card group flex flex-col items-center gap-3 px-4 py-6 text-center transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-brand-900/5"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                <Icon className="size-6" aria-hidden />
              </span>
              <span className="text-sm font-semibold">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="relative isolate border-y border-stone-200 bg-white">
      <div
        aria-hidden
        className="bg-grid fade-edges pointer-events-none absolute inset-0 -z-10"
      />
      <div className="mx-auto max-w-6xl px-4 py-20">
        <SectionHeading eyebrow="Як це працює" title="Три кроки до запису" />
        <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-6">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="relative">
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className="absolute top-7 left-16 hidden h-px w-[calc(100%-4rem)] border-t border-dashed border-brand-200 sm:block"
                />
              )}
              <span className="relative flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-900/20">
                <Icon className="size-6" aria-hidden />
                <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-gold-400 text-xs font-bold text-brand-950">
                  {index + 1}
                </span>
              </span>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-stone-600">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ForMasters() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <div className="relative isolate overflow-hidden rounded-3xl bg-brand-900 px-6 py-12 text-white sm:px-12">
        <div aria-hidden className="bg-lines absolute inset-0 -z-10" />
        <div
          aria-hidden
          className="absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-brand-500/40 blur-3xl"
        />
        <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-widest text-gold-400 uppercase">
              Для майстрів
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">
              Клієнти записуються самі, поки ви працюєте
            </h2>
            <p className="mt-4 text-brand-100">
              Створіть сторінку, додайте послуги й робочі години. Slotly рахує
              вільний час, не дає записатися двічі на одну годину і нагадує
              клієнтам про візит.
            </p>
          </div>
          <Link
            href={{ pathname: '/register', query: { role: 'MASTER' } }}
            className="btn shrink-0 bg-white px-6 py-3 text-brand-900 hover:bg-brand-50"
          >
            Почати безкоштовно
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
}: {
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold tracking-widest text-brand-600 uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
    </div>
  );
}
