import Form from 'next/form';
import Link from 'next/link';

const POPULAR = ['Барбер', 'Манікюр', 'Масаж', 'Психолог', 'Брови та вії'];

const STEPS = [
  {
    title: 'Знайдіть майстра',
    text: 'Пошук за послугою, містом чи іменем. Ціни видно одразу.',
  },
  {
    title: 'Оберіть вільний час',
    text: 'Розклад майстра оновлюється в реальному часі, без дзвінків і переписок.',
  },
  {
    title: 'Прийдіть на запис',
    text: 'Запис зберігається в кабінеті, його можна скасувати заздалегідь.',
  },
];

// No request data here, so Next.js prerenders this page at build time.
export default function HomePage() {
  return (
    <>
      <section className="border-b border-stone-200 bg-gradient-to-b from-brand-50 to-stone-50">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
            Запис до майстра за хвилину
          </h1>
          <p className="mt-4 max-w-xl text-lg text-stone-600">
            Барбери, майстри манікюру, психологи та репетитори. Оберіть послугу,
            подивіться вільний час і запишіться онлайн.
          </p>

          <Form
            action="/masters"
            className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="hero-search" className="sr-only">
              Послуга або майстер
            </label>
            <input
              id="hero-search"
              name="q"
              type="search"
              placeholder="Наприклад, стрижка або манікюр"
              className="input py-3 text-base"
            />
            <button type="submit" className="btn-primary px-6 py-3">
              Знайти
            </button>
          </Form>

          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-stone-500">Популярне:</span>
            {POPULAR.map((specialty) => (
              <Link
                key={specialty}
                href={{ pathname: '/masters', query: { specialty } }}
                className="rounded-full border border-stone-300 bg-white px-3 py-1 text-stone-700 hover:border-brand-500 hover:text-brand-700"
              >
                {specialty}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold">Як це працює</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="card p-6">
              <span className="flex size-9 items-center justify-center rounded-full bg-brand-600 font-semibold text-white">
                {index + 1}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{step.text}</p>
            </li>
          ))}
        </ol>

        <div className="card mt-12 flex flex-col items-start justify-between gap-4 bg-brand-900 p-8 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold">Ви майстер?</h2>
            <p className="mt-1 text-brand-100">
              Створіть профіль, додайте послуги й графік. Клієнти
              записуватимуться самі.
            </p>
          </div>
          <Link
            href={{ pathname: '/register', query: { role: 'MASTER' } }}
            className="btn bg-white text-brand-900 hover:bg-brand-50"
          >
            Зареєструватися як майстер
          </Link>
        </div>
      </section>
    </>
  );
}
