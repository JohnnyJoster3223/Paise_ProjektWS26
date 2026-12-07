import { ChevronDown, CircleCheck } from 'lucide-react';
import type { DailyScheduleView } from '@/application/hooks/useDailyScheduleView';
import { usePlan } from '@/application/hooks/usePlan';
import { toMinutes, toTimeString } from '@/domain/scheduling/timeOfDay';
import type { CalendarDate } from '@/domain/time/calendarDate';
import { calendarDateAtNoon } from '@/domain/time/calendarWeek';
import { cn } from 'cn';

const hourMinutes = 60;
const weekdayFormat = new Intl.DateTimeFormat('en', { weekday: 'long' });
const shortDateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const fullDateFormat = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

interface CalendarDay {
  date: CalendarDate;
  schedule: DailyScheduleView;
}

export function WeeklyCalendar({
  days,
  openDate,
  onOpenDate,
}: {
  days: CalendarDay[];
  openDate: CalendarDate | null;
  onOpenDate: (date: CalendarDate | null) => void;
}) {
  const { today, windowsByDate } = usePlan();

  // Keep the daytime hours visible, and extend the same scale for earlier or later entries.
  let firstMinute = 8 * hourMinutes;
  let lastMinute = 18 * hourMinutes;
  for (const { date, schedule } of days) {
    for (const { startTime, endTime } of [
      ...(windowsByDate.get(date) ?? []),
      ...schedule.scheduledItems,
    ]) {
      firstMinute = Math.min(
        firstMinute,
        Math.floor(toMinutes(startTime) / hourMinutes) * hourMinutes,
      );
      lastMinute = Math.max(lastMinute, Math.ceil(toMinutes(endTime) / hourMinutes) * hourMinutes);
    }
  }

  const hourCount = (lastMinute - firstMinute) / hourMinutes;
  const hours = Array.from({ length: hourCount }, (_, index) => firstMinute + index * hourMinutes);
  const position = (minute: number) => ((minute - firstMinute) / (lastMinute - firstMinute)) * 100;
  const blockStyle = (startTime: string, endTime: string) => ({
    left: `${position(toMinutes(startTime))}%`,
    right: `${100 - position(toMinutes(endTime))}%`,
  });

  return (
    <div className="space-y-2">
      <div
        className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        aria-label="Calendar legend"
      >
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm border border-sky-300 bg-sky-100 dark:border-sky-800 dark:bg-sky-950"
          />
          Availability
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-indigo-600" />
          Scheduled
        </span>
        <span className="flex items-center gap-1.5">
          <CircleCheck aria-hidden="true" className="size-3" />
          Completed
        </span>
      </div>
      <div
        role="region"
        aria-label="Scrollable weekly calendar"
        tabIndex={0}
        className="overflow-x-auto rounded-xl border shadow-sm focus-visible:outline-2 focus-visible:outline-ring"
      >
        <table
          className="w-full table-fixed border-separate border-spacing-0 text-sm"
          style={{ minWidth: `${7 + hourCount * 6}rem` }}
        >
          <caption className="sr-only">
            Weekly calendar, from {days[0].date} to {days[days.length - 1].date}
          </caption>
          <colgroup>
            <col className="w-28" />
            <col span={hourCount} />
          </colgroup>
          <thead>
            <tr className="bg-muted/70 text-xs text-muted-foreground">
              <th
                scope="col"
                className="sticky left-0 z-20 border-r border-b bg-muted px-3 py-2 text-left font-semibold"
              >
                Day
              </th>
              {hours.map((hour) => (
                <th
                  scope="col"
                  key={hour}
                  className="border-r border-b px-2 py-2 text-left font-medium tabular-nums last:border-r-0"
                >
                  {toTimeString(hour)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map(({ date, schedule }) => {
              const localDate = calendarDateAtNoon(date);
              const isPast = date < today;
              const isToday = date === today;
              const selected = openDate === date;
              return (
                <tr key={date} className="group">
                  <th
                    scope="row"
                    className={cn(
                      'sticky left-0 z-10 border-r border-b bg-background p-0 text-left group-last:border-b-0',
                      isPast && 'bg-muted text-muted-foreground',
                      isToday && 'bg-indigo-50 dark:bg-indigo-950',
                    )}
                  >
                    <button
                      type="button"
                      aria-label={fullDateFormat.format(localDate)}
                      aria-expanded={selected}
                      aria-controls="calendar-day-details"
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => onOpenDate(selected ? null : date)}
                      className="flex min-h-20 w-full items-center justify-between gap-1 px-2.5 text-left hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <span>
                        <span className="block font-semibold">
                          {weekdayFormat.format(localDate)}
                        </span>
                        <time
                          dateTime={date}
                          className="block text-xs font-normal text-muted-foreground"
                        >
                          {shortDateFormat.format(localDate)}
                        </time>
                        {isToday && (
                          <span className="block text-xs font-medium text-indigo-700 dark:text-indigo-300">
                            Today
                          </span>
                        )}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={cn('size-3.5 shrink-0', selected && 'rotate-180')}
                      />
                    </button>
                  </th>
                  <td
                    colSpan={hourCount}
                    className={cn(
                      'relative h-20 border-b p-0 group-last:border-b-0',
                      isPast && 'bg-muted/60',
                      isToday && 'bg-indigo-50/40 dark:bg-indigo-950/25',
                    )}
                  >
                    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                      {hours.slice(1).map((hour) => (
                        <span
                          key={hour}
                          className="absolute inset-y-0 border-l"
                          style={{ left: `${position(hour)}%` }}
                        />
                      ))}
                    </div>
                    {(windowsByDate.get(date) ?? []).map(({ id, startTime, endTime }) => (
                      <span
                        aria-hidden="true"
                        key={id}
                        style={blockStyle(startTime, endTime)}
                        className={cn(
                          'absolute inset-y-2 rounded-md border border-sky-200 bg-sky-100/70 dark:border-sky-900 dark:bg-sky-950/80',
                          isPast && 'border-border bg-muted dark:border-border dark:bg-muted',
                        )}
                      />
                    ))}
                    {schedule.scheduledItems.map(({ task, startTime, endTime }) => {
                      const label = `${task.title}, ${startTime}–${endTime}, ${task.isCompleted ? 'Completed' : 'Scheduled'}`;
                      return (
                        <button
                          type="button"
                          key={task.id}
                          style={blockStyle(startTime, endTime)}
                          aria-label={label}
                          title={label}
                          aria-controls="calendar-day-details"
                          onClick={() => onOpenDate(date)}
                          className={cn(
                            'absolute inset-y-4 overflow-hidden rounded-md bg-indigo-600 text-left text-white shadow-sm hover:brightness-110 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                            (isPast || task.isCompleted) && 'bg-slate-500 dark:bg-slate-600',
                          )}
                        >
                          <span className="flex items-center gap-1 px-1.5">
                            {task.isCompleted && (
                              <CircleCheck aria-hidden="true" className="size-3 shrink-0" />
                            )}
                            <span
                              className={cn(
                                'truncate text-xs font-semibold',
                                task.isCompleted && 'line-through',
                              )}
                            >
                              {task.title}
                            </span>
                          </span>
                          <span className="block truncate px-1.5 text-[0.6875rem] tabular-nums">
                            {startTime}–{endTime}
                          </span>
                        </button>
                      );
                    })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
