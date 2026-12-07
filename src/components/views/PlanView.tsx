import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  Trash2,
  X,
} from 'lucide-react';
import { useId, useState } from 'react';
import { usePlan } from '@/application/hooks/usePlan';
import { useWeeklyScheduleView } from '@/application/hooks/useWeeklyScheduleView';
import { WindowForm } from '@/components/availability/WindowForm';
import { DailySchedule } from '@/components/schedule/DailySchedule';
import { NextTaskBanner } from '@/components/schedule/NextTaskBanner';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isCalendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import { calendarDateAtNoon, offsetCalendarDate } from '@/domain/time/calendarWeek';
import { cn } from 'cn';

const dayFormat = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function DayAvailability({ date, readOnly }: { date: CalendarDate; readOnly: boolean }) {
  const { windowsByDate, isReady, addWindow, removeWindow } = usePlan();
  const windows = windowsByDate.get(date) ?? [];
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function remove(id: string) {
    setRemovingId(id);
    try {
      await removeWindow(id);
    } finally {
      setRemovingId(null);
    }
  }

  if (!isReady) return null;
  return (
    <details className="space-y-3">
      <summary className="cursor-pointer font-medium">Availability ({windows.length})</summary>
      {windows.length === 0 ? (
        <p className="text-muted-foreground">No availability windows for this date.</p>
      ) : (
        <ul aria-label="Availability windows" className="space-y-2">
          {windows.map(({ id, startTime, endTime }) => {
            const label = `${startTime}–${endTime}`;
            return (
              <li
                key={id}
                className="flex items-center justify-between rounded-md border px-3 py-2"
              >
                <span className="tabular-nums">{label}</span>
                {!readOnly && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove window ${label}`}
                    disabled={removingId !== null}
                    onClick={() => remove(id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!readOnly && <WindowForm onSubmit={(input) => addWindow({ ...input, date })} />}
    </details>
  );
}

export function PlanView() {
  const { today, isLoading, isReady, error, dismissError, generateWeeklySchedule } = usePlan();
  const [selectedDate, setSelectedDate] = useState(today);
  const { days, unscheduledTasks, hasUpcomingAvailability } = useWeeklyScheduleView(selectedDate);
  const [isGenerating, setIsGenerating] = useState(false);
  const dateId = useId();
  const todaySchedule = days.find(({ date }) => date === today)?.schedule;
  const hasCurrentDays = days.some(({ date }) => date >= today);

  async function generate() {
    setIsGenerating(true);
    try {
      await generateWeeklySchedule();
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Plan</h1>
      {todaySchedule && <NextTaskBanner schedule={todaySchedule} />}
      {error && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
          <AlertAction>
            <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={dismissError}>
              <X aria-hidden="true" />
            </Button>
          </AlertAction>
        </Alert>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor={dateId}>Choose a week</Label>
          <Input
            id={dateId}
            type="date"
            className="w-44"
            value={selectedDate}
            onChange={(event) => {
              if (isCalendarDate(event.target.value)) setSelectedDate(event.target.value);
            }}
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous week"
          onClick={() => setSelectedDate(offsetCalendarDate(selectedDate, -7))}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next week"
          onClick={() => setSelectedDate(offsetCalendarDate(selectedDate, 7))}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
        <Button variant="outline" onClick={() => setSelectedDate(today)}>
          Current week
        </Button>
      </div>

      <section aria-labelledby="weekly-schedule-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="weekly-schedule-heading" className="text-lg font-semibold">
            Weekly schedule
          </h2>
          <Button
            aria-describedby="generation-scope"
            disabled={!isReady || isGenerating}
            onClick={generate}
          >
            {isGenerating ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <CalendarCheck aria-hidden="true" />
            )}
            Generate weekly schedule
          </Button>
        </div>
        <p id="generation-scope" className="text-sm text-muted-foreground">
          Redistributes open tasks across all upcoming availability windows, including other weeks.
        </p>

        {isLoading && <p role="status">Loading schedule…</p>}

        {days.map(({ date, schedule }) => (
          <section
            key={date}
            aria-labelledby={`day-${date}`}
            className={cn(
              'space-y-3 rounded-lg border p-4',
              date < today && 'bg-muted text-muted-foreground',
            )}
          >
            <h3 id={`day-${date}`} className="font-semibold">
              <time dateTime={date}>{dayFormat.format(calendarDateAtNoon(date))}</time>
              {date === today && <span className="ml-2 text-sm text-muted-foreground">Today</span>}
              {date < today && <span className="ml-2 text-sm">Past</span>}
            </h3>
            <DailySchedule schedule={schedule} readOnly={date < today} />
            <DayAvailability date={date} readOnly={date < today} />
          </section>
        ))}
      </section>

      {isReady && hasCurrentDays && unscheduledTasks.length > 0 && (
        <section aria-labelledby="unscheduled-heading" className="space-y-2">
          <h2 id="unscheduled-heading" className="text-lg font-semibold">
            Unscheduled tasks
          </h2>
          <ul aria-labelledby="unscheduled-heading" className="divide-y rounded-lg border">
            {unscheduledTasks.map(({ id, title, durationMinutes }) => (
              <li key={id} className="flex flex-wrap items-center gap-3 p-3">
                <span className="min-w-0 flex-1 break-words">{title}</span>
                <span className="text-sm text-muted-foreground">
                  {durationMinutes} min ·{' '}
                  {hasUpcomingAvailability
                    ? 'No upcoming slot assigned'
                    : 'No upcoming availability windows'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
