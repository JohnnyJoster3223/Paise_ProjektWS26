import { createContext } from 'react';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { RankedTask } from '@/domain/priority/calculatePriority';
import type { TaskRecord } from '@/domain/models/task';
import type { TaskInput, TaskInputErrors } from '@/domain/tasks/validateTaskInput';

/** Outcome of a create or edit attempt, so the form knows whether to close or show messages. */
export type SaveTaskResult =
  | { status: 'saved'; task: TaskRecord }
  | { status: 'invalid'; errors: TaskInputErrors }
  | { status: 'failed' };

/** Outcome of a delete attempt. */
export type DeleteTaskResult = { status: 'deleted' } | { status: 'failed' };

/** Outcome of completing a task or marking it unfinished again; there is no input to reject. */
export type CompleteTaskResult = Exclude<SaveTaskResult, { status: 'invalid' }>;

export interface UseTasksResult {
  /** The tasks as last confirmed by storage, oldest first. */
  tasks: TaskRecord[];
  /** The unfinished tasks in priority order with their scores, ranked at the provider's clock. */
  rankedTasks: RankedTask[];
  /** The completed tasks, oldest first; they are never ranked. */
  completedTasks: TaskRecord[];
  /** True while the tasks are read at start-up. */
  isLoading: boolean;
  /** True once the tasks were read successfully; creating, editing and deleting are refused until then. */
  isReady: boolean;
  /** The last storage failure, with a user-facing message; null when none. */
  error: Error | null;
  /** Validates and saves a new task; state changes only after storage confirms. */
  createTask: (input: TaskInput) => Promise<SaveTaskResult>;
  /**
   * Validates and saves changes to a task, with the same rules as creation; a
   * changed duration takes the task out of the schedules holding it.
   */
  updateTask: (id: string, input: TaskInput) => Promise<SaveTaskResult>;
  /** Deletes a task and removes it from every daily schedule; state changes only after storage confirms. */
  deleteTask: (id: string) => Promise<DeleteTaskResult>;
  /** Marks an unfinished task completed; state changes only after storage confirms. */
  completeTask: (id: string) => Promise<CompleteTaskResult>;
  /** Marks a completed task unfinished again (undo); state changes only after storage confirms. */
  markTaskUnfinished: (id: string) => Promise<CompleteTaskResult>;
  /**
   * The daily schedules the last change rewrote, as storage confirmed them
   * (docs/implementation.md §2.17); the schedule provider shows them in place of its copy.
   */
  updatedSchedules: DailyScheduleRecord[];
  dismissError: () => void;
}

export const TasksContext = createContext<UseTasksResult | null>(null);
