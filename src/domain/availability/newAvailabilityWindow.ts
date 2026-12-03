import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { CalendarDate } from '../time/calendarDate';
import type { ValidWindowInput } from './validateWindowInput';

/** Builds a new availability window on `date` from validated times. */
export function newAvailabilityWindow(
  input: ValidWindowInput,
  id: string,
  date: CalendarDate,
): AvailabilityWindowRecord {
  return { id, date, startTime: input.startTime, endTime: input.endTime };
}
