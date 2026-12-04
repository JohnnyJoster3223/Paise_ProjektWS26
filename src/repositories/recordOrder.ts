import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';

/**
 * The order `WindowStore.getByDate` promises: earliest start first, then
 * earliest end. `HH:mm` strings sort like the times they name. Shared by the
 * adapters so they cannot drift.
 */
export function byWindowStart(a: AvailabilityWindowRecord, b: AvailabilityWindowRecord): number {
  return a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime);
}
