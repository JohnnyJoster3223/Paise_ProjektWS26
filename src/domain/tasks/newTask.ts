import type { TaskRecord } from '../models/task';
import type { ValidTaskInput } from './validateTaskInput';

/** Builds a new, unfinished task from validated input, stamped with `now`. */
export function newTask(input: ValidTaskInput, id: string, now: Date): TaskRecord {
  const timestamp = now.toISOString();
  return { id, ...input, isCompleted: false, createdAt: timestamp, updatedAt: timestamp };
}
