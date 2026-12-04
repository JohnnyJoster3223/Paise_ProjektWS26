import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { normalizeWindows } from './normalizeWindows';
import { toMinutes } from './timeOfDay';

// Consistency rules for daily schedules when a task or window changes
// (docs/implementation.md §2.6, §2.17). Each returns only the schedules that
// change, as new records. The Plan module runs the rule inside the task or
// window change's unit of work and stores the result with it (ADR-0002,
// Decision 7).

/** The schedules that held the task, without its allocation (FR-TM-03). */
export function removeTaskFromSchedules(
  schedules: readonly DailyScheduleRecord[],
  taskId: string,
): DailyScheduleRecord[] {
  return schedules
    .filter((schedule) =>
      schedule.scheduledTasks.some((allocation) => allocation.taskId === taskId),
    )
    .map((schedule) => ({
      ...schedule,
      scheduledTasks: schedule.scheduledTasks.filter((allocation) => allocation.taskId !== taskId),
    }));
}

/**
 * The schedules an edit changes: a task whose duration changed leaves every
 * schedule holding it, since its allocation no longer fits its length (FR-DP-05).
 * Other edits, completion included, change no schedule.
 */
export function schedulesAfterTaskEdit(
  schedules: readonly DailyScheduleRecord[],
  before: TaskRecord,
  after: TaskRecord,
): DailyScheduleRecord[] {
  if (before.durationMinutes === after.durationMinutes) {
    return [];
  }
  return removeTaskFromSchedules(schedules, after.id);
}

/**
 * The date's schedule after one of its windows was removed: allocations no longer
 * inside the date's remaining windows leave it (FR-DP-05). Empty when nothing
 * changes.
 */
export function scheduleAfterWindowRemoval(
  schedule: DailyScheduleRecord | undefined,
  remainingWindows: readonly Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>[],
): DailyScheduleRecord[] {
  if (schedule === undefined) {
    return [];
  }
  const intervals = normalizeWindows(remainingWindows);
  const kept = schedule.scheduledTasks.filter((allocation) => {
    const start = toMinutes(allocation.startTime);
    const end = toMinutes(allocation.endTime);
    return intervals.some((interval) => interval.start <= start && end <= interval.end);
  });
  return kept.length === schedule.scheduledTasks.length
    ? []
    : [{ ...schedule, scheduledTasks: kept }];
}
