import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import type { CalendarDate } from '@/domain/time/calendarDate';

/** The stored tasks, inside one unit of work. */
export interface TaskStore {
  /** All tasks, oldest first. */
  getAll(): Promise<TaskRecord[]>;
  /** The task with this id; undefined when there is none. */
  getById(id: string): Promise<TaskRecord | undefined>;
  /** Inserts the task, or replaces the stored task with the same id. */
  put(task: TaskRecord): Promise<void>;
  /** Removes the task with this id; an unknown id is not an error. */
  delete(id: string): Promise<void>;
}

/** The stored availability windows, inside one unit of work. */
export interface WindowStore {
  /** All windows, earliest date first, then earliest start, then earliest end. */
  getAll(): Promise<AvailabilityWindowRecord[]>;
  /** The windows on this date, earliest start first, then earliest end. */
  getByDate(date: CalendarDate): Promise<AvailabilityWindowRecord[]>;
  /** The window with this id; undefined when there is none. */
  getById(id: string): Promise<AvailabilityWindowRecord | undefined>;
  /** Inserts the window, or replaces the stored window with the same id. */
  put(availabilityWindow: AvailabilityWindowRecord): Promise<void>;
  /** Removes the window with this id; an unknown id is not an error. */
  delete(id: string): Promise<void>;
}

/** The stored daily schedules (one per date), inside one unit of work. */
export interface ScheduleStore {
  /** All schedules, earliest date first. */
  getAll(): Promise<DailyScheduleRecord[]>;
  /** The schedules of this date and every later one, earliest first. */
  getFromDate(date: CalendarDate): Promise<DailyScheduleRecord[]>;
  /** Stores each schedule as its date's only one, replacing any previous schedule of that date. */
  putAll(schedules: DailyScheduleRecord[]): Promise<void>;
}

/** The record stores a unit of work reads and writes. */
export interface PlanStores {
  tasks: TaskStore;
  windows: WindowStore;
  schedules: ScheduleStore;
}

/**
 * `read` units of work only read; adapters that support it run them in a
 * read-only transaction, where a write rejects.
 */
export type TransactionMode = 'read' | 'write';

/**
 * Repository Seam for the Plan module (ADR-0004): runs a unit of work
 * atomically over plain record stores. No Domain Core rule runs in an adapter;
 * the unit of work brings its rules with it.
 */
export interface PlanStorage {
  /**
   * Runs `work` in one transaction and resolves to what it returns: every
   * write it makes is stored, or none is. A storage failure rejects with a
   * `PersistenceError`; an error `work` throws itself rejects unchanged. In
   * both cases nothing is stored, so `work` must let a store call's error
   * propagate: catching it and carrying on commits the other writes.
   * `work` must await only its stores' calls.
   */
  transaction<T>(work: (stores: PlanStores) => Promise<T>, mode?: TransactionMode): Promise<T>;
}
