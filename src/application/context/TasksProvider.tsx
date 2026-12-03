import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { TaskRecord } from '@/domain/models/task';
import { rankTasks } from '@/domain/priority/calculatePriority';
import { newTask } from '@/domain/tasks/newTask';
import { validateTaskInput, type TaskInput } from '@/domain/tasks/validateTaskInput';
import type { TaskRepository } from '@/repositories/interfaces';
import { systemClock, type Clock } from '../clock';
import { TasksContext, type CreateTaskResult, type UseTasksResult } from './TasksContext';

const LOAD_FAILED_MESSAGE = 'Your tasks could not be loaded. Reload the page to try again.';
const SAVE_FAILED_MESSAGE =
  'The task could not be saved. Your previously saved tasks are unchanged; please try again.';

interface TasksProviderProps {
  taskRepository: TaskRepository;
  /** Source of the current time; defaults to the system clock (docs/implementation.md §2.7). */
  clock?: Clock;
  children: ReactNode;
}

/**
 * Holds the tasks as storage last confirmed them. Updates are pessimistic
 * (ADR-0004): state changes only after the repository resolves, and a
 * rejection leaves state untouched and exposes `error` (NFR-04).
 */
export function TasksProvider({
  taskRepository,
  clock = systemClock,
  children,
}: TasksProviderProps) {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    taskRepository.getAll().then(
      (loaded) => {
        if (cancelled) return;
        setTasks(loaded);
        setIsReady(true);
        setIsLoading(false);
      },
      () => {
        if (cancelled) return;
        setError(new Error(LOAD_FAILED_MESSAGE));
        setIsLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [taskRepository]);

  const createTask = useCallback(
    async (input: TaskInput): Promise<CreateTaskResult> => {
      if (!isReady) {
        // Saving without the loaded tasks would show a list that hides them.
        return { status: 'failed' };
      }
      const validation = validateTaskInput(input);
      if (!validation.ok) {
        return { status: 'invalid', errors: validation.errors };
      }
      const task = newTask(validation.value, crypto.randomUUID(), clock());
      try {
        await taskRepository.save(task);
      } catch {
        setError(new Error(SAVE_FAILED_MESSAGE));
        return { status: 'failed' };
      }
      setTasks((current) => [...current, task]);
      setError(null);
      return { status: 'saved', task };
    },
    [taskRepository, clock, isReady],
  );

  const dismissError = useCallback(() => setError(null), []);

  // Ranked at the provider's clock whenever the tasks change, so a deadline
  // that has come closer raises its task's rank when the app loads.
  const rankedTasks = useMemo(() => rankTasks(tasks, clock()), [tasks, clock]);

  const state = useMemo<UseTasksResult>(
    () => ({ tasks, rankedTasks, isLoading, isReady, error, createTask, dismissError }),
    [tasks, rankedTasks, isLoading, isReady, error, createTask, dismissError],
  );

  return <TasksContext value={state}>{children}</TasksContext>;
}
