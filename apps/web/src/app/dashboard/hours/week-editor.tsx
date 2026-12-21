'use client';

import { useActionState, useState } from 'react';
import { type FormState, saveWorkingHours } from '@/actions/dashboard';
import { FormError } from '@/components/form/form-error';
import { SubmitButton } from '@/components/form/submit-button';
import type { WorkingInterval } from '@/lib/types';
import {
  copyToWeekdays,
  type DayDraft,
  DEFAULT_RANGE,
  fromWeekDraft,
  type TimeRange,
  toWeekDraft,
} from '@/lib/week-editor';

const MONDAY = 1;

/**
 * The whole week in one form, saved with one PUT. Mistakes are shown next to
 * their day while typing, with the same rules the API checks.
 */
export function WeekEditor({
  intervals,
  timezone,
}: {
  intervals: WorkingInterval[];
  timezone: string;
}) {
  const [days, setDays] = useState(() => toWeekDraft(intervals));
  const [state, formAction] = useActionState<FormState, FormData>(
    saveWorkingHours,
    {},
  );

  const result = fromWeekDraft(days);
  const hasErrors = Object.keys(result.errors).length > 0;
  // After a save the page re-renders with the saved list, so this compares
  // the editor with what is really in the database.
  const dirty =
    JSON.stringify(result.intervals) !==
    JSON.stringify(fromWeekDraft(toWeekDraft(intervals)).intervals);

  const updateDay = (dayOfWeek: number, change: (day: DayDraft) => DayDraft) =>
    setDays((current) =>
      current.map((day) => (day.dayOfWeek === dayOfWeek ? change(day) : day)),
    );

  const updateRange = (
    dayOfWeek: number,
    index: number,
    patch: Partial<TimeRange>,
  ) =>
    updateDay(dayOfWeek, (day) => ({
      ...day,
      ranges: day.ranges.map((range, i) =>
        i === index ? { ...range, ...patch } : range,
      ),
    }));

  return (
    <form action={formAction} className="space-y-6">
      <input
        type="hidden"
        name="intervals"
        value={JSON.stringify(result.intervals)}
      />
      <FormError message={state.error} />

      <ul className="card divide-y divide-stone-100">
        {days.map((day) => {
          const error = result.errors[day.dayOfWeek];
          return (
            <li
              key={day.dayOfWeek}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start"
            >
              <label className="flex w-40 shrink-0 cursor-pointer items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  checked={day.working}
                  onChange={(event) =>
                    updateDay(day.dayOfWeek, (d) => ({
                      ...d,
                      working: event.target.checked,
                    }))
                  }
                  className="size-4 accent-brand-600"
                />
                <span className="font-medium">{day.label}</span>
              </label>

              {day.working ? (
                <div className="flex-1 space-y-2">
                  {day.ranges.map((range, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="time"
                        step={300}
                        value={range.start}
                        onChange={(event) =>
                          updateRange(day.dayOfWeek, index, {
                            start: event.target.value,
                          })
                        }
                        aria-label={`${day.label}, початок проміжку ${index + 1}`}
                        aria-invalid={error ? true : undefined}
                        className="input w-32"
                      />
                      <span aria-hidden>-</span>
                      <input
                        type="time"
                        step={300}
                        value={range.end}
                        onChange={(event) =>
                          updateRange(day.dayOfWeek, index, {
                            end: event.target.value,
                          })
                        }
                        aria-label={`${day.label}, кінець проміжку ${index + 1}`}
                        aria-invalid={error ? true : undefined}
                        className="input w-32"
                      />
                      {day.ranges.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDay(day.dayOfWeek, (d) => ({
                              ...d,
                              ranges: d.ranges.filter((_, i) => i !== index),
                            }))
                          }
                          className="btn-ghost px-2.5"
                          aria-label={`Прибрати проміжок ${range.start}-${range.end}`}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  {error && (
                    <p className="text-sm text-red-600" role="alert">
                      {error}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateDay(day.dayOfWeek, (d) => ({
                          ...d,
                          ranges: [...d.ranges, nextRange(d.ranges)],
                        }))
                      }
                      className="text-sm font-medium text-brand-700 hover:underline"
                    >
                      + Ще проміжок
                    </button>
                    {day.dayOfWeek === MONDAY && (
                      <button
                        type="button"
                        onClick={() =>
                          setDays((current) => copyToWeekdays(current, MONDAY))
                        }
                        className="text-sm font-medium text-brand-700 hover:underline"
                      >
                        Скопіювати на вівторок-пʼятницю
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="pt-2 text-stone-500">Вихідний</p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-4">
        {/* Days with mistakes are left out of the list, so saving is blocked. */}
        <SubmitButton
          pendingText="Зберігаємо..."
          className="btn-primary"
          disabled={hasErrors}
        >
          Зберегти розклад
        </SubmitButton>
        <p className="text-sm text-stone-500" role="status">
          {hasErrors
            ? 'Виправте помилки, щоб зберегти'
            : dirty
              ? 'Є незбережені зміни'
              : state.savedAt
                ? 'Збережено'
                : `Час за поясом ${timezone}`}
        </p>
      </div>
    </form>
  );
}

/** A new range starts an hour after the last one ends, as a guess to edit. */
function nextRange(ranges: TimeRange[]): TimeRange {
  const last = ranges.at(-1);
  if (!last) {
    return { ...DEFAULT_RANGE };
  }
  const [hours] = last.end.split(':').map(Number);
  const start = Math.min(hours + 1, 22);
  const pad = (h: number) => `${String(h).padStart(2, '0')}:00`;
  return { start: pad(start), end: pad(start + 1) };
}
