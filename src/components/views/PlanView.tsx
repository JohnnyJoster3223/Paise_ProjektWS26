import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { usePlan } from '@/application/hooks/usePlan';
import { useWeeklyScheduleView } from '@/application/hooks/useWeeklyScheduleView';
import { WindowForm } from '@/components/availability/WindowForm';
import { DailySchedule } from '@/components/schedule/DailySchedule';
import { NextTaskBanner } from '@/components/schedule/NextTaskBanner';
import { WeeklyCalendar } from '@/components/schedule/WeeklyCalendar';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isCalendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import { calendarDateAtNoon, offsetCalendarDate } from '@/domain/time/calendarWeek';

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
    <section aria-label="Availability" className="space-y-3">
      <h4 className="font-medium">Availability ({windows.length})</h4>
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
    </section>
  );
}

export function PlanView() {
  const { today, isLoading, isReady, error, dismissError, generateWeeklySchedule } = usePlan();
  const [selectedDate, setSelectedDate] = useState(today);
  const { days, unscheduledTasks, hasUpcomingAvailability } = useWeeklyScheduleView(selectedDate);
  const [isGenerating, setIsGenerating] = useState(false);
  const dateId = useId();
  const [openDate, setOpenDate] = useState<CalendarDate | null>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const openDay = days.find(({ date }) => date === openDate);

  useEffect(() => {
    if (openDate) {
      detailsRef.current?.focus({ preventScroll: true });
      detailsRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [openDate]);

  function selectWeek(date: CalendarDate) {
    setOpenDate(null);
    setSelectedDate(date);
  }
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
              if (isCalendarDate(event.target.value)) selectWeek(event.target.value);
            }}
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous week"
          onClick={() => selectWeek(offsetCalendarDate(selectedDate, -7))}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next week"
          onClick={() => selectWeek(offsetCalendarDate(selectedDate, 7))}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
        <Button variant="outline" onClick={() => selectWeek(today)}>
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

        {isReady && <WeeklyCalendar days={days} openDate={openDate} onOpenDate={setOpenDate} />}

        <section
          id="calendar-day-details"
          ref={detailsRef}
          aria-labelledby="calendar-day-heading"
          hidden={!openDay}
          tabIndex={-1}
          className="space-y-4 rounded-xl border bg-card p-4"
        >
          {openDay && (
            <>
              <h3 id="calendar-day-heading" className="font-semibold">
                {calendarDateAtNoon(openDay.date).toLocaleDateString('en', { dateStyle: 'full' })}
              </h3>
              <DailySchedule schedule={openDay.schedule} readOnly={openDay.date < today} />
              <DayAvailability
                key={openDay.date}
                date={openDay.date}
                readOnly={openDay.date < today}
              />
            </>
          )}
        </section>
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
