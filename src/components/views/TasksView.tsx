import { Circle, CircleAlert, Clock, LoaderCircle, X } from 'lucide-react';
import { useTasks } from '@/application/hooks/useTasks';
import { TaskForm } from '@/components/tasks/TaskForm';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function TasksView() {
  const { tasks, isLoading, isReady, error, dismissError } = useTasks();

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

      <TaskForm disabled={!isReady} />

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
        ) : tasks.length === 0 ? (
          <p className="text-muted-foreground">No tasks yet. Add your first one above.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-start gap-3 p-3">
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
                </div>
                <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                  <Clock aria-hidden="true" className="size-3.5" />
                  {task.durationMinutes} min
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
