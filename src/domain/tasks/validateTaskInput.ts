/** Raw task input as the user typed it into the task form. */
export interface TaskInput {
  title: string;
  description: string;
  durationMinutes: string;
}

/** Task input that passed validation, normalised for storage. */
export interface ValidTaskInput {
  title: string;
  description?: string;
  durationMinutes: number;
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

  if (!duration.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  const value: ValidTaskInput = { title, durationMinutes: duration.minutes };
  if (description !== '') {
    value.description = description;
  }
  return { ok: true, value };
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
