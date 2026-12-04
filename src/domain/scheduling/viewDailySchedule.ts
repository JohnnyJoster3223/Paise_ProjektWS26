import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { DailyScheduleRecord, ScheduledTaskAllocation } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { isToday, type CalendarDate } from '../time/calendarDate';
import { findNextTask } from './findNextTask';
import { findScheduleCandidates } from './findScheduleCandidates';
import { findUnscheduledTasks, type UnscheduledReason } from './generateDailySchedule';

/** Every task, availability window and daily schedule held. */
export interface PlanRecords {
  tasks: readonly TaskRecord[];
  windows: readonly AvailabilityWindowRecord[];
  schedules: readonly DailyScheduleRecord[];
}

/** A task with its block in the date's schedule. */
export type ScheduledItem = Omit<ScheduledTaskAllocation, 'taskId'> & { task: TaskRecord };

/** A schedule candidate that is not in the date's schedule, with the reason. */
export interface UnscheduledItem {
  task: TaskRecord;
  reason: UnscheduledReason;
}

/** What the Plan view shows for a date. */
export interface DailyScheduleView {
  /** True once a schedule was generated for the date (even one that holds no task). */
  hasSchedule: boolean;
  /** The date's scheduled tasks in time order; allocations of deleted tasks are dropped. */
  scheduledItems: ScheduledItem[];
  /** The schedule candidates missing from the date's schedule, in priority order; empty without a schedule. */
  unscheduledItems: UnscheduledItem[];
  /** True when the date is today: only then is there a Next Task. */
  isToday: boolean;
  /** The Next Task (NFR-01); null on other dates and when today has no unfinished block. */
  nextTask: ScheduledItem | null;
}

/**
 * What the Plan view shows for a date, derived from the held records with one
 * `now` (docs/implementation.md §2.3, §2.4, §2.16): the date's schedule joined
 * with its tasks, the Unscheduled Tasks among the schedule candidates, and on
 * today the Next Task. Allocations of tasks that no longer exist are dropped.
 */
export function viewDailySchedule(
  records: PlanRecords,
  date: CalendarDate,
  now: Date,
): DailyScheduleView {
  const tasksById = new Map(records.tasks.map((task) => [task.id, task]));
  // Undefined for the block of a task that no longer exists.
  const toScheduledItem = ({
    taskId,
    startTime,
    endTime,
  }: ScheduledTaskAllocation): ScheduledItem | undefined => {
    const task = tasksById.get(taskId);
    return task === undefined ? undefined : { task, startTime, endTime };
  };

  const schedule = records.schedules.find((held) => held.date === date);
  const nextBlock = findNextTask(schedule, records.tasks, now);
  return {
    hasSchedule: schedule !== undefined,
    scheduledItems: (schedule?.scheduledTasks ?? []).flatMap(
      (block) => toScheduledItem(block) ?? [],
    ),
    unscheduledItems:
      schedule === undefined ? [] : unscheduledItems(records, schedule, now, tasksById),
    isToday: isToday(date, now),
    // findNextTask only returns blocks of held tasks.
    nextTask: nextBlock === undefined ? null : (toScheduledItem(nextBlock) ?? null),
  };
}

/** The schedule candidates missing from the schedule, in priority order, with the reason (§2.3). */
function unscheduledItems(
  records: PlanRecords,
  schedule: DailyScheduleRecord,
  now: Date,
  tasksById: ReadonlyMap<string, TaskRecord>,
): UnscheduledItem[] {
  // A task reserved by another date is not unscheduled here.
  const candidates = findScheduleCandidates(records.tasks, records.schedules, schedule.date, now);
  const scheduledIds = new Set(schedule.scheduledTasks.map(({ taskId }) => taskId));
  // The reason is judged by the date's windows as they are now, not as they were at generation.
  const windows = records.windows.filter((window) => window.date === schedule.date);
  return findUnscheduledTasks(candidates, scheduledIds, windows, now).map(({ taskId, reason }) => ({
    task: tasksById.get(taskId)!,
    reason,
  }));
}
