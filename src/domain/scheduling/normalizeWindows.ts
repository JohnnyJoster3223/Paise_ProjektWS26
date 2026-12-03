import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import { toMinutes } from './timeOfDay';

/** A stretch of the day in minutes from midnight; `end` is later than `start`. */
export interface TimeInterval {
  start: number;
  end: number;
}

/**
 * Turns saved windows into the disjoint intervals the scheduler places tasks
 * in (ADR-0003): windows that end at or before they start are dropped, the
 * rest are sorted, and windows that overlap or touch are merged.
 */
export function normalizeWindows(
  windows: readonly Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>[],
): TimeInterval[] {
  const sorted = windows
    .map((window) => ({ start: toMinutes(window.startTime), end: toMinutes(window.endTime) }))
    .filter((interval) => interval.end > interval.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: TimeInterval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last !== undefined && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}
