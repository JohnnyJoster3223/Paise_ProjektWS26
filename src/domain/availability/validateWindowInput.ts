/** Raw window input as the user typed it: 24-hour `HH:mm` times. */
export interface WindowInput {
  startTime: string;
  endTime: string;
}

/** Window input that passed validation. */
export interface ValidWindowInput {
  startTime: string;
  endTime: string;
}

export type WindowInputErrors = Partial<Record<keyof WindowInput, string>>;

export type WindowInputValidation =
  { ok: true; value: ValidWindowInput } | { ok: false; errors: WindowInputErrors };

/**
 * Checks one window: both times are 24-hour `HH:mm` on the same day and the
 * end is later than the start (FR-DP-01). Other windows are not consulted:
 * overlapping or touching windows are merged at scheduling time.
 */
export function validateWindowInput(input: WindowInput): WindowInputValidation {
  const startTime = input.startTime.trim();
  const endTime = input.endTime.trim();
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);

  const errors: WindowInputErrors = {};
  if (start === null) {
    errors.startTime = 'Enter the start time as HH:mm (24-hour).';
  }
  if (end === null) {
    errors.endTime = 'Enter the end time as HH:mm (24-hour).';
  } else if (start !== null && end <= start) {
    errors.endTime = 'The end time must be later than the start time.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { startTime, endTime } };
}

/** Minutes since midnight of a 24-hour `HH:mm` time, or null if it is not one. */
function toMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) {
    return null;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}
