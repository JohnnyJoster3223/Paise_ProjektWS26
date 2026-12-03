import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import { toCalendarDate, type CalendarDate } from '../time/calendarDate';
import { toMinutes, toTimeString } from './timeOfDay';

/** Today's schedule starts on a 5-minute mark (docs/implementation.md §2.4). */
const ROUNDING_MINUTES = 5;

/** Minutes from midnight of `now`, rounded up to the next 5-minute mark; up to 1440 (midnight). */
function earliestStartMinutes(now: Date): number {
  const minutes =
    now.getHours() * 60 +
    now.getMinutes() +
    (now.getSeconds() * 1000 + now.getMilliseconds()) / 60000;
  return Math.ceil(minutes / ROUNDING_MINUTES) * ROUNDING_MINUTES;
}

/**
 * The part of the date's windows that is still ahead (docs/implementation.md
 * §2.4). For today, each window starts no earlier than now rounded up to the
 * next 5 minutes, and windows that have ended by then are dropped. Other
 * dates keep their windows as they are.
 */
export function clipWindowsToNow<W extends Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>>(
  windows: readonly W[],
  date: CalendarDate,
  now: Date,
): W[] {
  if (toCalendarDate(now) !== date) return [...windows];
  const earliest = earliestStartMinutes(now);
  return windows
    .filter((window) => toMinutes(window.endTime) > earliest)
    .map((window) =>
      toMinutes(window.startTime) >= earliest
        ? window
        : { ...window, startTime: toTimeString(earliest) },
    );
}
