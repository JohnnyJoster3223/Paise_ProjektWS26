import { createContext } from 'react';
import type { RankedTask } from '@/domain/priority/calculatePriority';
import type { TaskRecord } from '@/domain/models/task';
import type { TaskInput, TaskInputErrors } from '@/domain/tasks/validateTaskInput';

/** Outcome of a create attempt, so the form knows whether to reset or show messages. */
export type CreateTaskResult =
  | { status: 'saved'; task: TaskRecord }
  | { status: 'invalid'; errors: TaskInputErrors }
  | { status: 'failed' };

export interface UseTasksResult {
  /** The tasks as last confirmed by storage, oldest first. */
  tasks: TaskRecord[];
  /** The unfinished tasks in priority order with their scores, ranked at the provider's clock. */
  rankedTasks: RankedTask[];
  /** True while the tasks are read at start-up. */
  isLoading: boolean;
  /** True once the tasks were read successfully; creating tasks is refused until then. */
  isReady: boolean;
  /** The last storage failure, with a user-facing message; null when none. */
  error: Error | null;
  /** Validates and saves a new task; state changes only after storage confirms. */
  createTask: (input: TaskInput) => Promise<CreateTaskResult>;
  dismissError: () => void;
}

export const TasksContext = createContext<UseTasksResult | null>(null);
