import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { normalizeWindows } from './normalizeWindows';
import { toMinutes } from './timeOfDay';

/**
 * The ways a schedule breaks the rules of atomic slot allocation (FR-DP-05),
 * one sentence each; an empty list means the schedule is sound. It checks
 * that blocks are chronological and do not overlap, lie inside one window,
 * hold each task once as one block of its full duration, and hold no
 * completed or unknown task. Tests run it on every schedule they produce.
 */
export function findScheduleViolations(
  schedule: DailyScheduleRecord,
  tasks: readonly TaskRecord[],
  windows: readonly Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>[],
): string[] {
  const intervals = normalizeWindows(windows);
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const violations: string[] = [];

  schedule.scheduledTasks.forEach((block, index) => {
    const start = toMinutes(block.startTime);
    const end = toMinutes(block.endTime);
    const before = schedule.scheduledTasks[index - 1];
    if (before !== undefined && start < toMinutes(before.endTime)) {
      violations.push(`${block.taskId} overlaps the block before it`);
    }
    if (!intervals.some((interval) => interval.start <= start && end <= interval.end)) {
      violations.push(`${block.taskId} lies outside the windows`);
    }
    const task = tasksById.get(block.taskId);
    if (task === undefined) {
      violations.push(`${block.taskId} is not a known task`);
      return;
    }
    if (end - start !== task.durationMinutes) {
      violations.push(
        `${block.taskId} is not one block of its full ${task.durationMinutes} minutes`,
      );
    }
    if (task.isCompleted) {
      violations.push(`${block.taskId} is completed but placed`);
    }
  });

  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { taskId } of schedule.scheduledTasks) {
    (seen.has(taskId) ? repeated : seen).add(taskId);
  }
  for (const taskId of repeated) {
    violations.push(`${taskId} is placed more than once`);
  }
  return violations;
}
