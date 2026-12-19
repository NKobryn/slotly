import type { Money } from './types';

export function formatPrice({ priceCents, currency }: Money): string {
  if (priceCents === 0) {
    return 'Безкоштовно';
  }
  return new Intl.NumberFormat('uk-UA', {
    style: 'currency',
    currency,
    minimumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
  }).format(priceCents / 100);
}

/** 90 -> "1 год 30 хв" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h > 0 && `${h} год`, m > 0 && `${m} хв`].filter(Boolean).join(' ');
}

/** 540 -> "09:00" */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(minutes === 1440 ? 24 : h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Weekdays in Ukrainian order (Monday first), with the API's dayOfWeek numbers. */
export const WEEK: { dayOfWeek: number; label: string }[] = [
  { dayOfWeek: 1, label: 'Понеділок' },
  { dayOfWeek: 2, label: 'Вівторок' },
  { dayOfWeek: 3, label: 'Середа' },
  { dayOfWeek: 4, label: 'Четвер' },
  { dayOfWeek: 5, label: "П'ятниця" },
  { dayOfWeek: 6, label: 'Субота' },
  { dayOfWeek: 0, label: 'Неділя' },
];

/** "Олег Коваль" -> "ОК" */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}
