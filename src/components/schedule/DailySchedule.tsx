import {
  CalendarCheck,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Clock,
  LoaderCircle,
  Undo2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useDailySchedule } from '@/application/hooks/useDailySchedule';
import { useTasks } from '@/application/hooks/useTasks';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { UnscheduledReason } from '@/domain/scheduling/generateDailySchedule';
import { cn } from 'cn';

const REASON_LABELS: Record<UnscheduledReason, string> = {
  NO_WINDOWS_AVAILABLE: 'No availability windows on this date',
  EXCEEDS_REMAINING_CAPACITY: 'Does not fit in the remaining time',
};

function ErrorAlert({ error, onDismiss }: { error: Error; onDismiss: () => void }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>Something went wrong</AlertTitle>
      <AlertDescription>{error.message}</AlertDescription>
      <AlertAction>
        <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={onDismiss}>
          <X aria-hidden="true" />
        </Button>
      </AlertAction>
    </Alert>
  );
}

/**
 * The selected date's daily schedule: generate it, read it chronologically,
 * complete tasks from it, and see which tasks did not fit. A task's state is
 * an icon and a text label, never colour alone (NFR-02).
 */
export function DailySchedule() {
  const schedule = useDailySchedule();
  const tasks = useTasks();
  const [isGenerating, setIsGenerating] = useState(false);
  // The task whose completion is being saved; its button is disabled meanwhile.
  const [savingCompletionId, setSavingCompletionId] = useState<string | null>(null);

  async function generate() {
    setIsGenerating(true);
    try {
      await schedule.generate();
    } finally {
      setIsGenerating(false);
    }
  }

  async function changeCompletion(id: string, isCompleted: boolean) {
    setSavingCompletionId(id);
    try {
      await (isCompleted ? tasks.markTaskUnfinished(id) : tasks.completeTask(id));
    } finally {
      setSavingCompletionId(null);
    }
  }

  const canGenerate = schedule.isReady && tasks.isReady && !isGenerating;

  return (
    <section aria-labelledby="daily-schedule-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="daily-schedule-heading" className="text-lg font-semibold">
          Daily schedule
        </h2>
        <Button disabled={!canGenerate} onClick={generate}>
          {isGenerating ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <CalendarCheck aria-hidden="true" />
          )}
          {schedule.hasSchedule ? 'Regenerate schedule' : 'Generate schedule'}
        </Button>
      </div>

      {schedule.error && <ErrorAlert error={schedule.error} onDismiss={schedule.dismissError} />}
      {tasks.error && <ErrorAlert error={tasks.error} onDismiss={tasks.dismissError} />}

      {schedule.isLoading || tasks.isLoading ? (
        <p role="status" className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          Loading schedule…
        </p>
      ) : !schedule.isReady ? (
        <p className="text-muted-foreground">
          The schedule is not shown because it could not be loaded.
        </p>
      ) : !tasks.isReady ? (
        <p className="text-muted-foreground">
          The schedule is not shown because your tasks could not be loaded.
        </p>
      ) : !schedule.hasSchedule ? (
        <p className="text-muted-foreground">
          No schedule for this date yet. Add your availability and generate one.
        </p>
      ) : (
        <>
          {schedule.scheduledItems.length === 0 ? (
            <p className="text-muted-foreground">No tasks are scheduled for this date.</p>
          ) : (
            <ul aria-label="Scheduled tasks" className="divide-y rounded-lg border">
              {schedule.scheduledItems.map(({ task, startTime, endTime }) => {
                const StateIcon = task.isCompleted ? CircleCheck : Clock;
                return (
                  <li key={task.id} className="flex flex-wrap items-center gap-3 p-3">
                    <span className="w-28 shrink-0 font-medium tabular-nums">
                      {startTime}–{endTime}
                    </span>
                    <span
                      className={cn(
                        'min-w-0 flex-1 break-words',
                        task.isCompleted && 'text-muted-foreground line-through',
                      )}
                    >
                      {task.title}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 rounded-md border px-1.5 text-xs text-muted-foreground">
                      <StateIcon aria-hidden="true" className="size-3" />
                      {task.isCompleted ? 'Completed' : 'Scheduled'}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={
                        task.isCompleted
                          ? `Mark ${task.title} unfinished`
                          : `Mark ${task.title} completed`
                      }
                      title={task.isCompleted ? 'Mark unfinished' : 'Mark completed'}
                      disabled={savingCompletionId === task.id}
                      onClick={() => changeCompletion(task.id, task.isCompleted)}
                    >
                      {task.isCompleted ? (
                        <Undo2 aria-hidden="true" />
                      ) : (
                        <CircleCheck aria-hidden="true" />
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}

          {schedule.unscheduledItems.length > 0 && (
            <div className="space-y-2">
              <h3 id="unscheduled-heading" className="font-medium">
                Unscheduled tasks
              </h3>
              <ul aria-labelledby="unscheduled-heading" className="divide-y rounded-lg border">
                {schedule.unscheduledItems.map(({ task, reason }) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-3 p-3">
                    <span className="min-w-0 flex-1 break-words">{task.title}</span>
                    <span className="text-sm text-muted-foreground">
                      {task.durationMinutes} min · {REASON_LABELS[reason]}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 rounded-md border px-1.5 text-xs text-muted-foreground">
                      <CircleDashed aria-hidden="true" className="size-3" />
                      Unscheduled
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
