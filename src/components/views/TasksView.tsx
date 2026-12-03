import {
  Circle,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTasks, type CompleteTaskResult } from '@/application/hooks/useTasks';
import { TaskDetails } from '@/components/tasks/TaskDetails';
import { TaskForm } from '@/components/tasks/TaskForm';
import { taskToInput } from '@/domain/tasks/editTask';
import { emptyTaskInput } from '@/domain/tasks/validateTaskInput';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

type PendingAction = { action: 'edit' | 'delete'; id: string };

export function TasksView() {
  const {
    rankedTasks,
    completedTasks,
    isLoading,
    isReady,
    error,
    dismissError,
    createTask,
    updateTask,
    deleteTask,
    completeTask,
    markTaskUnfinished,
  } = useTasks();
  // At most one task is edited or awaiting delete confirmation at a time.
  const [pending, setPending] = useState<PendingAction | null>(null);
  const editingId = pending?.action === 'edit' ? pending.id : null;
  const deletingId = pending?.action === 'delete' ? pending.id : null;
  const [isDeleting, setIsDeleting] = useState(false);
  // The task whose completion is being saved; its toggle is disabled meanwhile.
  const [savingCompletionId, setSavingCompletionId] = useState<string | null>(null);

  async function confirmDelete(id: string) {
    setIsDeleting(true);
    const result = await deleteTask(id);
    setIsDeleting(false);
    if (result.status === 'deleted') {
      setPending(null);
    }
  }

  async function changeCompletion(id: string, save: (id: string) => Promise<CompleteTaskResult>) {
    setSavingCompletionId(id);
    try {
      await save(id);
    } finally {
      setSavingCompletionId(null);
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
          <p className="text-muted-foreground">
            {completedTasks.length === 0
              ? 'No tasks yet. Add your first one above.'
              : 'No unfinished tasks. Add a new one above.'}
          </p>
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
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Mark ${task.title} completed`}
                    title="Mark completed"
                    disabled={savingCompletionId === task.id}
                    onClick={() => changeCompletion(task.id, completeTask)}
                  >
                    <Circle aria-hidden="true" />
                  </Button>
                  <TaskDetails task={task} />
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
                      className="flex w-full flex-wrap items-center gap-2 pl-11 text-sm"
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

      {isReady && completedTasks.length > 0 && (
        <section aria-labelledby="completed-list-heading" className="space-y-2">
          <h2 id="completed-list-heading" className="text-lg font-medium">
            Completed tasks
          </h2>
          <ul aria-labelledby="completed-list-heading" className="divide-y rounded-lg border">
            {completedTasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-start gap-3 p-3">
                <CircleCheck
                  aria-hidden="true"
                  className="m-1.5 size-4 shrink-0 text-muted-foreground"
                />
                <TaskDetails task={task} />
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Mark ${task.title} unfinished`}
                  disabled={savingCompletionId === task.id}
                  onClick={() => changeCompletion(task.id, markTaskUnfinished)}
                >
                  <Undo2 aria-hidden="true" />
                  Mark unfinished
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
