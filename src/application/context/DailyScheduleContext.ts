import { createContext } from 'react';
import type { TaskRecord } from '@/domain/models/task';
import type { UnscheduledReason } from '@/domain/scheduling/generateDailySchedule';

/** A task with its block in the selected date's schedule. */
export interface ScheduledItem {
  task: TaskRecord;
  /** 24-hour `HH:mm`. */
  startTime: string;
  /** 24-hour `HH:mm`. */
  endTime: string;
}

/** A schedule candidate that is not in the selected date's schedule, with the reason. */
export interface UnscheduledItem {
  task: TaskRecord;
  reason: UnscheduledReason;
}

/** Outcome of generating a schedule. */
export type GenerateScheduleResult = { status: 'generated' } | { status: 'failed' };

export interface UseDailyScheduleResult {
  /** True once a schedule was generated for the selected date (even one that holds no task). */
  hasSchedule: boolean;
  /** The selected date's scheduled tasks in chronological order, with the task's current state. */
  scheduledItems: ScheduledItem[];
  /** The unfinished tasks missing from the generated schedule, in priority order; empty before one exists. */
  unscheduledItems: UnscheduledItem[];
  /** True when the selected date is today: only then is there a next task. */
  isToday: boolean;
  /**
   * The next task (NFR-01): the earliest unfinished task in today's schedule,
   * even when its start time has passed. Null on other dates and when today
   * has no unfinished scheduled task.
   */
  nextTask: ScheduledItem | null;
  /** True while the selected date's schedule is read. */
  isLoading: boolean;
  /** True once the selected date's schedule was read; generating is refused until then. */
  isReady: boolean;
  /** The last storage failure, with a user-facing message; null when none. */
  error: Error | null;
  /**
   * Generates the selected date's schedule from the loaded tasks and windows
   * and stores it in place of the previous one; state changes only after
   * storage confirms.
   */
  generate: () => Promise<GenerateScheduleResult>;
  dismissError: () => void;
}

export const DailyScheduleContext = createContext<UseDailyScheduleResult | null>(null);
