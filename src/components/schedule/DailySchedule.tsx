import { CircleCheck, Clock, Undo2 } from 'lucide-react';
import { useState } from 'react';
import type { DailyScheduleView } from '@/application/hooks/useDailyScheduleView';
import { usePlan } from '@/application/hooks/usePlan';
import { Button } from '@/components/ui/button';
import { cn } from 'cn';

export function DailySchedule({
  schedule,
  readOnly,
}: {
  schedule: DailyScheduleView;
  readOnly: boolean;
}) {
  const { isReady, completeTask, markTaskUnfinished } = usePlan();
  const [savingCompletionId, setSavingCompletionId] = useState<string | null>(null);

  async function changeCompletion(id: string, isCompleted: boolean) {
    setSavingCompletionId(id);
    try {
      await (isCompleted ? markTaskUnfinished(id) : completeTask(id));
    } finally {
      setSavingCompletionId(null);
    }
  }

  if (!isReady) return null;
  if (!schedule.hasSchedule) {
    return <p className="text-muted-foreground">No schedule for this date yet.</p>;
  }
  if (schedule.scheduledItems.length === 0) {
    return <p className="text-muted-foreground">No tasks are scheduled for this date.</p>;
  }

  return (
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
            {!readOnly && (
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
            )}
          </li>
        );
      })}
    </ul>
  );
}
