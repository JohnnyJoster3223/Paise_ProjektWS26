import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { TaskRecord } from '@/domain/models/task';

/*
 * The orders the `PlanStorage` record stores promise, shared by its
 * implementations so they cannot drift. Ties fall back to the id, as an
 * IndexedDB index orders equal keys by primary key. These are storage orders,
 * not Domain Core rules, so the implementations import nothing from the
 * Domain Core (#43).
 */

/** Oldest first, then by id. ISO timestamps sort like the instants they name. */
export function byCreatedAt(a: TaskRecord, b: TaskRecord): number {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

/** Earliest start first, then earliest end, then by id. `HH:mm` strings sort like the times they name. */
export function byWindowStart(a: AvailabilityWindowRecord, b: AvailabilityWindowRecord): number {
  return (
    a.startTime.localeCompare(b.startTime) ||
    a.endTime.localeCompare(b.endTime) ||
    a.id.localeCompare(b.id)
  );
}

/** Earliest date first, then as `byWindowStart`. `YYYY-MM-DD` strings sort like the dates they name. */
export function byWindowDateAndStart(
  a: AvailabilityWindowRecord,
  b: AvailabilityWindowRecord,
): number {
  return a.date.localeCompare(b.date) || byWindowStart(a, b);
}
