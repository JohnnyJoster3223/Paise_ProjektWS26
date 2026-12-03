import type { TaskRecord } from '../models/task';

/**
 * Marks a task completed or unfinished again, stamped with `now`; every other
 * field is kept, so a completed task's details stay available
 * (docs/implementation.md §2.6).
 */
export function setTaskCompletion(task: TaskRecord, isCompleted: boolean, now: Date): TaskRecord {
  return { ...task, isCompleted, updatedAt: now.toISOString() };
}
