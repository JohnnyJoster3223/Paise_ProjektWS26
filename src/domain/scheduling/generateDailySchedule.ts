import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { DailyScheduleRecord, ScheduledTaskAllocation } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { compareTasksByPriority } from '../priority/calculatePriority';
import type { CalendarDate } from '../time/calendarDate';
import { clipWindowsToNow } from './clipWindowsToNow';
import { normalizeWindows } from './normalizeWindows';
import { toTimeString } from './timeOfDay';

/** Why a task is not in the schedule. */
export type UnscheduledReason = 'EXCEEDS_REMAINING_CAPACITY' | 'NO_WINDOWS_AVAILABLE';

export interface UnscheduledTask {
  taskId: string;
  reason: UnscheduledReason;
}

/** What generating a date's schedule produces. */
export interface ScheduleResult {
  /** The record to store: one per date, replacing the previous one. */
  schedule: DailyScheduleRecord;
  /** The candidates that were not placed, in priority order. */
  unscheduledTasks: UnscheduledTask[];
}

/** Unfinished tasks with something to schedule: the only ones a schedule can hold. */
function candidatesByPriority(tasks: readonly TaskRecord[], now: Date): TaskRecord[] {
  return tasks
    .filter((task) => !task.isCompleted && task.durationMinutes > 0)
    .sort((a, b) => compareTasksByPriority(a, b, now));
}

/**
 * The candidates that are not among the scheduled tasks, in priority order,
 * each with the reason it is missing: the date has no usable window, or the
 * windows have no room left for it (ADR-0002 §3, ADR-0003).
 */
export function findUnscheduledTasks(
  tasks: readonly TaskRecord[],
  scheduledTaskIds: ReadonlySet<string>,
  windows: readonly Pick<AvailabilityWindowRecord, 'startTime' | 'endTime'>[],
  now: Date,
): UnscheduledTask[] {
  const reason: UnscheduledReason =
    normalizeWindows(windows).length === 0 ? 'NO_WINDOWS_AVAILABLE' : 'EXCEEDS_REMAINING_CAPACITY';
  return candidatesByPriority(tasks, now)
    .filter((task) => !scheduledTaskIds.has(task.id))
    .map((task) => ({ taskId: task.id, reason }));
}

type SlotPlacement = 'earliest' | 'smallest-fit';

/** Open interval and the first minute still available within it. */
type OpenSlot = { end: number; cursor: number };

function findSlot(
  slots: readonly OpenSlot[],
  duration: number,
  placement: SlotPlacement,
): OpenSlot | undefined {
  let best: OpenSlot | undefined;
  let smallestRemainder = Infinity;
  for (const slot of slots) {
    const remainder = slot.end - slot.cursor - duration;
    if (remainder < 0) continue;
    if (placement === 'earliest' || remainder === 0) return slot;
    if (remainder < smallestRemainder) {
      best = slot;
      smallestRemainder = remainder;
    }
  }
  return best;
}

/**
 * Places the unfinished tasks into the date's availability windows (ADR-0003):
 * in priority order, each as one whole block in a window with enough time left.
 * The weekly planner uses the tightest fit within each day to preserve larger
 * windows for longer tasks. By default the earliest compatible window is used.
 * Today's windows are clipped
 * to what is still ahead of `now` (docs/implementation.md §2.4).
 */
export function generateDailySchedule(
  tasks: readonly TaskRecord[],
  windows: readonly AvailabilityWindowRecord[],
  date: CalendarDate,
  now: Date,
  placement: SlotPlacement = 'earliest',
): ScheduleResult {
  // Each window keeps a cursor: the minute from which it is still free.
  const slots = normalizeWindows(clipWindowsToNow(windows, date, now)).map((interval) => ({
    ...interval,
    cursor: interval.start,
  }));

  const allocations: ScheduledTaskAllocation[] = [];
  for (const task of candidatesByPriority(tasks, now)) {
    const slot = findSlot(slots, task.durationMinutes, placement);
    if (slot === undefined) continue;
    allocations.push({
      taskId: task.id,
      startTime: toTimeString(slot.cursor),
      endTime: toTimeString(slot.cursor + task.durationMinutes),
    });
    slot.cursor += task.durationMinutes;
  }
  // `HH:mm` strings sort like the times they name.
  allocations.sort((a, b) => a.startTime.localeCompare(b.startTime));

  return {
    schedule: { date, generatedAt: now.toISOString(), scheduledTasks: allocations },
    unscheduledTasks: findUnscheduledTasks(
      tasks,
      new Set(allocations.map((allocation) => allocation.taskId)),
      windows,
      now,
    ),
  };
}
