import {
  CalendarClock,
  Circle,
  CircleAlert,
  Clock,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTasks } from '@/application/hooks/useTasks';
import { TaskForm } from '@/components/tasks/TaskForm';
import { taskToInput } from '@/domain/tasks/editTask';
import { emptyTaskInput } from '@/domain/tasks/validateTaskInput';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

type PendingAction = { action: 'edit' | 'delete'; id: string };

const IMPORTANCE_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' } as const;

export function TasksView() {
  const {
    rankedTasks,
    isLoading,
    isReady,
    error,
    dismissError,
    createTask,
    updateTask,
    deleteTask,
  } = useTasks();
  // At most one task is edited or awaiting delete confirmation at a time.
  const [pending, setPending] = useState<PendingAction | null>(null);
  const editingId = pending?.action === 'edit' ? pending.id : null;
  const deletingId = pending?.action === 'delete' ? pending.id : null;
  const [isDeleting, setIsDeleting] = useState(false);

  async function confirmDelete(id: string) {
    setIsDeleting(true);
    const result = await deleteTask(id);
    setIsDeleting(false);
    if (result.status === 'deleted') {
      setPending(null);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Tasks</h1>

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

      <TaskForm
        label="New task"
        initialInput={emptyTaskInput()}
        submitLabel={
          <>
            <Plus aria-hidden="true" />
            Add task
          </>
        }
        onSubmit={createTask}
        disabled={!isReady}
      />

      <section aria-labelledby="task-list-heading" className="space-y-2">
        <h2 id="task-list-heading" className="text-lg font-medium">
          Your tasks
        </h2>
        {isLoading ? (
          <p role="status" className="flex items-center gap-2 text-muted-foreground">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            Loading tasks…
          </p>
        ) : !isReady ? (
          <p className="text-muted-foreground">
            Your tasks are not shown because they could not be loaded.
          </p>
        ) : rankedTasks.length === 0 ? (
          <p className="text-muted-foreground">No tasks yet. Add your first one above.</p>
        ) : (
          <ul aria-labelledby="task-list-heading" className="divide-y rounded-lg border">
            {rankedTasks.map(({ task, priority }) =>
              task.id === editingId ? (
                <li key={task.id} className="p-3">
                  <TaskForm
                    label="Edit task"
                    initialInput={taskToInput(task)}
                    submitLabel="Save changes"
                    onSubmit={(input) => updateTask(task.id, input)}
                    onSaved={() => setPending(null)}
                    onCancel={() => setPending(null)}
                    disabled={!isReady}
                  />
                </li>
              ) : (
                <li key={task.id} className="flex flex-wrap items-start gap-3 p-3">
                  <Circle
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium break-words">{task.title}</p>
                    {task.description && (
                      <p className="text-sm whitespace-pre-line break-words text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    {(task.deadline || task.importance) && (
                      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                        {task.deadline && (
                          <span className="flex items-center gap-1">
                            <CalendarClock aria-hidden="true" className="size-3.5" />
                            Deadline {new Date(task.deadline).toLocaleDateString()}
                          </span>
                        )}
                        {task.importance && (
                          <span>{IMPORTANCE_LABELS[task.importance]} importance</span>
                        )}
                      </p>
                    )}
                  </div>
                  <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                    <Clock aria-hidden="true" className="size-3.5" />
                    {task.durationMinutes} min
                  </span>
                  <span
                    className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-sm font-medium tabular-nums"
                    title="Priority score"
                  >
                    <span className="sr-only">Priority score </span>
                    {priority.score}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => setPending({ action: 'edit', id: task.id })}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => setPending({ action: 'delete', id: task.id })}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </span>
                  {task.id === deletingId && (
                    <div
                      role="group"
                      aria-label="Confirm delete"
                      className="flex w-full flex-wrap items-center gap-2 pl-7 text-sm"
                    >
                      <span>Delete this task?</span>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={isDeleting}
                        onClick={() => confirmDelete(task.id)}
                      >
                        {isDeleting ? 'Deleting…' : 'Delete task'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isDeleting}
                        onClick={() => setPending(null)}
                      >
                        Keep task
                      </Button>
                    </div>
                  )}
                </li>
              ),
            )}
          </ul>
        )}
      </section>
    </section>
  );
}
