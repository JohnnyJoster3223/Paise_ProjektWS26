import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { rankTasks } from '@/domain/priority/calculatePriority';
import {
  removeTaskFromSchedules,
  schedulesAfterTaskEdit,
} from '@/domain/scheduling/scheduleConsistency';
import { editTask } from '@/domain/tasks/editTask';
import { newTask } from '@/domain/tasks/newTask';
import { setTaskCompletion } from '@/domain/tasks/setTaskCompletion';
import { validateTaskInput, type TaskInput } from '@/domain/tasks/validateTaskInput';
import type { ScheduleUpdate, TaskRepository } from '@/repositories/interfaces';
import { systemClock, type Clock } from '../clock';
import {
  TasksContext,
  type CompleteTaskResult,
  type DeleteTaskResult,
  type SaveTaskResult,
  type UseTasksResult,
} from './TasksContext';

const LOAD_FAILED_MESSAGE = 'Your tasks could not be loaded. Reload the page to try again.';
const SAVE_FAILED_MESSAGE =
  'The task could not be saved. Your previously saved tasks are unchanged; please try again.';
const DELETE_FAILED_MESSAGE =
  'The task could not be deleted. Your previously saved tasks are unchanged; please try again.';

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
  const [updatedSchedules, setUpdatedSchedules] = useState<DailyScheduleRecord[]>([]);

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
    async (input: TaskInput): Promise<SaveTaskResult> => {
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

  /**
   * Saves a changed version of a held task, then puts it in place of the old
   * one. The repository applies `updateSchedules` to the stored schedules in
   * the same transaction (docs/implementation.md §2.17).
   */
  const saveReplacement = useCallback(
    async (task: TaskRecord, updateSchedules?: ScheduleUpdate): Promise<CompleteTaskResult> => {
      let updated: DailyScheduleRecord[];
      try {
        updated = await taskRepository.save(task, updateSchedules);
      } catch {
        setError(new Error(SAVE_FAILED_MESSAGE));
        return { status: 'failed' };
      }
      setTasks((latest) => latest.map((existing) => (existing.id === task.id ? task : existing)));
      if (updated.length > 0) setUpdatedSchedules(updated);
      setError(null);
      return { status: 'saved', task };
    },
    [taskRepository],
  );

  const updateTask = useCallback(
    async (id: string, input: TaskInput): Promise<SaveTaskResult> => {
      const current = tasks.find((task) => task.id === id);
      if (!isReady || current === undefined) {
        return { status: 'failed' };
      }
      const validation = validateTaskInput(input);
      if (!validation.ok) {
        return { status: 'invalid', errors: validation.errors };
      }
      const edited = editTask(current, validation.value, clock());
      return saveReplacement(edited, (schedules) =>
        schedulesAfterTaskEdit(schedules, current, edited),
      );
    },
    [saveReplacement, clock, isReady, tasks],
  );

  const deleteTask = useCallback(
    async (id: string): Promise<DeleteTaskResult> => {
      if (!isReady) {
        return { status: 'failed' };
      }
      let updated: DailyScheduleRecord[];
      try {
        updated = await taskRepository.delete(id, (schedules) =>
          removeTaskFromSchedules(schedules, id),
        );
      } catch {
        setError(new Error(DELETE_FAILED_MESSAGE));
        return { status: 'failed' };
      }
      setTasks((latest) => latest.filter((task) => task.id !== id));
      if (updated.length > 0) setUpdatedSchedules(updated);
      setError(null);
      return { status: 'deleted' };
    },
    [taskRepository, isReady],
  );

  const saveCompletion = useCallback(
    async (id: string, isCompleted: boolean): Promise<CompleteTaskResult> => {
      const current = tasks.find((task) => task.id === id);
      if (!isReady || current === undefined) {
        return { status: 'failed' };
      }
      if (current.isCompleted === isCompleted) {
        // A view that was out of date asked for the state the task already has.
        return { status: 'saved', task: current };
      }
      return saveReplacement(setTaskCompletion(current, isCompleted, clock()));
    },
    [saveReplacement, clock, isReady, tasks],
  );

  const completeTask = useCallback((id: string) => saveCompletion(id, true), [saveCompletion]);
  const markTaskUnfinished = useCallback(
    (id: string) => saveCompletion(id, false),
    [saveCompletion],
  );

  const dismissError = useCallback(() => setError(null), []);

  // Ranked at the provider's clock whenever the tasks change, so a deadline
  // that has come closer raises its task's rank when the app loads.
  const rankedTasks = useMemo(() => rankTasks(tasks, clock()), [tasks, clock]);
  const completedTasks = useMemo(() => tasks.filter((task) => task.isCompleted), [tasks]);

  const state = useMemo<UseTasksResult>(
    () => ({
      tasks,
      rankedTasks,
      completedTasks,
      isLoading,
      isReady,
      error,
      createTask,
      updateTask,
      deleteTask,
      completeTask,
      markTaskUnfinished,
      updatedSchedules,
      dismissError,
    }),
    [
      tasks,
      rankedTasks,
      completedTasks,
      isLoading,
      isReady,
      error,
      createTask,
      updateTask,
      deleteTask,
      completeTask,
      markTaskUnfinished,
      updatedSchedules,
      dismissError,
    ],
  );

  return <TasksContext value={state}>{children}</TasksContext>;
}
