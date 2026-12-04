import { ArrowRight, CircleCheck } from 'lucide-react';
import { useDailySchedule } from '@/application/hooks/useDailySchedule';
import { useTasks } from '@/application/hooks/useTasks';

/**
 * Today's next task and its start time, readable without opening anything
 * (NFR-01). Shown only when the selected date is today, and only once the
 * schedule and the tasks are read, so it never makes a claim about data it
 * does not have.
 */
export function NextTaskBanner() {
  const schedule = useDailySchedule();
  const tasks = useTasks();

  if (!schedule.isToday || !schedule.isReady || !tasks.isReady) return null;

  const { nextTask } = schedule;
  return (
    <section
      aria-labelledby="next-task-heading"
      className="rounded-lg border-2 border-primary bg-primary/5 p-4"
    >
      <h2
        id="next-task-heading"
        className="text-sm font-medium tracking-wide text-muted-foreground uppercase"
      >
        Next task
      </h2>
      {nextTask ? (
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-2xl font-semibold tabular-nums">{nextTask.startTime}</span>
          <ArrowRight aria-hidden="true" className="size-5 self-center text-muted-foreground" />
          <span className="min-w-0 text-2xl font-semibold break-words">{nextTask.task.title}</span>
          <span className="text-sm text-muted-foreground tabular-nums">
            until {nextTask.endTime}
          </span>
        </p>
      ) : (
        <p className="mt-1 flex items-center gap-2 text-lg">
          <CircleCheck aria-hidden="true" className="size-5 text-muted-foreground" />
          {schedule.hasSchedule
            ? 'No unfinished task is scheduled for today.'
            : 'No schedule for today yet. Generate one to see your next task.'}
        </p>
      )}
    </section>
  );
}
