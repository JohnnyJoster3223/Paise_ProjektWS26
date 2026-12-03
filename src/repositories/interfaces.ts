import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { TaskRecord } from '@/domain/models/task';

/**
 * Repository Seam contract for task persistence (ADR-0004). Every method
 * rejects with a `PersistenceError` when storage fails.
 */
export interface TaskRepository {
  /** All tasks, oldest first. */
  getAll(): Promise<TaskRecord[]>;
  /** Inserts the task, or replaces the stored task with the same id. */
  save(task: TaskRecord): Promise<void>;
  /** Removes the task with this id; an unknown id is not an error. */
  delete(id: string): Promise<void>;
}

/**
 * Repository Seam contract for availability window persistence (ADR-0004).
 * Every method rejects with a `PersistenceError` when storage fails.
 */
export interface AvailabilityWindowRepository {
  /** The windows on this calendar date (`YYYY-MM-DD`), earliest start first. */
  getByDate(date: string): Promise<AvailabilityWindowRecord[]>;
  /** Inserts the window, or replaces the stored window with the same id. */
  save(availabilityWindow: AvailabilityWindowRecord): Promise<void>;
  /** Removes the window with this id; an unknown id is not an error. */
  delete(id: string): Promise<void>;
}
