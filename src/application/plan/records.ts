import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import type { PlanRecords } from '@/domain/scheduling/viewDailySchedule';
import { byWindowDateAndStart } from '@/repositories/recordOrder';

/** What one unit of work stored, as storage confirmed it. */
export interface Committed {
  /** Tasks the unit of work put, new or replaced. */
  tasks?: readonly TaskRecord[];
  /** Ids of the tasks it deleted. */
  deletedTaskIds?: readonly string[];
  /** Windows the unit of work put, new or replaced. */
  windows?: readonly AvailabilityWindowRecord[];
  /** Ids of the windows it deleted. */
  deletedWindowIds?: readonly string[];
  /** Schedules it put, each replacing its date's schedule. */
  schedules?: readonly DailyScheduleRecord[];
}

export const EMPTY_RECORDS: PlanRecords = { tasks: [], windows: [], schedules: [] };

/**
 * The held records after a committed change. Records keep the order storage
 * reads them in: a new task goes last (oldest first), a replaced one stays in
 * place, and a new schedule's date is placed in date order.
 */
export function applyCommitted(records: PlanRecords, committed: Committed): PlanRecords {
  const deletedTasks = new Set(committed.deletedTaskIds);
  const deletedWindows = new Set(committed.deletedWindowIds);
  return {
    tasks: upsert(
      records.tasks.filter((task) => !deletedTasks.has(task.id)),
      committed.tasks ?? [],
      (task) => task.id,
    ),
    windows: upsert(
      records.windows.filter((window) => !deletedWindows.has(window.id)),
      committed.windows ?? [],
      (window) => window.id,
    ).sort(byWindowDateAndStart),
    schedules: upsert(
      records.schedules,
      committed.schedules ?? [],
      (schedule) => schedule.date,
    ).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

function upsert<R>(held: readonly R[], changed: readonly R[], keyOf: (record: R) => string): R[] {
  const byKey = new Map(changed.map((record) => [keyOf(record), record]));
  const replaced = held.map((record) => byKey.get(keyOf(record)) ?? record);
  const heldKeys = new Set(held.map(keyOf));
  return [...replaced, ...changed.filter((record) => !heldKeys.has(keyOf(record)))];
}
