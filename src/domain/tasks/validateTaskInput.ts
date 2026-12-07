import type { ImportanceLevel } from '../models/task';

/** Raw task input as the user typed it into the task form. */
export interface TaskInput {
  title: string;
  description: string;
  durationMinutes: string;
  /** A calendar date, `YYYY-MM-DD`; empty or absent means no deadline. */
  deadline?: string;
  /** Empty or absent is the "None" choice. */
  importance?: ImportanceLevel | '';
}

/** Task input that passed validation, normalised for storage. */
export interface ValidTaskInput {
  title: string;
  description?: string;
  durationMinutes: number;
  /** ISO 8601 datetime: the end of the deadline date (23:59), local time. */
  deadline?: string;
  importance?: ImportanceLevel;
}

export type TaskInputErrors = Partial<Record<keyof TaskInput, string>>;

export type TaskInputValidation =
  { ok: true; value: ValidTaskInput } | { ok: false; errors: TaskInputErrors };

export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const DEFAULT_DURATION_MINUTES = 30;
export const MIN_DURATION_MINUTES = 1;
/** One day: a longer task could never fit any daily schedule. */
export const MAX_DURATION_MINUTES = 1440;

/** The input a new task starts from: everything empty, duration pre-filled. */
export function emptyTaskInput(): TaskInput {
  return { title: '', description: '', durationMinutes: String(DEFAULT_DURATION_MINUTES) };
}

/**
 * Checks task input against the task rules and normalises it (trimmed text,
 * empty description dropped, duration as a number). Reports every invalid field.
 */
export function validateTaskInput(input: TaskInput): TaskInputValidation {
  const errors: TaskInputErrors = {};

  const title = input.title.trim();
  if (title === '') {
    errors.title = 'Enter a title.';
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.title = `Keep the title to ${MAX_TITLE_LENGTH} characters or fewer.`;
  }

  const description = input.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Keep the description to ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  const duration = parseDurationMinutes(input.durationMinutes);
  if (!duration.ok) {
    errors.durationMinutes = duration.message;
  }

  const deadline = parseDeadline(input.deadline ?? '');
  if (!deadline.ok) {
    errors.deadline = deadline.message;
  }

  const importance = input.importance ?? '';
  if (importance !== '' && !IMPORTANCE_LEVELS.includes(importance)) {
    errors.importance = 'Choose None, Low, Medium, or High.';
  }

  if (!duration.ok || !deadline.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  const value: ValidTaskInput = { title, durationMinutes: duration.minutes };
  if (description !== '') {
    value.description = description;
  }
  if (deadline.iso !== undefined) {
    value.deadline = deadline.iso;
  }
  if (importance !== '') {
    value.importance = importance;
  }
  return { ok: true, value };
}

const IMPORTANCE_LEVELS: readonly string[] = ['LOW', 'MEDIUM', 'HIGH'] satisfies ImportanceLevel[];

type DeadlineParse = { ok: true; iso?: string } | { ok: false; message: string };

/**
 * Parses a `YYYY-MM-DD` date into the instant the task falls due: 23:59 on
 * that day in local time (docs/implementation.md §2.2). Past dates are valid.
 */
function parseDeadline(raw: string): DeadlineParse {
  const text = raw.trim();
  if (text === '') {
    return { ok: true };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match) {
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const due = new Date(year, month - 1, day, 23, 59);
    // Rolled-over dates (2026-02-30) come out as another day.
    if (due.getFullYear() === year && due.getMonth() === month - 1 && due.getDate() === day) {
      return { ok: true, iso: due.toISOString() };
    }
  }
  return { ok: false, message: 'Enter the deadline as a valid date.' };
}

type DurationParse = { ok: true; minutes: number } | { ok: false; message: string };

/** Parses the duration in minutes, or explains why it is invalid. */
function parseDurationMinutes(raw: string): DurationParse {
  const text = raw.trim();
  // Plain decimal notation only: `Number()` would also accept '', '1e2' and '0x1F'.
  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    return { ok: false, message: 'Enter the duration as a number of minutes.' };
  }
  const minutes = Number(text);
  if (!/^-?\d+$/.test(text)) {
    return { ok: false, message: 'Enter the duration in whole minutes.' };
  }
  if (minutes < MIN_DURATION_MINUTES) {
    return { ok: false, message: `Enter a duration of at least ${MIN_DURATION_MINUTES} minute.` };
  }
  if (minutes > MAX_DURATION_MINUTES) {
    return {
      ok: false,
      message: `Enter a duration of at most ${MAX_DURATION_MINUTES} minutes (one day).`,
    };
  }
  return { ok: true, minutes };
}
