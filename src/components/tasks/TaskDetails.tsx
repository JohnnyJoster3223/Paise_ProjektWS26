import { CalendarClock, Circle, CircleCheck, Clock } from 'lucide-react';
import type { TaskRecord } from '@/domain/models/task';
import { cn } from 'cn';

const IMPORTANCE_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' } as const;

/**
 * A task's title, state, description, deadline, importance and duration. The
 * state is shown as an icon and a text label, never by colour alone (NFR-02).
 */
export function TaskDetails({ task }: { task: TaskRecord }) {
  const StateIcon = task.isCompleted ? CircleCheck : Circle;
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <p className="flex flex-wrap items-center gap-x-2">
        <span
          className={cn(
            'font-medium break-words',
            task.isCompleted && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </span>
        <span className="flex items-center gap-1 rounded-md border px-1.5 text-xs text-muted-foreground">
          <StateIcon aria-hidden="true" className="size-3" />
          {task.isCompleted ? 'Completed' : 'Unfinished'}
        </span>
      </p>
      {task.description && (
        <p className="text-sm whitespace-pre-line break-words text-muted-foreground">
          {task.description}
        </p>
      )}
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock aria-hidden="true" className="size-3.5" />
          {task.durationMinutes} min
        </span>
        {task.deadline && (
          <span className="flex items-center gap-1">
            <CalendarClock aria-hidden="true" className="size-3.5" />
            Deadline {new Date(task.deadline).toLocaleDateString()}
          </span>
        )}
        {task.importance && <span>{IMPORTANCE_LABELS[task.importance]} importance</span>}
      </p>
    </div>
  );
}
