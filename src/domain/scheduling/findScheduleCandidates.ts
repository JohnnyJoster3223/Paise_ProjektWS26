import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { toCalendarDate, type CalendarDate } from '../time/calendarDate';

/**
 * The ids of the tasks reserved by a date other than the target date: tasks
 * in the daily schedule of today or a future date (docs/implementation.md
 * §2.3). Schedules of past dates reserve nothing, and the target date's own
 * schedule reserves nothing for itself. "Today" is the local date of `now`.
 */
export function findReservedTaskIds(
  schedules: readonly DailyScheduleRecord[],
  targetDate: CalendarDate,
  now: Date,
): Set<string> {
  const today = toCalendarDate(now);
  const reserved = new Set<string>();
  for (const schedule of schedules) {
    // `YYYY-MM-DD` strings compare like the dates they name.
    if (schedule.date === targetDate || schedule.date < today) continue;
    for (const allocation of schedule.scheduledTasks) reserved.add(allocation.taskId);
  }
  return reserved;
}

/**
 * The schedule candidates for the target date, in the given order: the
 * unfinished tasks not reserved by another date (docs/implementation.md §2.3).
 */
export function findScheduleCandidates(
  tasks: readonly TaskRecord[],
  schedules: readonly DailyScheduleRecord[],
  targetDate: CalendarDate,
  now: Date,
): TaskRecord[] {
  const reserved = findReservedTaskIds(schedules, targetDate, now);
  return tasks.filter((task) => !task.isCompleted && !reserved.has(task.id));
}
