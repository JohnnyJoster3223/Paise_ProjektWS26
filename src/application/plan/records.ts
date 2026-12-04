import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import type { PlanRecords } from '@/domain/scheduling/viewDailySchedule';

/** What one unit of work stored, as storage confirmed it. */
export interface Committed {
  /** Tasks the unit of work put, new or replaced. */
  tasks?: readonly TaskRecord[];
  /** Ids of the tasks it deleted. */
  deletedTaskIds?: readonly string[];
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
  const deleted = new Set(committed.deletedTaskIds);
  return {
    ...records,
    tasks: upsert(
      records.tasks.filter((task) => !deleted.has(task.id)),
      committed.tasks ?? [],
      (task) => task.id,
    ),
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
