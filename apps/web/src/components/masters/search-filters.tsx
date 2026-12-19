import Form from 'next/form';
import Link from 'next/link';
import { type CatalogFilters, hasFilters } from '@/lib/catalog-query';

const CITIES = ['Київ', 'Львів', 'Одеса', 'Харків', 'Дніпро'];
const SPECIALTIES = [
  'Барбер',
  'Манікюр',
  'Масаж',
  'Психолог',
  'Брови та вії',
  'Репетитор з англійської',
  'Репетитор з математики',
];

/**
 * A plain GET form: filters end up in the URL, so results can be shared
 * and the back button works. next/form adds client-side navigation on top.
 */
export function SearchFilters({ filters }: { filters: CatalogFilters }) {
  return (
    <Form
      action="/masters"
      className="card grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
    >
      <div>
        <label htmlFor="q" className="label">
          Пошук
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Ім'я, послуга або спеціальність"
          className="input"
        />
      </div>
      <div>
        <label htmlFor="specialty" className="label">
          Спеціальність
        </label>
        <input
          id="specialty"
          name="specialty"
          list="specialties"
          defaultValue={filters.specialty}
          placeholder="Будь-яка"
          className="input"
        />
        <datalist id="specialties">
          {SPECIALTIES.map((specialty) => (
            <option key={specialty} value={specialty} />
          ))}
        </datalist>
      </div>
      <div>
        <label htmlFor="city" className="label">
          Місто
        </label>
        <select
          id="city"
          name="city"
          defaultValue={filters.city ?? ''}
          className="input"
        >
          <option value="">Усі міста</option>
          {CITIES.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1 sm:flex-none">
          Шукати
        </button>
        {hasFilters(filters) && (
          <Link href="/masters" className="btn-secondary">
            Скинути
          </Link>
        )}
      </div>
    </Form>
  );
}
