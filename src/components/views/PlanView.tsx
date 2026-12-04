import { CircleAlert, Clock, LoaderCircle, Trash2, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useAvailabilityWindows } from '@/application/hooks/useAvailabilityWindows';
import { WindowForm } from '@/components/availability/WindowForm';
import { DailySchedule } from '@/components/schedule/DailySchedule';
import { NextTaskBanner } from '@/components/schedule/NextTaskBanner';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function PlanView() {
  const {
    selectedDate,
    selectDate,
    windows,
    isLoading,
    isReady,
    error,
    dismissError,
    addWindow,
    removeWindow,
  } = useAvailabilityWindows();
  // The window whose removal is being saved; its button is disabled meanwhile.
  const [removingId, setRemovingId] = useState<string | null>(null);
  const dateId = useId();

  async function remove(id: string) {
    setRemovingId(id);
    try {
      await removeWindow(id);
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Plan</h1>

      <NextTaskBanner />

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

      <div className="space-y-1.5">
        <Label htmlFor={dateId}>Date</Label>
        <Input
          id={dateId}
          type="date"
          className="w-44"
          value={selectedDate}
          // A cleared picker sends '', which the provider ignores.
          onChange={(event) => selectDate(event.target.value)}
        />
      </div>

      <section aria-labelledby={`${dateId}-availability`} className="space-y-4">
        <h2 id={`${dateId}-availability`} className="text-lg font-semibold">
          Availability
        </h2>

        {isLoading ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            Loading availability…
          </p>
        ) : windows.length === 0 ? (
          isReady && (
            <p className="text-muted-foreground">
              No availability windows for this date yet. Add the times you are free.
            </p>
          )
        ) : (
          <ul aria-label="Availability windows" className="space-y-2">
            {windows.map((availabilityWindow) => {
              const label = `${availabilityWindow.startTime}–${availabilityWindow.endTime}`;
              return (
                <li
                  key={availabilityWindow.id}
                  className="flex items-center justify-between rounded-md border px-3 py-2"
                >
                  <span className="flex items-center gap-2 tabular-nums">
                    <Clock aria-hidden="true" className="size-4 text-muted-foreground" />
                    {label}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove window ${label}`}
                    disabled={!isReady || removingId !== null}
                    onClick={() => remove(availabilityWindow.id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        <WindowForm onSubmit={addWindow} disabled={!isReady} />
      </section>

      <DailySchedule />
    </section>
  );
}
