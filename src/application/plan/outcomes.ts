import type { WindowInputErrors } from '@/domain/availability/validateWindowInput';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { TaskRecord } from '@/domain/models/task';
import type { TaskInputErrors } from '@/domain/tasks/validateTaskInput';

/** Outcome of a create or edit attempt, so the form knows whether to close or show messages. */
export type SaveTaskOutcome =
  | { status: 'saved'; task: TaskRecord }
  | { status: 'invalid'; errors: TaskInputErrors }
  | { status: 'failed' };

/** Outcome of a delete attempt. */
export type DeleteTaskOutcome = { status: 'deleted' } | { status: 'failed' };

/** Outcome of completing a task or marking it unfinished again; there is no input to reject. */
export type CompleteTaskOutcome = Exclude<SaveTaskOutcome, { status: 'invalid' }>;

/** Outcome of adding a window, so the form knows whether to reset or show messages. */
export type AddWindowOutcome =
  | { status: 'saved'; window: AvailabilityWindowRecord }
  | { status: 'invalid'; errors: WindowInputErrors }
  | { status: 'failed' };

/** Outcome of removing a window. */
export type RemoveWindowOutcome = { status: 'removed' } | { status: 'failed' };

/** Outcome of generating a date's schedule. */
export type GenerateOutcome = { status: 'generated' } | { status: 'failed' };

export const FAILED = { status: 'failed' } as const;

/** User-facing messages for `error` (NFR-04). */
export const MESSAGES = {
  loadFailed:
    'Your tasks, availability windows and schedules could not be loaded. Reload the page to try again.',
  saveTaskFailed:
    'The task could not be saved. Your previously saved tasks are unchanged; please try again.',
  deleteTaskFailed:
    'The task could not be deleted. Your previously saved tasks are unchanged; please try again.',
  saveWindowFailed:
    'The availability window could not be saved. Your previously saved windows are unchanged; please try again.',
  removeWindowFailed:
    'The availability window could not be removed. Your previously saved windows are unchanged; please try again.',
  generateWeeklyFailed:
    'The weekly schedule could not be saved. Your previously saved plans are unchanged; please try again.',
  generateFailed:
    'The schedule could not be saved. Your previously saved schedule is unchanged; please try again.',
} as const;
