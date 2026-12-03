import type { TaskRecord } from '../models/task';
import type { TaskInput, ValidTaskInput } from './validateTaskInput';

/**
 * Applies validated edits to a stored task, stamped with `now`. Editable
 * fields the input leaves out (description, deadline, importance) are removed.
 */
export function editTask(task: TaskRecord, input: ValidTaskInput, now: Date): TaskRecord {
  return {
    id: task.id,
    ...input,
    isCompleted: task.isCompleted,
    createdAt: task.createdAt,
    updatedAt: now.toISOString(),
  };
}

/** The task form input that shows a stored task's current values. */
export function taskToInput(task: TaskRecord): TaskInput {
  return {
    title: task.title,
    description: task.description ?? '',
    durationMinutes: String(task.durationMinutes),
    deadline: task.deadline === undefined ? '' : toLocalDate(new Date(task.deadline)),
    importance: task.importance ?? '',
  };
}

/** `YYYY-MM-DD` of the instant in local time, the inverse of the deadline parse. */
function toLocalDate(instant: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}
