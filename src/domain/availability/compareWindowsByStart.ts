import type { AvailabilityWindowRecord } from '../models/availabilityWindow';

/** Orders windows earliest start first, then earliest end; `HH:mm` strings sort like the times they name. */
export function compareWindowsByStart(
  a: Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>,
  b: Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>,
): number {
  return a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime);
}
