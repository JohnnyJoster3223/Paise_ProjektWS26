import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';

/**
 * A Domain Core consistency rule (docs/implementation.md §2.17): given the
 * stored schedules, returns the ones a change rewrites. The repository runs it
 * inside the change's transaction, so the schedules it reads cannot change
 * before the result is written (ADR-0002, Decision 7).
 */
export type ScheduleUpdate = (schedules: DailyScheduleRecord[]) => DailyScheduleRecord[];

/**
 * The rule for removing a window: given its date's schedule and the windows of
 * that date that remain, returns the schedules the removal rewrites.
 */
export type WindowRemovalUpdate = (
  schedule: DailyScheduleRecord | undefined,
  remainingWindows: AvailabilityWindowRecord[],
) => DailyScheduleRecord[];

/**
 * Repository Seam contract for task persistence (ADR-0004). Every method
 * rejects with a `PersistenceError` when storage fails.
 */
export interface TaskRepository {
  /** All tasks, oldest first. */
  getAll(): Promise<TaskRecord[]>;
  /**
   * Inserts the task, or replaces the stored task with the same id. With
   * `updateSchedules`, stores the schedules it returns in the same
   * transaction and resolves to them; either all of it is saved or nothing is.
   */
  save(task: TaskRecord, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]>;
  /**
   * Removes the task with this id (an unknown id is not an error), with
   * `updateSchedules` applied in the same transaction like `save`.
   */
  delete(id: string, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]>;
}

/**
 * Repository Seam contract for availability window persistence (ADR-0004).
 * Every method rejects with a `PersistenceError` when storage fails.
 */
export interface AvailabilityWindowRepository {
  /** The windows on this calendar date (`YYYY-MM-DD`), earliest start first. */
  getByDate(date: string): Promise<AvailabilityWindowRecord[]>;
  /** Inserts the window, or replaces the stored window with the same id. */
  save(availabilityWindow: AvailabilityWindowRecord): Promise<void>;
  /**
   * Removes the window with this id (an unknown id is not an error). With
   * `updateSchedules`, stores the schedules it returns for the window's date
   * in the same transaction and resolves to them.
   */
  delete(id: string, updateSchedules?: WindowRemovalUpdate): Promise<DailyScheduleRecord[]>;
}

/**
 * Repository Seam contract for daily schedule persistence (ADR-0004): one
 * record per date. Every method rejects with a `PersistenceError` when storage
 * fails.
 */
export interface DailyScheduleRepository {
  /** The schedule generated for this calendar date (`YYYY-MM-DD`); undefined when there is none. */
  getByDate(date: string): Promise<DailyScheduleRecord | undefined>;
  /** The schedules of this calendar date (`YYYY-MM-DD`) and every later one, earliest first. */
  getFromDate(date: string): Promise<DailyScheduleRecord[]>;
  /** Stores the schedule as the date's only one, replacing any previous schedule of that date. */
  save(schedule: DailyScheduleRecord): Promise<void>;
}
