import type { DailyScheduleRecord, ScheduledTaskAllocation } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { toCalendarDate } from '../time/calendarDate';

/**
 * The next task (NFR-01): the earliest block in today's schedule whose task
 * is still unfinished. It stays the next task after its start time has passed
 * (spec #18). Undefined when the schedule is not today's or holds no
 * unfinished task.
 */
export function findNextTask(
  schedule: DailyScheduleRecord | undefined,
  tasks: readonly TaskRecord[],
  now: Date,
): ScheduledTaskAllocation | undefined {
  if (schedule === undefined || schedule.date !== toCalendarDate(now)) return undefined;
  const unfinished = new Set(tasks.filter((task) => !task.isCompleted).map((task) => task.id));
  // Blocks are stored in chronological order.
  return schedule.scheduledTasks.find((block) => unfinished.has(block.taskId));
}
