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
}
